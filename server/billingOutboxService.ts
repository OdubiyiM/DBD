import {
  extractValidSingleEmail,
  sendInvoiceCustomerEmail,
  sendReceiptCustomerEmail,
  type MailTransporterLike,
  type SmtpConfigState,
} from './mailService.js';
import { generateInvoicePdfBuffer, generateReceiptPdfBuffer } from './pdfService.js';
import type {
  BillingEmailStatus,
  DbClient,
  DbInvoice,
  DbInvoiceItem,
  DbReceipt,
  DbdRepository,
} from './supabaseAdapter.js';

export function resolvePublicAppBaseUrl(requestOrigin?: string): string {
  const candidates = [process.env.APP_BASE_URL, requestOrigin, 'https://dbdgen-six.vercel.app'];
  for (const raw of candidates) {
    const trimmed = (raw || '').trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
      if (parsed.protocol === 'https:' || (parsed.protocol === 'http:' && isLocal)) {
        return parsed.origin;
      }
    } catch {
      // Ignore invalid URL candidate
    }
  }
  return 'https://dbdgen-six.vercel.app';
}

export function buildCustomerInvoicePortalUrl(
  invoiceNumber: string,
  scopedToken: string,
  requestOrigin?: string,
): string {
  const base = resolvePublicAppBaseUrl(requestOrigin);
  const qs = new URLSearchParams({ invoice: invoiceNumber, token: scopedToken }).toString();
  return `${base}/#${qs}`;
}

export interface BillingEmailDeliveryOutcome {
  emailType: 'invoice' | 'receipt';
  deliveryStatus: BillingEmailStatus | 'pending' | 'skipped_no_email';
  ambiguousDelivery: boolean;
  errorCode?: string;
  sanitizedError?: string;
}

export async function deliverInvoiceEmailWithOutbox(
  repo: DbdRepository,
  args: {
    invoice: DbInvoice;
    items: DbInvoiceItem[];
    client: DbClient | null;
    scopedToken?: string | null;
    requestOrigin?: string;
    actorEmail?: string;
    allowAmbiguousRetry?: boolean;
    transporterOverride?: MailTransporterLike;
    smtpConfigOverride?: SmtpConfigState;
  },
): Promise<BillingEmailDeliveryOutcome> {
  const { invoice, items, client } = args;
  const recipientEmail = extractValidSingleEmail(client?.email || '');
  if (!recipientEmail) {
    return {
      emailType: 'invoice',
      deliveryStatus: 'skipped_no_email',
      ambiguousDelivery: false,
      errorCode: 'NO_CUSTOMER_EMAIL',
      sanitizedError: 'Client record does not have a valid email address.',
    };
  }

  let claim: Awaited<ReturnType<DbdRepository['claimBillingEmail']>>;
  try {
    claim = await repo.claimBillingEmail({
      invoiceId: invoice.id,
      emailType: 'invoice',
      recipientEmail,
      allowAmbiguousRetry: args.allowAmbiguousRetry,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to claim invoice email outbox';
    console.warn('[DBD] Billing email claim failed:', msg);
    return {
      emailType: 'invoice',
      deliveryStatus: 'pending',
      ambiguousDelivery: false,
      errorCode: 'OUTBOX_CLAIM_FAILED',
      sanitizedError: msg.slice(0, 200),
    };
  }

  if (!claim.available) {
    return {
      emailType: 'invoice',
      deliveryStatus: 'pending',
      ambiguousDelivery: false,
      errorCode: 'MIGRATION_MISSING',
      sanitizedError: 'Billing email outbox migration (004) has not been applied yet.',
    };
  }

  if (!claim.claimed) {
    return {
      emailType: 'invoice',
      deliveryStatus: claim.status === 'sent' ? 'sent' : 'pending',
      ambiguousDelivery: claim.ambiguousDelivery,
    };
  }

  let pdfBuffer: Buffer;
  try {
    pdfBuffer = await generateInvoicePdfBuffer({
      invoiceNumber: invoice.invoice_number,
      quoteRef: invoice.quote_ref,
      paymentStage: invoice.stage_label,
      status: invoice.status,
      mode: invoice.mode,
      issuedAt: invoice.issued_at || invoice.created_at,
      dueDate: invoice.due_date,
      customerName: client?.business_name || 'Approved Client',
      customerContactName: client?.contact_name || null,
      customerEmail: recipientEmail,
      customerPhone: client?.phone || null,
      lineItems: items.map((it) => ({
        name: it.name,
        description: it.description,
        quantity: it.quantity,
        unitAmountKobo: it.unit_amount_kobo,
        lineTotalKobo: it.line_total_kobo,
      })),
      amountDueKobo: invoice.amount_due_kobo,
      amountPaidKobo: invoice.amount_paid_kobo,
      balanceKobo: invoice.balance_kobo,
      note: invoice.note,
      paymentRef: invoice.paystack_request_code,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'PDF generation failed';
    try {
      await repo.markBillingEmailFailed(invoice.id, 'invoice', {
        error: msg,
        ambiguousDelivery: false,
      });
    } catch {
      // Non-blocking
    }
    return {
      emailType: 'invoice',
      deliveryStatus: 'failed',
      ambiguousDelivery: false,
      errorCode: 'PDF_GENERATION_FAILED',
      sanitizedError: msg.slice(0, 200),
    };
  }

  const customerInvoiceUrl = args.scopedToken
    ? buildCustomerInvoicePortalUrl(invoice.invoice_number, args.scopedToken, args.requestOrigin)
    : null;

  const sendResult = await sendInvoiceCustomerEmail(
    {
      recipientEmail,
      customerName: client?.business_name || 'Approved Client',
      contactName: client?.contact_name || null,
      invoiceNumber: invoice.invoice_number,
      quoteRef: invoice.quote_ref,
      paymentStage: invoice.stage_label,
      amountDueKobo: invoice.amount_due_kobo,
      amountPaidKobo: invoice.amount_paid_kobo,
      balanceKobo: invoice.balance_kobo,
      dueDate: invoice.due_date,
      mode: invoice.mode,
      customerInvoiceUrl,
      lineItems: items.map((it) => ({
        name: it.name,
        quantity: it.quantity,
        lineTotalKobo: it.line_total_kobo,
      })),
      pdfBuffer,
    },
    {
      transporterOverride: args.transporterOverride,
      smtpConfigOverride: args.smtpConfigOverride,
    },
  );

  if (sendResult.ok) {
    try {
      await repo.markBillingEmailSent(invoice.id, 'invoice', sendResult.messageId);
    } catch (err) {
      console.warn('[DBD] Post-send invoice email outbox update failed:', err instanceof Error ? err.message : err);
      return {
        emailType: 'invoice',
        deliveryStatus: 'pending',
        ambiguousDelivery: true,
        errorCode: 'TRACKING_UPDATE_FAILED',
      };
    }
    try {
      await repo.recordActivity({
        actor_email: args.actorEmail || 'system',
        action: 'invoice.email_sent',
        entity_type: 'invoice',
        entity_id: invoice.invoice_number,
        summary: `Emailed invoice PDF ${invoice.invoice_number} to ${recipientEmail}`,
      });
    } catch {
      // Non-blocking secondary log
    }
    return {
      emailType: 'invoice',
      deliveryStatus: 'sent',
      ambiguousDelivery: false,
    };
  }

  try {
    await repo.markBillingEmailFailed(invoice.id, 'invoice', {
      error: sendResult.sanitizedError,
      ambiguousDelivery: sendResult.ambiguousDelivery,
    });
    await repo.recordActivity({
      actor_email: args.actorEmail || 'system',
      action: sendResult.unconfigured ? 'invoice.email_pending' : 'invoice.email_failed',
      entity_type: 'invoice',
      entity_id: invoice.invoice_number,
      summary: `${sendResult.unconfigured ? 'Pending' : 'Failed'} invoice email for ${invoice.invoice_number} (${sendResult.errorCode})`,
    });
  } catch {
    // Non-blocking secondary tracking failure
  }

  return {
    emailType: 'invoice',
    deliveryStatus: sendResult.unconfigured ? 'pending' : 'failed',
    ambiguousDelivery: sendResult.ambiguousDelivery,
    errorCode: sendResult.errorCode,
    sanitizedError: sendResult.sanitizedError,
  };
}

export async function deliverReceiptEmailWithOutbox(
  repo: DbdRepository,
  args: {
    invoice: DbInvoice;
    items: DbInvoiceItem[];
    client: DbClient | null;
    receipt: DbReceipt | null;
    receiptNumber: string;
    transactionRef: string;
    verifiedAt: string;
    verificationSource?: string | null;
    scopedToken?: string | null;
    requestOrigin?: string;
    actorEmail?: string;
    allowAmbiguousRetry?: boolean;
    transporterOverride?: MailTransporterLike;
    smtpConfigOverride?: SmtpConfigState;
  },
): Promise<BillingEmailDeliveryOutcome> {
  const { invoice, items, client, receiptNumber, transactionRef, verifiedAt } = args;
  const recipientEmail = extractValidSingleEmail(client?.email || '');
  if (!recipientEmail) {
    return {
      emailType: 'receipt',
      deliveryStatus: 'skipped_no_email',
      ambiguousDelivery: false,
      errorCode: 'NO_CUSTOMER_EMAIL',
      sanitizedError: 'Client record does not have a valid email address.',
    };
  }

  let claim: Awaited<ReturnType<DbdRepository['claimBillingEmail']>>;
  try {
    claim = await repo.claimBillingEmail({
      invoiceId: invoice.id,
      emailType: 'receipt',
      recipientEmail,
      allowAmbiguousRetry: args.allowAmbiguousRetry,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to claim receipt email outbox';
    console.warn('[DBD] Receipt email claim failed:', msg);
    return {
      emailType: 'receipt',
      deliveryStatus: 'pending',
      ambiguousDelivery: false,
      errorCode: 'OUTBOX_CLAIM_FAILED',
      sanitizedError: msg.slice(0, 200),
    };
  }

  if (!claim.available) {
    return {
      emailType: 'receipt',
      deliveryStatus: 'pending',
      ambiguousDelivery: false,
      errorCode: 'MIGRATION_MISSING',
    };
  }

  if (!claim.claimed) {
    return {
      emailType: 'receipt',
      deliveryStatus: claim.status === 'sent' ? 'sent' : 'pending',
      ambiguousDelivery: claim.ambiguousDelivery,
    };
  }

  let pdfBuffer: Buffer;
  try {
    pdfBuffer = await generateReceiptPdfBuffer({
      invoiceNumber: invoice.invoice_number,
      quoteRef: invoice.quote_ref,
      paymentStage: invoice.stage_label,
      status: 'paid',
      mode: invoice.mode,
      issuedAt: invoice.issued_at || invoice.created_at,
      dueDate: invoice.due_date,
      customerName: client?.business_name || 'Approved Client',
      customerContactName: client?.contact_name || null,
      customerEmail: recipientEmail,
      customerPhone: client?.phone || null,
      lineItems: items.map((it) => ({
        name: it.name,
        description: it.description,
        quantity: it.quantity,
        unitAmountKobo: it.unit_amount_kobo,
        lineTotalKobo: it.line_total_kobo,
      })),
      amountDueKobo: invoice.amount_due_kobo,
      amountPaidKobo: invoice.amount_due_kobo,
      balanceKobo: 0,
      note: invoice.note,
      paymentRef: transactionRef,
      receiptNumber,
      verifiedAt: args.receipt?.issued_at || verifiedAt,
      verificationSource: args.verificationSource || 'paystack_verified',
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Receipt PDF generation failed';
    try {
      await repo.markBillingEmailFailed(invoice.id, 'receipt', {
        error: msg,
        ambiguousDelivery: false,
      });
    } catch {
      // Non-blocking
    }
    return {
      emailType: 'receipt',
      deliveryStatus: 'failed',
      ambiguousDelivery: false,
      errorCode: 'PDF_GENERATION_FAILED',
      sanitizedError: msg.slice(0, 200),
    };
  }

  const customerInvoiceUrl = args.scopedToken
    ? buildCustomerInvoicePortalUrl(invoice.invoice_number, args.scopedToken, args.requestOrigin)
    : null;

  const sendResult = await sendReceiptCustomerEmail(
    {
      recipientEmail,
      customerName: client?.business_name || 'Approved Client',
      contactName: client?.contact_name || null,
      invoiceNumber: invoice.invoice_number,
      quoteRef: invoice.quote_ref,
      paymentStage: invoice.stage_label,
      amountDueKobo: invoice.amount_due_kobo,
      amountPaidKobo: invoice.amount_due_kobo,
      balanceKobo: 0,
      dueDate: invoice.due_date,
      mode: invoice.mode,
      customerInvoiceUrl,
      lineItems: items.map((it) => ({
        name: it.name,
        quantity: it.quantity,
        lineTotalKobo: it.line_total_kobo,
      })),
      pdfBuffer,
      receiptNumber,
      transactionRef,
      verifiedAt: args.receipt?.issued_at || verifiedAt,
    },
    {
      transporterOverride: args.transporterOverride,
      smtpConfigOverride: args.smtpConfigOverride,
    },
  );

  if (sendResult.ok) {
    try {
      await repo.markBillingEmailSent(invoice.id, 'receipt', sendResult.messageId);
    } catch (err) {
      console.warn('[DBD] Post-send receipt email outbox update failed:', err instanceof Error ? err.message : err);
      return {
        emailType: 'receipt',
        deliveryStatus: 'pending',
        ambiguousDelivery: true,
        errorCode: 'TRACKING_UPDATE_FAILED',
      };
    }
    try {
      await repo.recordActivity({
        actor_email: args.actorEmail || 'system',
        action: 'receipt.email_sent',
        entity_type: 'receipt',
        entity_id: receiptNumber,
        summary: `Emailed verified receipt PDF ${receiptNumber} to ${recipientEmail}`,
      });
    } catch {
      // Non-blocking secondary log
    }
    return {
      emailType: 'receipt',
      deliveryStatus: 'sent',
      ambiguousDelivery: false,
    };
  }

  try {
    await repo.markBillingEmailFailed(invoice.id, 'receipt', {
      error: sendResult.sanitizedError,
      ambiguousDelivery: sendResult.ambiguousDelivery,
    });
    await repo.recordActivity({
      actor_email: args.actorEmail || 'system',
      action: sendResult.unconfigured ? 'receipt.email_pending' : 'receipt.email_failed',
      entity_type: 'receipt',
      entity_id: receiptNumber,
      summary: `${sendResult.unconfigured ? 'Pending' : 'Failed'} receipt email for ${receiptNumber} (${sendResult.errorCode})`,
    });
  } catch {
    // Non-blocking
  }

  return {
    emailType: 'receipt',
    deliveryStatus: sendResult.unconfigured ? 'pending' : 'failed',
    ambiguousDelivery: sendResult.ambiguousDelivery,
    errorCode: sendResult.errorCode,
    sanitizedError: sendResult.sanitizedError,
  };
}
