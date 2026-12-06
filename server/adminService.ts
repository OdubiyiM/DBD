import crypto from 'node:crypto';
import {
  createSupabaseRepository,
  getSupabaseEnvConfig,
  type DbInvoiceStatus,
  type DbPaymentStage,
  type DbdRepository,
  type InquirySource,
  type InquiryStatus,
  type ProjectStage,
} from './supabaseAdapter.js';
import { authenticateOwnerPassword, verifyOwnerRequest, type OwnerVerifier } from './adminAuth.js';
import {
  getPaystackKeyState,
  issueScopedInvoiceToken,
  isAllowedPaystackHostedUrl,
  type PaystackMode,
} from './paystackService.js';
import {
  extractValidSingleEmail,
  getSmtpConfigState,
  sendInquiryNotificationEmail,
  type MailTransporterLike,
  type SmtpConfigState,
} from './mailService.js';
import { generateBillingPdfBuffer } from './pdfService.js';
import {
  deliverInvoiceEmailWithOutbox,
  deliverReceiptEmailWithOutbox,
} from './billingOutboxService.js';

export interface AdminServiceResult {
  status: number;
  headers?: Record<string, string>;
  body: unknown;
  rawText?: string;
  rawBuffer?: Buffer;
}

const PUBLIC_INQUIRY_RATE = new Map<string, number[]>();
const INQUIRY_WINDOW_MS = 10 * 60_000;
const INQUIRY_MAX = 10;

const ALLOWED_PLANS = new Set(['Basic', 'Business', 'Pro', 'Revamp']);
const INQUIRY_STATUSES: ReadonlySet<InquiryStatus> = new Set(['new', 'contacted', 'qualified', 'converted', 'closed']);
const INQUIRY_SOURCES: ReadonlySet<InquirySource> = new Set(['website_form', 'owner_manual', 'whatsapp_note', 'other']);
const PROJECT_STAGES: ReadonlySet<ProjectStage> = new Set([
  'agreed',
  'in_progress',
  'review',
  'completed',
  'on_hold',
  'cancelled',
]);
const PAYMENT_STAGES: ReadonlySet<DbPaymentStage> = new Set(['deposit', 'balance', 'full', 'other']);
const PRQ_RE = /^PRQ_[A-Za-z0-9]{4,40}$/;

function checkInquiryRate(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const key = ip || 'anon';
  const prev = (PUBLIC_INQUIRY_RATE.get(key) || []).filter((t) => now - t < INQUIRY_WINDOW_MS);
  if (prev.length >= INQUIRY_MAX) {
    const oldest = prev[0];
    PUBLIC_INQUIRY_RATE.set(key, prev);
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((INQUIRY_WINDOW_MS - (now - oldest)) / 1000)) };
  }
  prev.push(now);
  PUBLIC_INQUIRY_RATE.set(key, prev);
  return { allowed: true };
}

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function makeRef(prefix: string): string {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
}

function maskEmailAddress(email: string): string {
  const at = email.indexOf('@');
  if (at <= 1) return '***';
  return `${email.slice(0, 2)}***@${email.slice(at + 1)}`;
}

function getRangeCutoff(range: string): Date | null {
  const days = range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : null;
  if (!days) return null;
  return new Date(Date.now() - days * 86_400_000);
}

function getRepoOrFail(repoOverride?: DbdRepository): { ok: true; repo: DbdRepository } | { ok: false; result: AdminServiceResult } {
  if (repoOverride) return { ok: true, repo: repoOverride };
  const cfg = getSupabaseEnvConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      result: {
        status: 503,
        body: {
          ok: false,
          error: 'storage_unconfigured',
          message: 'Durable Supabase storage is not configured on this server yet.',
        },
      },
    };
  }
  return { ok: true, repo: createSupabaseRepository(cfg) };
}

export interface InquiryMailOptions {
  transporterOverride?: MailTransporterLike;
  smtpConfigOverride?: SmtpConfigState;
}

async function deliverInquiryNotification(
  repo: DbdRepository,
  inquiry: Awaited<ReturnType<DbdRepository['createInquiry']>>,
  options?: InquiryMailOptions & { actorEmail?: string; allowAmbiguousRetry?: boolean },
): Promise<{
  notificationStatus: 'sent' | 'pending';
  ambiguousDelivery: boolean;
  errorCode?: string;
}> {
  const cfg = options?.smtpConfigOverride ?? getSmtpConfigState();
  let claim: Awaited<ReturnType<DbdRepository['claimRequestNotification']>>;
  try {
    claim = await repo.claimRequestNotification({
      inquiryId: inquiry.id,
      inquiryReference: inquiry.reference,
      recipientEmail: cfg.receiver,
      allowAmbiguousRetry: options?.allowAmbiguousRetry,
    });
  } catch (err) {
    console.warn(
      '[DBD] Notification claim failed safely:',
      err instanceof Error ? err.message : err,
    );
    return {
      notificationStatus: 'pending',
      ambiguousDelivery: false,
      errorCode: 'NOTIFICATION_CLAIM_FAILED',
    };
  }

  if (!claim.available) {
    try {
      await repo.recordActivity({
        actor_email: options?.actorEmail || 'public-website',
        action: 'inquiry.notification_pending',
        entity_type: 'inquiry',
        entity_id: inquiry.reference,
        summary: `Notification tracking migration pending for ${inquiry.reference}`,
      });
    } catch {
      // Never block intake confirmation on secondary activity log
    }
    return { notificationStatus: 'pending', ambiguousDelivery: false, errorCode: 'MIGRATION_MISSING' };
  }

  if (!claim.claimed) {
    if (claim.status === 'sent') {
      return { notificationStatus: 'sent', ambiguousDelivery: false };
    }
    return {
      notificationStatus: 'pending',
      ambiguousDelivery: claim.ambiguousDelivery || claim.status === 'sending',
    };
  }

  const sendResult = await sendInquiryNotificationEmail(inquiry, {
    transporterOverride: options?.transporterOverride,
    smtpConfigOverride: cfg,
  });

  if (sendResult.ok) {
    // Post-send DB tracking errors must NEVER crash the public endpoint or trigger duplicate sends
    let trackingFailed = false;
    try {
      await repo.markRequestNotificationSent(inquiry.id, sendResult.messageId);
    } catch (err) {
      trackingFailed = true;
      console.warn(
        '[DBD] Post-SMTP request_notifications tracking update failed (mail already accepted):',
        err instanceof Error ? err.message : err,
      );
    }

    try {
      await repo.recordActivity({
        actor_email: options?.actorEmail || 'public-website',
        action: trackingFailed ? 'inquiry.notification_pending' : 'inquiry.notification_sent',
        entity_type: 'inquiry',
        entity_id: inquiry.reference,
        summary: trackingFailed
          ? `SMTP accepted request email for ${inquiry.reference}, awaiting durable tracking update`
          : `Sent request notification email for ${inquiry.reference}`,
      });
    } catch {
      // Secondary audit log failure must not fail the intake response
    }

    if (trackingFailed) {
      return {
        notificationStatus: 'pending',
        ambiguousDelivery: true,
        errorCode: 'TRACKING_UPDATE_FAILED',
      };
    }

    return { notificationStatus: 'sent', ambiguousDelivery: false };
  }

  try {
    await repo.markRequestNotificationFailed(inquiry.id, {
      error: sendResult.sanitizedError,
      ambiguousDelivery: sendResult.ambiguousDelivery,
    });
  } catch (err) {
    console.warn(
      '[DBD] markRequestNotificationFailed warning:',
      err instanceof Error ? err.message : err,
    );
  }

  try {
    await repo.recordActivity({
      actor_email: options?.actorEmail || 'public-website',
      action: sendResult.unconfigured ? 'inquiry.notification_pending' : 'inquiry.notification_failed',
      entity_type: 'inquiry',
      entity_id: inquiry.reference,
      summary: `${sendResult.unconfigured ? 'Pending' : 'Failed'} email notification for ${inquiry.reference} (${sendResult.errorCode}${sendResult.ambiguousDelivery ? ', ambiguous' : ''})`,
    });
  } catch {
    // Secondary audit log failure must not crash the intake endpoint
  }

  return {
    notificationStatus: 'pending',
    ambiguousDelivery: sendResult.ambiguousDelivery,
    errorCode: sendResult.errorCode,
  };
}

export async function handlePublicInquiryCreate(
  rawBody: unknown,
  clientIp = 'anonymous',
  repoOverride?: DbdRepository,
  mailOptions?: InquiryMailOptions,
): Promise<AdminServiceResult> {
  const rate = checkInquiryRate(clientIp);
  if (!rate.allowed) {
    return {
      status: 429,
      headers: { 'Retry-After': String(rate.retryAfterSec ?? 30) },
      body: {
        ok: false,
        error: 'rate_limited',
        fallbackRecommended: true,
        message: 'Too many inquiries from this connection. Please use WhatsApp or email directly.',
      },
    };
  }

  if (!rawBody || typeof rawBody !== 'object') {
    return { status: 400, body: { ok: false, error: 'invalid_payload', message: 'Invalid inquiry payload.' } };
  }

  const body = rawBody as Record<string, unknown>;
  // Honeypot trap for bots
  const honeypot = typeof body.websiteHp === 'string' ? body.websiteHp.trim() : '';
  if (honeypot.length > 0) {
    return { status: 400, body: { ok: false, error: 'invalid_submission', message: 'Invalid inquiry submission.' } };
  }

  const businessName = typeof body.businessName === 'string' ? body.businessName.trim() : '';
  const contactName = typeof body.contactName === 'string' ? body.contactName.trim() : '';
  const contactInfo = typeof body.contactInfo === 'string' ? body.contactInfo.trim() : '';
  const planId = typeof body.planId === 'string' && ALLOWED_PLANS.has(body.planId.trim()) ? body.planId.trim() : 'Basic';
  const brief = typeof body.brief === 'string' ? body.brief.trim() : '';
  const existingUrlRaw = typeof body.existingUrl === 'string' ? body.existingUrl.trim() : '';
  const targetDateRaw = typeof body.targetDate === 'string' ? body.targetDate.trim() : '';
  const idempotencyRaw = typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim() : '';

  if (
    businessName.length < 2 ||
    businessName.length > 100 ||
    contactName.length < 2 ||
    contactName.length > 100 ||
    contactInfo.length < 3 ||
    contactInfo.length > 120 ||
    brief.length < 5 ||
    brief.length > 1200
  ) {
    return {
      status: 400,
      body: {
        ok: false,
        error: 'validation_error',
        message: 'Please complete business name, your name, contact info, and a clear project brief.',
      },
    };
  }

  let existingUrl: string | null = null;
  if (existingUrlRaw) {
    try {
      const u = new URL(existingUrlRaw);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') {
        return { status: 400, body: { ok: false, error: 'invalid_url', message: 'Existing website URL must use http or https.' } };
      }
      existingUrl = u.toString().slice(0, 250);
    } catch {
      return { status: 400, body: { ok: false, error: 'invalid_url', message: 'Existing website URL is invalid.' } };
    }
  }

  const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(targetDateRaw) ? targetDateRaw : null;
  const desiredFeatures = Array.isArray(body.desiredFeatures)
    ? body.desiredFeatures.filter((f): f is string => typeof f === 'string' && f.trim().length > 0).map((f) => f.trim().slice(0, 100)).slice(0, 8)
    : [];

  const idempotencyKey =
    idempotencyRaw && /^[A-Za-z0-9_-]{12,80}$/.test(idempotencyRaw) ? idempotencyRaw : null;

  const repoResult = getRepoOrFail(repoOverride);
  if (!repoResult.ok) {
    return {
      status: 503,
      body: {
        ok: false,
        error: 'storage_unconfigured',
        message: 'Project request intake storage is not configured on this server yet. Please try again later.',
      },
    };
  }
  const { repo } = repoResult;

  if (idempotencyKey) {
    const existing = await repo.getInquiryByIdempotencyKey(idempotencyKey);
    if (existing) {
      const delivery = await deliverInquiryNotification(repo, existing, mailOptions);
      return {
        status: 200,
        body: {
          ok: true,
          deduplicated: true,
          reference: existing.reference,
          createdAt: existing.created_at,
          notificationStatus: delivery.notificationStatus,
          message:
            delivery.notificationStatus === 'sent'
              ? `Request received. Reference ${existing.reference}.`
              : `Request received with reference ${existing.reference}. Email notification is pending — no action is needed from you.`,
        },
      };
    }
  }

  const reference = makeRef('DBD-INQ');
  const created = await repo.createInquiry({
    reference,
    idempotency_key: idempotencyKey,
    source: 'website_form',
    status: 'new',
    business_name: businessName,
    contact_name: contactName,
    contact_info: contactInfo,
    plan_id: planId,
    existing_url: existingUrl,
    target_date: targetDate,
    desired_features: desiredFeatures,
    brief,
    owner_notes: '',
    converted_client_id: null,
    converted_project_id: null,
  });

  try {
    await repo.recordActivity({
      actor_email: 'public-website',
      action: 'inquiry.created',
      entity_type: 'inquiry',
      entity_id: created.reference,
      summary: `New website inquiry ${created.reference} from ${created.business_name} (${created.plan_id})`,
    });
  } catch {
    // Secondary audit log failure must not block inquiry intake
  }

  const delivery = await deliverInquiryNotification(repo, created, mailOptions);

  return {
    status: 201,
    body: {
      ok: true,
      deduplicated: false,
      reference: created.reference,
      createdAt: created.created_at,
      notificationStatus: delivery.notificationStatus,
      message:
        delivery.notificationStatus === 'sent'
          ? `Request received. Reference ${created.reference}.`
          : `Request received with reference ${created.reference}. Email notification is pending — no action is needed from you.`,
    },
  };
}

export interface AdminRouteInput {
  method: string;
  routePath: string;
  query?: Record<string, string | undefined>;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
  requestOrigin?: string;
  repoOverride?: DbdRepository;
  verifierOverride?: OwnerVerifier;
  paystackFetchOverride?: typeof fetch;
  transporterOverride?: MailTransporterLike;
  smtpConfigOverride?: SmtpConfigState;
}

export async function handleAdminRequest(input: AdminRouteInput): Promise<AdminServiceResult> {
  const method = input.method.toUpperCase();
  const route = input.routePath.replace(/^\/+|\/+$/g, '');
  const query = input.query || {};
  const isMutation = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';

  // Public non-secret readiness status (booleans only)
  if (route === 'auth/status' && method === 'GET') {
    const supa = getSupabaseEnvConfig();
    const paystack = getPaystackKeyState();
    return {
      status: 200,
      body: {
        ok: true,
        supabaseConfigured: supa.configured,
        ownerAuthConfigured: supa.authConfigured,
        paystackMode: paystack.activeMode,
        paystackTestConfigured: paystack.testConfigured,
        paystackLiveConfigured: paystack.liveConfigured,
        paystackLiveEnabled: paystack.liveEnabled,
        geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
      },
    };
  }

  if (route === 'auth/login' && method === 'POST') {
    const rec = input.body && typeof input.body === 'object' ? (input.body as Record<string, unknown>) : {};
    const authResult = await authenticateOwnerPassword(rec.email, rec.password);
    if (!authResult.ok) {
      return {
        status: authResult.status,
        body: { ok: false, error: authResult.error, message: authResult.message },
      };
    }
    return {
      status: 200,
      body: {
        ok: true,
        accessToken: authResult.accessToken,
        expiresIn: authResult.expiresIn,
        email: authResult.email,
      },
    };
  }

  if (route === 'auth/logout' && method === 'POST') {
    return { status: 200, body: { ok: true } };
  }

  // ALL remaining /api/admin/* endpoints fail closed unless owner JWT + allowlist verify cleanly
  const verifier: OwnerVerifier = input.verifierOverride
    ? input.verifierOverride
    : (hdrs, opts) => verifyOwnerRequest(hdrs, opts);

  const authCheck = await verifier(input.headers, { isMutation });
  if (!authCheck.ok) {
    return {
      status: authCheck.status,
      body: {
        ok: false,
        error: authCheck.error,
        message: authCheck.message,
      },
    };
  }

  const owner = authCheck.session;
  if (route === 'auth/session' && method === 'GET') {
    return { status: 200, body: { ok: true, owner } };
  }

  const repoRes = getRepoOrFail(input.repoOverride);
  if (!repoRes.ok) return repoRes.result;
  const { repo } = repoRes;

  // 1. OVERVIEW & KPI RECONCILIATION
  if ((route === '' || route === 'overview') && method === 'GET') {
    const range = query.range || '30d';
    const cutoff = getRangeCutoff(range);

    const [inquiries, clients, projects, invoices, payments, receipts, activity] = await Promise.all([
      repo.listInquiries(),
      repo.listClients(),
      repo.listProjects(),
      repo.listInvoices(),
      repo.listPayments(),
      repo.listReceipts(),
      repo.listActivity(12),
    ]);

    const clientMap = new Map(clients.map((c) => [c.id, c]));
    const receiptByInv = new Map(receipts.map((r) => [r.invoice_id, r]));

    // KPIs matching exact specification:
    const newInquiries = inquiries.filter((i) => i.status === 'new').length;
    const activeProjects = projects.filter(
      (p) => p.stage === 'agreed' || p.stage === 'in_progress' || p.stage === 'review',
    ).length;

    const verifiedPaymentsInPeriod = payments.filter((p) => {
      if (p.status !== 'succeeded' && p.status !== 'refunded') return false;
      if (!cutoff) return true;
      const dt = new Date(p.verified_at || p.created_at);
      return !Number.isNaN(dt.getTime()) && dt >= cutoff;
    });

    const paymentsReceivedKobo = verifiedPaymentsInPeriod.reduce(
      (sum, p) => sum + Math.max(0, p.amount_kobo - p.refunded_kobo),
      0,
    );

    const issuedInvoices = invoices.filter((inv) => inv.status !== 'void' && inv.status !== 'draft');
    const outstandingInvoicesKobo = issuedInvoices.reduce((sum, inv) => sum + Math.max(0, inv.balance_kobo), 0);

    // Reconciliation math
    const totalVerifiedPaymentsKobo = payments
      .filter((p) => p.status === 'succeeded' || p.status === 'refunded')
      .reduce((sum, p) => sum + p.amount_kobo, 0);
    const totalRefundedKobo = payments
      .filter((p) => p.status === 'succeeded' || p.status === 'refunded')
      .reduce((sum, p) => sum + p.refunded_kobo, 0);
    const netPaymentsReceivedKobo = totalVerifiedPaymentsKobo - totalRefundedKobo;

    const totalIssuedDueKobo = issuedInvoices.reduce((sum, inv) => sum + inv.amount_due_kobo, 0);
    const totalIssuedPaidKobo = issuedInvoices.reduce((sum, inv) => sum + inv.amount_paid_kobo, 0);
    const invoiceBalanceDiscrepancies = invoices.filter(
      (inv) => inv.amount_paid_kobo + inv.balance_kobo !== inv.amount_due_kobo,
    ).length;

    const pipeline = (['new', 'contacted', 'qualified', 'converted', 'closed'] as InquiryStatus[]).map((st) => ({
      status: st,
      count: inquiries.filter((i) => i.status === st).length,
    }));

    const recentInvoices = invoices.slice(0, 8).map((inv) => ({
      ...inv,
      clientName: clientMap.get(inv.client_id)?.business_name || 'Client',
      receiptNumber: receiptByInv.get(inv.id)?.receipt_number || null,
    }));

    const supa = getSupabaseEnvConfig();
    const paystack = getPaystackKeyState();

    return {
      status: 200,
      body: {
        ok: true,
        range,
        kpis: {
          newInquiries,
          activeProjects,
          paymentsReceivedKobo,
          outstandingInvoicesKobo,
        },
        pipeline,
        collection: {
          totalIssuedDueKobo,
          totalIssuedPaidKobo,
          outstandingInvoicesKobo,
          progressPercent:
            totalIssuedDueKobo > 0 ? Math.min(100, Math.round((totalIssuedPaidKobo / totalIssuedDueKobo) * 100)) : 0,
        },
        reconciliation: {
          totalVerifiedPaymentsKobo,
          totalRefundedKobo,
          netPaymentsReceivedKobo,
          totalIssuedPaidKobo,
          invoiceBalanceDiscrepancies,
          ledgerBalanced: invoiceBalanceDiscrepancies === 0 && netPaymentsReceivedKobo === totalIssuedPaidKobo,
        },
        recentInvoices,
        recentActivity: activity,
        integrations: {
          supabaseConfigured: supa.configured,
          ownerAuthConfigured: supa.authConfigured,
          allowlistCount: supa.allowlistEmails.length,
          paystackMode: paystack.activeMode,
          paystackTestConfigured: paystack.testConfigured,
          paystackLiveConfigured: paystack.liveConfigured,
          paystackLiveEnabled: paystack.liveEnabled,
          geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
        },
      },
    };
  }

  // 2. INQUIRIES LIST / CREATE / UPDATE / CONVERT
  if (route === 'inquiries' && method === 'GET') {
    const [inquiries, projects, clients, notifications] = await Promise.all([
      repo.listInquiries(),
      repo.listProjects(),
      repo.listClients(),
      repo.listRequestNotifications().catch(() => []),
    ]);
    const projectMap = new Map(projects.map((p) => [p.id, p]));
    const clientMap = new Map(clients.map((c) => [c.id, c]));
    const notifMap = new Map(notifications.map((n) => [n.inquiry_id, n]));
    const search = (query.q || '').trim().toLowerCase();
    const statusFilter = (query.status || '').trim().toLowerCase();

    const filtered = inquiries.filter((inq) => {
      if (statusFilter && statusFilter !== 'all' && inq.status !== statusFilter) return false;
      if (search) {
        const hay = `${inq.reference} ${inq.business_name} ${inq.contact_name} ${inq.contact_info} ${inq.plan_id}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    return {
      status: 200,
      body: {
        ok: true,
        inquiries: filtered.map((inq) => {
          const notif = notifMap.get(inq.id);
          return {
            ...inq,
            convertedProject: inq.converted_project_id ? projectMap.get(inq.converted_project_id) || null : null,
            convertedClient: inq.converted_client_id ? clientMap.get(inq.converted_client_id) || null : null,
            notification: notif
              ? {
                  status: notif.status,
                  ambiguousDelivery: notif.ambiguous_delivery,
                  attempts: notif.attempts,
                  lastError: notif.last_error,
                  sentAt: notif.sent_at,
                }
              : null,
          };
        }),
      },
    };
  }

  if (route === 'inquiries' && method === 'POST') {
    const body = (input.body && typeof input.body === 'object' ? input.body : {}) as Record<string, unknown>;
    const businessName = typeof body.businessName === 'string' ? body.businessName.trim() : '';
    const contactName = typeof body.contactName === 'string' ? body.contactName.trim() : '';
    const contactInfo = typeof body.contactInfo === 'string' ? body.contactInfo.trim() : '';
    const planId = typeof body.planId === 'string' && ALLOWED_PLANS.has(body.planId.trim()) ? body.planId.trim() : 'Basic';
    const source: InquirySource =
      typeof body.source === 'string' && INQUIRY_SOURCES.has(body.source as InquirySource)
        ? (body.source as InquirySource)
        : 'owner_manual';
    const brief = typeof body.brief === 'string' ? body.brief.trim() : '';
    const ownerNotes = typeof body.ownerNotes === 'string' ? body.ownerNotes.trim().slice(0, 1200) : '';

    if (businessName.length < 2 || contactName.length < 2 || contactInfo.length < 3 || brief.length < 3) {
      return {
        status: 400,
        body: { ok: false, error: 'validation_error', message: 'Business name, contact name, contact info, and brief are required.' },
      };
    }

    const reference = makeRef('DBD-INQ');
    const created = await repo.createInquiry({
      reference,
      idempotency_key: null,
      source,
      status: 'new',
      business_name: businessName,
      contact_name: contactName,
      contact_info: contactInfo,
      plan_id: planId,
      existing_url: typeof body.existingUrl === 'string' && body.existingUrl.trim() ? body.existingUrl.trim().slice(0, 250) : null,
      target_date: typeof body.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.targetDate) ? body.targetDate : null,
      desired_features: [],
      brief,
      owner_notes: ownerNotes,
      converted_client_id: null,
      converted_project_id: null,
    });

    await repo.recordActivity({
      actor_email: owner.email,
      action: 'inquiry.manual_created',
      entity_type: 'inquiry',
      entity_id: created.reference,
      summary: `Logged inquiry ${created.reference} for ${created.business_name}`,
    });

    return { status: 201, body: { ok: true, inquiry: created } };
  }

  if (route === 'inquiries' && method === 'PATCH') {
    const body = (input.body && typeof input.body === 'object' ? input.body : {}) as Record<string, unknown>;
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!id) return { status: 400, body: { ok: false, error: 'missing_id', message: 'Inquiry id is required.' } };

    const existing = await repo.getInquiryById(id);
    if (!existing) return { status: 404, body: { ok: false, error: 'not_found', message: 'Inquiry not found.' } };

    const patch: Partial<typeof existing> = {};
    if (typeof body.status === 'string') {
      if (!INQUIRY_STATUSES.has(body.status as InquiryStatus)) {
        return { status: 400, body: { ok: false, error: 'invalid_status', message: 'Invalid inquiry status.' } };
      }
      patch.status = body.status as InquiryStatus;
    }
    if (typeof body.ownerNotes === 'string') {
      patch.owner_notes = body.ownerNotes.trim().slice(0, 2000);
    }

    const updated = await repo.updateInquiry(id, patch);
    await repo.recordActivity({
      actor_email: owner.email,
      action: 'inquiry.updated',
      entity_type: 'inquiry',
      entity_id: existing.reference,
      summary: `Updated inquiry ${existing.reference}${patch.status ? ` -> ${patch.status}` : ''}`,
    });

    return { status: 200, body: { ok: true, inquiry: updated } };
  }

  if (route === 'inquiries/convert' && method === 'POST') {
    const body = (input.body && typeof input.body === 'object' ? input.body : {}) as Record<string, unknown>;
    const inquiryId = typeof body.inquiryId === 'string' ? body.inquiryId.trim() : '';
    if (!inquiryId) {
      return { status: 400, body: { ok: false, error: 'missing_inquiry_id', message: 'inquiryId is required.' } };
    }

    const inq = await repo.getInquiryById(inquiryId);
    if (!inq) return { status: 404, body: { ok: false, error: 'not_found', message: 'Inquiry not found.' } };

    // Single idempotent conversion guarantee
    if (inq.converted_project_id) {
      const [existingProj, existingClient] = await Promise.all([
        repo.getProjectById(inq.converted_project_id),
        inq.converted_client_id ? repo.getClientById(inq.converted_client_id) : Promise.resolve(null),
      ]);
      if (existingProj) {
        return {
          status: 200,
          body: { ok: true, deduplicated: true, client: existingClient, project: existingProj },
        };
      }
    }

    const existingByInquiry = await repo.getProjectByInquiryId(inq.id);
    if (existingByInquiry) {
      const existingClient = await repo.getClientById(existingByInquiry.client_id);
      return {
        status: 200,
        body: { ok: true, deduplicated: true, client: existingClient, project: existingByInquiry },
      };
    }

    const approvedQuoteKobo = Math.trunc(Number(body.approvedQuoteKobo));
    if (!Number.isFinite(approvedQuoteKobo) || approvedQuoteKobo < 0) {
      return {
        status: 400,
        body: { ok: false, error: 'invalid_quote_kobo', message: 'Approved quote amount in kobo must be 0 or greater.' },
      };
    }

    const stage: ProjectStage =
      typeof body.stage === 'string' && PROJECT_STAGES.has(body.stage as ProjectStage)
        ? (body.stage as ProjectStage)
        : 'agreed';

    const title =
      typeof body.title === 'string' && body.title.trim().length >= 2
        ? body.title.trim().slice(0, 140)
        : `${inq.business_name} (${inq.plan_id})`;
    const scopeSummary =
      typeof body.scopeSummary === 'string' ? body.scopeSummary.trim().slice(0, 1500) : inq.brief;
    const nextAction =
      typeof body.nextAction === 'string' ? body.nextAction.trim().slice(0, 300) : 'Confirm agreed quote & milestone invoice';
    const dueDate =
      typeof body.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dueDate) ? body.dueDate : inq.target_date;

    const explicitEmail = typeof body.clientEmail === 'string' ? extractValidSingleEmail(body.clientEmail) : null;
    const contactEmail = extractValidSingleEmail(inq.contact_info);
    const resolvedEmail = explicitEmail || contactEmail;
    const resolvedPhone = contactEmail ? null : inq.contact_info;

    const client = await repo.createClient({
      business_name: inq.business_name,
      contact_name: inq.contact_name,
      email: resolvedEmail,
      phone: resolvedPhone,
      notes: inq.owner_notes,
    });

    const paystack = getPaystackKeyState();
    const projectMode: PaystackMode =
      typeof body.mode === 'string' && body.mode.trim().toLowerCase() === 'live' && paystack.liveEnabled
        ? 'live'
        : paystack.activeMode;

    const project = await repo.createProject({
      reference: makeRef('DBD-PRJ'),
      inquiry_id: inq.id,
      client_id: client.id,
      title,
      stage,
      approved_quote_kobo: approvedQuoteKobo,
      currency: 'NGN',
      scope_summary: scopeSummary,
      next_action: nextAction,
      due_date: dueDate,
      mode: projectMode,
    });

    const updatedInq = await repo.updateInquiry(inq.id, {
      status: 'converted',
      converted_client_id: client.id,
      converted_project_id: project.id,
    });

    await repo.recordActivity({
      actor_email: owner.email,
      action: 'inquiry.converted',
      entity_type: 'project',
      entity_id: project.reference,
      summary: `Converted ${inq.reference} -> Project ${project.reference} (${client.business_name})`,
    });

    return {
      status: 201,
      body: { ok: true, deduplicated: false, inquiry: updatedInq, client, project },
    };
  }

  if (route === 'inquiries/retry-notification' && method === 'POST') {
    const body = (input.body && typeof input.body === 'object' ? input.body : {}) as Record<string, unknown>;
    const inquiryId = typeof body.inquiryId === 'string' ? body.inquiryId.trim() : '';
    if (!inquiryId) {
      return { status: 400, body: { ok: false, error: 'missing_inquiry_id', message: 'inquiryId is required.' } };
    }
    const inq = await repo.getInquiryById(inquiryId);
    if (!inq) return { status: 404, body: { ok: false, error: 'not_found', message: 'Inquiry not found.' } };

    const existingNotif = await repo.getRequestNotificationByInquiryId(inq.id);
    if (existingNotif?.status === 'sent') {
      return {
        status: 200,
        body: { ok: true, alreadySent: true, notificationStatus: 'sent' },
      };
    }

    const confirmNotInInbox = body.confirmNotInInbox === true;
    if ((existingNotif?.ambiguous_delivery || existingNotif?.status === 'sending') && !confirmNotInInbox) {
      return {
        status: 409,
        body: {
          ok: false,
          error: 'ambiguous_delivery',
          message:
            'Previous SMTP send may already have been accepted (or timed out mid-transfer). Check the owner inbox before retrying, or confirm the email is not there.',
        },
      };
    }

    const delivery = await deliverInquiryNotification(repo, inq, {
      transporterOverride: input.transporterOverride,
      smtpConfigOverride: input.smtpConfigOverride,
      actorEmail: owner.email,
      allowAmbiguousRetry: confirmNotInInbox,
    });
    return {
      status: delivery.notificationStatus === 'sent' ? 200 : 502,
      body: {
        ok: delivery.notificationStatus === 'sent',
        notificationStatus: delivery.notificationStatus,
        ambiguousDelivery: delivery.ambiguousDelivery,
        errorCode: delivery.errorCode || null,
      },
    };
  }

  // 3. PROJECTS LIST & UPDATE
  if (route === 'projects' && method === 'GET') {
    const [projects, clients, invoices] = await Promise.all([
      repo.listProjects(),
      repo.listClients(),
      repo.listInvoices(),
    ]);
    const clientMap = new Map(clients.map((c) => [c.id, c]));
    return {
      status: 200,
      body: {
        ok: true,
        clients,
        projects: projects.map((p) => ({
          ...p,
          client: clientMap.get(p.client_id) || null,
          invoiceCount: invoices.filter((inv) => inv.project_id === p.id).length,
        })),
      },
    };
  }

  if (route === 'projects' && method === 'PATCH') {
    const body = (input.body && typeof input.body === 'object' ? input.body : {}) as Record<string, unknown>;
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    const existing = id ? await repo.getProjectById(id) : null;
    if (!existing) return { status: 404, body: { ok: false, error: 'not_found', message: 'Project not found.' } };

    const patch: Partial<typeof existing> = {};
    if (typeof body.stage === 'string') {
      if (!PROJECT_STAGES.has(body.stage as ProjectStage)) {
        return { status: 400, body: { ok: false, error: 'invalid_stage', message: 'Invalid project stage.' } };
      }
      patch.stage = body.stage as ProjectStage;
    }
    if (body.approvedQuoteKobo !== undefined) {
      const kobo = Math.trunc(Number(body.approvedQuoteKobo));
      if (!Number.isFinite(kobo) || kobo < 0) {
        return { status: 400, body: { ok: false, error: 'invalid_quote_kobo', message: 'Quote kobo must be non-negative.' } };
      }
      patch.approved_quote_kobo = kobo;
    }
    if (typeof body.nextAction === 'string') patch.next_action = body.nextAction.trim().slice(0, 300);
    if (typeof body.scopeSummary === 'string') patch.scope_summary = body.scopeSummary.trim().slice(0, 1500);
    if (typeof body.dueDate === 'string') {
      patch.due_date = /^\d{4}-\d{2}-\d{2}$/.test(body.dueDate) ? body.dueDate : null;
    }

    const updated = await repo.updateProject(id, patch);
    await repo.recordActivity({
      actor_email: owner.email,
      action: 'project.updated',
      entity_type: 'project',
      entity_id: existing.reference,
      summary: `Updated project ${existing.reference}${patch.stage ? ` -> ${patch.stage}` : ''}`,
    });
    return { status: 200, body: { ok: true, project: updated } };
  }

  // 4. INVOICES LIST, PDF, CREATE, ISSUE/FREEZE/VOID/REISSUE, RETRY EMAIL
  if (route === 'invoices' && method === 'GET') {
    const [invoices, items, clients, projects, receipts, outbox] = await Promise.all([
      repo.listInvoices(),
      repo.listAllInvoiceItems(),
      repo.listClients(),
      repo.listProjects(),
      repo.listReceipts(),
      repo.listBillingEmailOutbox().catch(() => []),
    ]);
    const clientMap = new Map(clients.map((c) => [c.id, c]));
    const projectMap = new Map(projects.map((p) => [p.id, p]));
    const receiptByInv = new Map(receipts.map((r) => [r.invoice_id, r]));
    const invEmailMap = new Map<string, typeof outbox[number]>();
    const recEmailMap = new Map<string, typeof outbox[number]>();
    for (const row of outbox) {
      if (row.email_type === 'invoice') invEmailMap.set(row.invoice_id, row);
      if (row.email_type === 'receipt') recEmailMap.set(row.invoice_id, row);
    }

    return {
      status: 200,
      body: {
        ok: true,
        clients,
        projects,
        invoices: invoices.map((inv) => {
          const invMail = invEmailMap.get(inv.id);
          const recMail = recEmailMap.get(inv.id);
          return {
            ...inv,
            items: items.filter((it) => it.invoice_id === inv.id),
            client: clientMap.get(inv.client_id) || null,
            project: inv.project_id ? projectMap.get(inv.project_id) || null : null,
            receipt: receiptByInv.get(inv.id) || null,
            emailOutbox: {
              invoice: invMail
                ? {
                    status: invMail.status,
                    ambiguousDelivery: invMail.ambiguous_delivery,
                    recipientEmail: invMail.recipient_email,
                    lastError: invMail.last_error,
                    sentAt: invMail.sent_at,
                    attempts: invMail.attempts,
                  }
                : null,
              receipt: recMail
                ? {
                    status: recMail.status,
                    ambiguousDelivery: recMail.ambiguous_delivery,
                    recipientEmail: recMail.recipient_email,
                    lastError: recMail.last_error,
                    sentAt: recMail.sent_at,
                    attempts: recMail.attempts,
                  }
                : null,
            },
          };
        }),
      },
    };
  }

  if (route === 'invoices/pdf' && method === 'GET') {
    const id = (query.id || '').trim();
    const invoiceNumber = (query.invoiceNumber || '').trim();
    const docType = query.doc === 'receipt' ? 'receipt' : 'invoice';

    const inv = id
      ? await repo.getInvoiceById(id)
      : invoiceNumber
        ? await repo.getInvoiceByLookup(invoiceNumber)
        : null;
    if (!inv) {
      return { status: 404, body: { ok: false, error: 'not_found', message: 'Invoice not found.' } };
    }

    const [items, client, receipt] = await Promise.all([
      repo.listInvoiceItems(inv.id),
      repo.getClientById(inv.client_id),
      repo.getReceiptByInvoiceId(inv.id),
    ]);

    if (docType === 'receipt' && (inv.status !== 'paid' || !receipt)) {
      return {
        status: 409,
        body: {
          ok: false,
          error: 'receipt_not_ready',
          message: 'Receipt PDF is only available after payment is verified.',
        },
      };
    }

    const pdfBuf = await generateBillingPdfBuffer({
      docType,
      invoiceNumber: inv.invoice_number,
      quoteRef: inv.quote_ref,
      paymentStage: inv.stage_label,
      status: inv.status,
      mode: inv.mode,
      issuedAt: inv.issued_at || inv.created_at,
      dueDate: inv.due_date,
      customerName: client?.business_name || 'Approved Client',
      customerContactName: client?.contact_name || null,
      customerEmail: client?.email || client?.phone || 'Not supplied',
      customerPhone: client?.phone || null,
      lineItems: items.map((it) => ({
        name: it.name,
        description: it.description,
        quantity: it.quantity,
        unitAmountKobo: it.unit_amount_kobo,
        lineTotalKobo: it.line_total_kobo,
      })),
      amountDueKobo: inv.amount_due_kobo,
      amountPaidKobo: inv.amount_paid_kobo,
      balanceKobo: inv.balance_kobo,
      note: inv.note,
      paymentRef: receipt?.snapshot?.providerReference
        ? String(receipt.snapshot.providerReference)
        : inv.paystack_request_code,
      receiptNumber: receipt?.receipt_number || null,
      verifiedAt: receipt?.issued_at || null,
      verificationSource: docType === 'receipt' ? 'paystack_server_verified' : null,
    });

    const filenameBase = (
      docType === 'receipt' && receipt ? receipt.receipt_number : inv.invoice_number
    ).replace(/[^A-Za-z0-9_.-]/g, '_');

    return {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filenameBase}.pdf"`,
        'Cache-Control': 'no-store',
      },
      body: null,
      rawBuffer: pdfBuf,
    };
  }

  if (route === 'invoices' && method === 'POST') {
    const body = (input.body && typeof input.body === 'object' ? input.body : {}) as Record<string, unknown>;
    const paystack = getPaystackKeyState();
    const rawMode = typeof body.mode === 'string' && body.mode.trim() ? body.mode.trim().toLowerCase() : paystack.activeMode;
    if (rawMode !== 'test' && rawMode !== 'live') {
      return {
        status: 400,
        body: { ok: false, error: 'invalid_mode', message: 'Invoice mode must be test or live.' },
      };
    }
    const requestedMode: PaystackMode = rawMode;
    if (requestedMode === 'live' && !paystack.liveEnabled) {
      return {
        status: 403,
        body: {
          ok: false,
          error: 'live_mode_blocked',
          message: 'Live Paystack payments are disabled on this server. Set PAYSTACK_LIVE_ENABLED=true and configure PAYSTACK_LIVE_SECRET_KEY (sk_live_...) first.',
        },
      };
    }

    const clientId = typeof body.clientId === 'string' ? body.clientId.trim() : '';
    const projectId = typeof body.projectId === 'string' && body.projectId.trim() ? body.projectId.trim() : null;
    let client = clientId ? await repo.getClientById(clientId) : null;
    const draftClient = body.newClient && typeof body.newClient === 'object' ? body.newClient as Record<string, unknown> : null;
    const field = (key: string, max: number) => typeof draftClient?.[key] === 'string' ? String(draftClient[key]).trim().slice(0, max) : '';
    if (!client && (clientId || !draftClient || !field('businessName', 140) || !field('contactName', 140) || (!field('email', 254) && !field('phone', 40)))) {
      return { status: 400, body: { ok: false, error: 'invalid_client', message: 'Select a client or enter their name, business and email or phone.' } };
    }
    if (!client && field('email', 254) && !extractValidSingleEmail(field('email', 254))) {
      return { status: 400, body: { ok: false, error: 'invalid_email', message: 'Enter a valid email address.' } };
    }

    // Allow attaching/updating a client email cleanly during invoice creation
    const explicitClientEmailRaw = typeof body.clientEmail === 'string' ? body.clientEmail.trim() : '';
    if (client && explicitClientEmailRaw) {
      const validOverrideEmail = extractValidSingleEmail(explicitClientEmailRaw);
      if (!validOverrideEmail) {
        return { status: 400, body: { ok: false, error: 'invalid_email', message: 'Enter a valid client email address.' } };
      }
      if (validOverrideEmail !== client.email) {
        client = (await repo.updateClient(client.id, { email: validOverrideEmail })) || client;
      }
    }

    const project = projectId ? await repo.getProjectById(projectId) : null;
    if (projectId && (!project || !client || project.client_id !== client.id)) {
      return { status: 400, body: { ok: false, error: 'invalid_project', message: 'Linked project not found.' } };
    }

    const paymentStage: DbPaymentStage =
      typeof body.paymentStage === 'string' && PAYMENT_STAGES.has(body.paymentStage as DbPaymentStage)
        ? (body.paymentStage as DbPaymentStage)
        : 'full';
    const stageLabel =
      typeof body.stageLabel === 'string' && body.stageLabel.trim()
        ? body.stageLabel.trim().slice(0, 120)
        : paymentStage === 'deposit'
          ? 'Owner-Approved Deposit Invoice'
          : paymentStage === 'balance'
            ? 'Owner-Approved Balance Invoice'
            : paymentStage === 'full'
              ? 'Full-Scope Agreed Invoice'
              : 'Custom Milestone Invoice';

    const quoteRef =
      typeof body.quoteRef === 'string' && body.quoteRef.trim()
        ? body.quoteRef.trim().toUpperCase().slice(0, 60)
        : project?.reference || makeRef('DBD-Q');

    const rawItems = Array.isArray(body.lineItems) ? body.lineItems : [];
    if (rawItems.length === 0 || rawItems.length > 20) {
      return { status: 400, body: { ok: false, error: 'invalid_line_items', message: 'Include 1 to 20 line items.' } };
    }

    let computedTotal = 0;
    const parsedItems: Array<{ name: string; description: string; quantity: number; unit_amount_kobo: number; line_total_kobo: number; sort_order: number }> = [];
    for (let idx = 0; idx < rawItems.length; idx++) {
      const raw = rawItems[idx] as Record<string, unknown>;
      const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 140) : '';
      const description = typeof raw.description === 'string' ? raw.description.trim().slice(0, 300) : '';
      const quantity = Math.trunc(Number(raw.quantity));
      const unitKobo = Math.trunc(Number(raw.unitAmountKobo));
      if (!name || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitKobo) || unitKobo <= 0) {
        return {
          status: 400,
          body: { ok: false, error: 'invalid_line_item', message: `Line item ${idx + 1} needs a name, positive quantity, and positive kobo amount.` },
        };
      }
      const lineTotal = quantity * unitKobo;
      computedTotal += lineTotal;
      parsedItems.push({
        sort_order: idx,
        name,
        description,
        quantity,
        unit_amount_kobo: unitKobo,
        line_total_kobo: lineTotal,
      });
    }

    if (body.expectedTotalKobo !== undefined && Math.trunc(Number(body.expectedTotalKobo)) !== computedTotal) {
      return {
        status: 409,
        body: { ok: false, error: 'amount_mismatch', message: 'Line items total does not match expected kobo amount.' },
      };
    }

    const requestCodeRaw = typeof body.paystackRequestCode === 'string' ? body.paystackRequestCode.trim() : '';
    if (requestCodeRaw && !PRQ_RE.test(requestCodeRaw)) {
      return {
        status: 400,
        body: { ok: false, error: 'invalid_request_code', message: 'Paystack request code must start with PRQ_.' },
      };
    }

    const hostedUrlRaw = typeof body.hostedInvoiceUrl === 'string' ? body.hostedInvoiceUrl.trim() : '';
    if (hostedUrlRaw && !isAllowedPaystackHostedUrl(hostedUrlRaw)) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'invalid_hosted_url',
          message: 'Hosted Paystack URL must be HTTPS on paystack.com or checkout.paystack.com.',
        },
      };
    }

    const dueDate =
      typeof body.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dueDate) ? body.dueDate : null;
    const issueNow = body.issueImmediately === true;
    const invoiceNumber = makeRef('DBD-INV');
    const scoped = issueScopedInvoiceToken(invoiceNumber);

    if (!client) {
      client = await repo.createClient({
        business_name: field('businessName', 140),
        contact_name: field('contactName', 140),
        email: extractValidSingleEmail(field('email', 254)) || null,
        phone: field('phone', 40) || null,
        notes: '',
      });
    }
    const nowIso = new Date().toISOString();
    const { invoice, items } = await repo.createInvoice(
      {
        invoice_number: invoiceNumber,
        project_id: projectId,
        client_id: client.id,
        quote_ref: quoteRef,
        payment_stage: paymentStage,
        stage_label: stageLabel,
        currency: 'NGN',
        amount_due_kobo: computedTotal,
        amount_paid_kobo: 0,
        balance_kobo: computedTotal,
        status: issueNow ? 'issued' : 'draft',
        owner_approved: true,
        frozen_at: issueNow ? nowIso : null,
        issued_at: issueNow ? nowIso : null,
        due_date: dueDate,
        paystack_request_code: requestCodeRaw || null,
        hosted_invoice_url:
          hostedUrlRaw || (requestCodeRaw ? `https://paystack.com/pay/${encodeURIComponent(requestCodeRaw)}` : null),
        access_token_hash: scoped.tokenHash,
        mode: requestedMode,
        note: typeof body.note === 'string' ? body.note.trim().slice(0, 600) : '',
      },
      parsedItems,
    );

    await repo.recordActivity({
      actor_email: owner.email,
      action: issueNow ? 'invoice.issued' : 'invoice.drafted',
      entity_type: 'invoice',
      entity_id: invoice.invoice_number,
      summary: `${issueNow ? 'Issued' : 'Drafted'} ${invoice.invoice_number} (₦${(invoice.amount_due_kobo / 100).toLocaleString('en-NG')}, ${requestedMode})`,
    });

    const invoiceEmail = issueNow
      ? await deliverInvoiceEmailWithOutbox(repo, {
          invoice,
          items,
          client,
          scopedToken: scoped.token,
          requestOrigin: input.requestOrigin,
          actorEmail: owner.email,
          transporterOverride: input.transporterOverride,
          smtpConfigOverride: input.smtpConfigOverride,
        })
      : null;

    return {
      status: 201,
      body: {
        ok: true,
        invoice: { ...invoice, items },
        customerAccessToken: scoped.token,
        invoiceEmail,
      },
    };
  }

  if (route === 'invoices' && method === 'PATCH') {
    const body = (input.body && typeof input.body === 'object' ? input.body : {}) as Record<string, unknown>;
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    const action = typeof body.action === 'string' ? body.action.trim() : '';
    const existing = id ? await repo.getInvoiceById(id) : null;
    if (!existing) return { status: 404, body: { ok: false, error: 'not_found', message: 'Invoice not found.' } };

    if (action === 'issue') {
      if (existing.status !== 'draft') {
        return { status: 409, body: { ok: false, error: 'invalid_state', message: 'Only draft invoices can be issued.' } };
      }
      const nowIso = new Date().toISOString();
      const scoped = issueScopedInvoiceToken(existing.invoice_number);
      const updated = await repo.updateInvoice(id, {
        status: 'issued',
        issued_at: existing.issued_at || nowIso,
        frozen_at: existing.frozen_at || nowIso,
        access_token_hash: existing.access_token_hash || scoped.tokenHash,
      });
      await repo.recordActivity({
        actor_email: owner.email,
        action: 'invoice.issued',
        entity_type: 'invoice',
        entity_id: existing.invoice_number,
        summary: `Issued and froze invoice ${existing.invoice_number}`,
      });
      const [items, client] = await Promise.all([
        repo.listInvoiceItems(id),
        repo.getClientById(existing.client_id),
      ]);
      const finalInv = updated || existing;
      const invoiceEmail = await deliverInvoiceEmailWithOutbox(repo, {
        invoice: finalInv,
        items,
        client,
        scopedToken: scoped.token,
        requestOrigin: input.requestOrigin,
        actorEmail: owner.email,
        transporterOverride: input.transporterOverride,
        smtpConfigOverride: input.smtpConfigOverride,
      });
      return {
        status: 200,
        body: { ok: true, invoice: finalInv, customerAccessToken: scoped.token, invoiceEmail },
      };
    }

    if (action === 'void') {
      if (existing.status === 'paid') {
        return { status: 409, body: { ok: false, error: 'cannot_void_paid', message: 'Paid invoices cannot be voided; record a refund explicitly instead.' } };
      }
      const updated = await repo.updateInvoice(id, { status: 'void', balance_kobo: 0 });
      await repo.recordActivity({
        actor_email: owner.email,
        action: 'invoice.voided',
        entity_type: 'invoice',
        entity_id: existing.invoice_number,
        summary: `Voided invoice ${existing.invoice_number}`,
      });
      return { status: 200, body: { ok: true, invoice: updated } };
    }

    if (action === 'reissue') {
      if (existing.status === 'paid') {
        return { status: 409, body: { ok: false, error: 'cannot_reissue_paid', message: 'Paid invoices cannot be reissued.' } };
      }
      const paystack = getPaystackKeyState();
      if (existing.mode === 'live' && !paystack.liveEnabled) {
        return {
          status: 403,
          body: { ok: false, error: 'live_mode_blocked', message: 'Cannot reissue a live invoice while live payments are disabled.' },
        };
      }
      await repo.updateInvoice(id, { status: 'void', balance_kobo: 0 });
      const [oldItems, client] = await Promise.all([
        repo.listInvoiceItems(id),
        repo.getClientById(existing.client_id),
      ]);
      const newNum = makeRef('DBD-INV');
      const scoped = issueScopedInvoiceToken(newNum);
      const nowIso = new Date().toISOString();
      const { invoice, items } = await repo.createInvoice(
        {
          invoice_number: newNum,
          project_id: existing.project_id,
          client_id: existing.client_id,
          quote_ref: existing.quote_ref,
          payment_stage: existing.payment_stage,
          stage_label: existing.stage_label,
          currency: 'NGN',
          amount_due_kobo: existing.amount_due_kobo,
          amount_paid_kobo: 0,
          balance_kobo: existing.amount_due_kobo,
          status: 'issued',
          owner_approved: true,
          frozen_at: nowIso,
          issued_at: nowIso,
          due_date: existing.due_date,
          paystack_request_code: null,
          hosted_invoice_url: null,
          access_token_hash: scoped.tokenHash,
          mode: existing.mode,
          note: `Reissued from voided invoice ${existing.invoice_number}. ${existing.note}`.trim(),
        },
        oldItems.map((it, idx) => ({
          sort_order: idx,
          name: it.name,
          description: it.description,
          quantity: it.quantity,
          unit_amount_kobo: it.unit_amount_kobo,
          line_total_kobo: it.line_total_kobo,
        })),
      );

      await repo.recordActivity({
        actor_email: owner.email,
        action: 'invoice.reissued',
        entity_type: 'invoice',
        entity_id: invoice.invoice_number,
        summary: `Voided ${existing.invoice_number} and reissued ${invoice.invoice_number}`,
      });

      const invoiceEmail = await deliverInvoiceEmailWithOutbox(repo, {
        invoice,
        items,
        client,
        scopedToken: scoped.token,
        requestOrigin: input.requestOrigin,
        actorEmail: owner.email,
        transporterOverride: input.transporterOverride,
        smtpConfigOverride: input.smtpConfigOverride,
      });

      return {
        status: 201,
        body: {
          ok: true,
          invoice: { ...invoice, items },
          customerAccessToken: scoped.token,
          invoiceEmail,
        },
      };
    }

    if (action === 'attach_paystack') {
      if (existing.status === 'paid' || existing.status === 'void') {
        return { status: 409, body: { ok: false, error: 'invoice_locked', message: 'Cannot modify Paystack link on paid or void invoice.' } };
      }
      const reqCode = typeof body.paystackRequestCode === 'string' ? body.paystackRequestCode.trim() : '';
      const hostedUrl = typeof body.hostedInvoiceUrl === 'string' ? body.hostedInvoiceUrl.trim() : '';
      if (!PRQ_RE.test(reqCode)) {
        return { status: 400, body: { ok: false, error: 'invalid_request_code', message: 'Valid PRQ_... code required.' } };
      }
      const resolvedUrl = hostedUrl;
      if (!isAllowedPaystackHostedUrl(resolvedUrl)) {
        return { status: 400, body: { ok: false, error: 'invalid_hosted_url', message: 'Paystack URL must use HTTPS on paystack.com.' } };
      }
      const updated = await repo.updateInvoice(id, {
        paystack_request_code: reqCode,
        hosted_invoice_url: resolvedUrl,
      });
      await repo.recordActivity({
        actor_email: owner.email,
        action: 'invoice.paystack_linked',
        entity_type: 'invoice',
        entity_id: existing.invoice_number,
        summary: `Linked Paystack ${existing.mode} ${reqCode} to ${existing.invoice_number}`,
      });
      return { status: 200, body: { ok: true, invoice: updated } };
    }

    if (action === 'issue_token') {
      const scoped = issueScopedInvoiceToken(existing.invoice_number);
      await repo.updateInvoice(id, { access_token_hash: scoped.tokenHash });
      return { status: 200, body: { ok: true, customerAccessToken: scoped.token } };
    }

    return { status: 400, body: { ok: false, error: 'invalid_action', message: 'Unsupported invoice action.' } };
  }

  if (route === 'invoices/retry-email' && method === 'POST') {
    const body = (input.body && typeof input.body === 'object' ? input.body : {}) as Record<string, unknown>;
    const invoiceId = typeof body.invoiceId === 'string' ? body.invoiceId.trim() : '';
    const emailType = body.emailType === 'receipt' ? 'receipt' : body.emailType === 'invoice' ? 'invoice' : null;
    if (!invoiceId || !emailType) {
      return { status: 400, body: { ok: false, error: 'invalid_request', message: 'invoiceId and emailType (invoice or receipt) are required.' } };
    }

    const inv = await repo.getInvoiceById(invoiceId);
    if (!inv) return { status: 404, body: { ok: false, error: 'not_found', message: 'Invoice not found.' } };

    if (emailType === 'invoice' && (inv.status === 'draft' || inv.status === 'void')) {
      return { status: 409, body: { ok: false, error: 'invalid_state', message: 'Draft or void invoices cannot be emailed.' } };
    }

    const [items, initialClient, receipt] = await Promise.all([
      repo.listInvoiceItems(inv.id),
      repo.getClientById(inv.client_id),
      repo.getReceiptByInvoiceId(inv.id),
    ]);
    let client = initialClient;

    if (emailType === 'receipt' && (inv.status !== 'paid' || !receipt)) {
      return { status: 409, body: { ok: false, error: 'receipt_not_ready', message: 'Payment must be verified before emailing a receipt.' } };
    }

    const overrideEmailRaw = typeof body.clientEmail === 'string' ? body.clientEmail.trim() : '';
    if (overrideEmailRaw && client) {
      const validOverride = extractValidSingleEmail(overrideEmailRaw);
      if (!validOverride) {
        return { status: 400, body: { ok: false, error: 'invalid_email', message: 'Enter a valid customer email address.' } };
      }
      client = (await repo.updateClient(client.id, { email: validOverride })) || client;
    }

    const existingOutbox = await repo.getBillingEmailOutboxEntry(inv.id, emailType);
    if (existingOutbox?.status === 'sent') {
      return { status: 200, body: { ok: true, alreadySent: true, deliveryStatus: 'sent' } };
    }

    const confirmNotInInbox = body.confirmNotInInbox === true;
    if ((existingOutbox?.ambiguous_delivery || existingOutbox?.status === 'sending') && !confirmNotInInbox) {
      return {
        status: 409,
        body: {
          ok: false,
          error: 'ambiguous_delivery',
          message:
            'A previous email attempt may already have been delivered (or timed out mid-send). Confirm the customer did not receive it before retrying.',
        },
      };
    }

    const scoped = issueScopedInvoiceToken(inv.invoice_number);
    if (!inv.access_token_hash) {
      await repo.updateInvoice(inv.id, { access_token_hash: scoped.tokenHash });
    }

    const outcome =
      emailType === 'invoice'
        ? await deliverInvoiceEmailWithOutbox(repo, {
            invoice: inv,
            items,
            client,
            scopedToken: scoped.token,
            requestOrigin: input.requestOrigin,
            actorEmail: owner.email,
            allowAmbiguousRetry: confirmNotInInbox,
            transporterOverride: input.transporterOverride,
            smtpConfigOverride: input.smtpConfigOverride,
          })
        : await deliverReceiptEmailWithOutbox(repo, {
            invoice: inv,
            items,
            client,
            receipt: receipt!,
            receiptNumber: receipt!.receipt_number,
            transactionRef: String(receipt!.snapshot?.providerReference || inv.paystack_request_code || inv.invoice_number),
            verifiedAt: receipt!.issued_at,
            verificationSource: 'paystack_server_verified',
            scopedToken: scoped.token,
            requestOrigin: input.requestOrigin,
            actorEmail: owner.email,
            allowAmbiguousRetry: confirmNotInInbox,
            transporterOverride: input.transporterOverride,
            smtpConfigOverride: input.smtpConfigOverride,
          });

    return {
      status: outcome.deliveryStatus === 'sent' ? 200 : outcome.deliveryStatus === 'skipped_no_email' ? 400 : 502,
      body: {
        ok: outcome.deliveryStatus === 'sent',
        ...outcome,
      },
    };
  }

  // 5. PAYMENTS & IMMUTABLE RECEIPTS
  if (route === 'payments' && method === 'GET') {
    const [payments, invoices, clients, receipts] = await Promise.all([
      repo.listPayments(),
      repo.listInvoices(),
      repo.listClients(),
      repo.listReceipts(),
    ]);
    const invMap = new Map(invoices.map((i) => [i.id, i]));
    const clientMap = new Map(clients.map((c) => [c.id, c]));
    const receiptByPayment = new Map(receipts.map((r) => [r.payment_id, r]));

    return {
      status: 200,
      body: {
        ok: true,
        payments: payments.map((p) => {
          const inv = invMap.get(p.invoice_id);
          return {
            ...p,
            invoiceNumber: inv?.invoice_number || '',
            clientName: inv ? clientMap.get(inv.client_id)?.business_name || '' : '',
            receipt: receiptByPayment.get(p.id) || null,
          };
        }),
        receipts,
      },
    };
  }

  if (route === 'payments/refund' && method === 'POST') {
    const body = (input.body && typeof input.body === 'object' ? input.body : {}) as Record<string, unknown>;
    const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
    const payment = paymentId ? await repo.getPaymentById(paymentId) : null;
    if (!payment) return { status: 404, body: { ok: false, error: 'not_found', message: 'Payment not found.' } };

    const refundKobo = Math.trunc(Number(body.refundKobo));
    if (!Number.isFinite(refundKobo) || refundKobo <= 0 || payment.refunded_kobo + refundKobo > payment.amount_kobo) {
      return {
        status: 400,
        body: { ok: false, error: 'invalid_refund_kobo', message: 'Refund amount must be positive and cannot exceed remaining verified payment.' },
      };
    }

    const nextRefunded = payment.refunded_kobo + refundKobo;
    const fullyRefunded = nextRefunded === payment.amount_kobo;
    const updatedPayment = await repo.updatePayment(payment.id, {
      refunded_kobo: nextRefunded,
      status: fullyRefunded ? 'refunded' : payment.status,
    });

    const inv = await repo.getInvoiceById(payment.invoice_id);
    if (inv) {
      const nextPaid = Math.max(0, inv.amount_paid_kobo - refundKobo);
      await repo.updateInvoice(inv.id, {
        amount_paid_kobo: nextPaid,
        balance_kobo: inv.amount_due_kobo - nextPaid,
        status: fullyRefunded ? ('refunded' as DbInvoiceStatus) : inv.status,
      });
    }

    await repo.recordActivity({
      actor_email: owner.email,
      action: 'payment.refund_recorded',
      entity_type: 'payment',
      entity_id: payment.provider_reference,
      summary: `Recorded ${payment.mode === 'live' ? 'live' : 'test'} refund ₦${(refundKobo / 100).toLocaleString('en-NG')} on ${payment.provider_reference}`,
    });

    return { status: 200, body: { ok: true, payment: updatedPayment } };
  }

  // 6. ACTIVITY & SETTINGS
  if (route === 'activity' && method === 'GET') {
    const activity = await repo.listActivity(100);
    return { status: 200, body: { ok: true, activity } };
  }

  if (route === 'settings' && method === 'GET') {
    const supa = getSupabaseEnvConfig();
    const paystack = getPaystackKeyState();
    const smtp = getSmtpConfigState();
    return {
      status: 200,
      body: {
        ok: true,
        workspaceName: 'DBD Studio — Owner Workspace',
        timezone: 'Africa/Lagos',
        currency: 'NGN',
        ownerEmail: owner.email,
        allowlistHints: supa.allowlistEmails.map(maskEmailAddress),
        integrations: {
          supabaseConfigured: supa.configured,
          ownerAuthConfigured: supa.authConfigured,
          paystackMode: paystack.activeMode,
          paystackTestConfigured: paystack.testConfigured,
          paystackLiveConfigured: paystack.liveConfigured,
          paystackLiveEnabled: paystack.liveEnabled,
          smtpConfigured: smtp.configured,
          geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
        },
      },
    };
  }

  // 7. OWNER CSV EXPORT WITH FORMULA-INJECTION PROTECTION
  if (route === 'export' && method === 'GET') {
    const entity = (query.entity || 'inquiries').trim().toLowerCase();
    let lines: string[] = [];

    if (entity === 'inquiries') {
      const rows = await repo.listInquiries();
      lines.push(['reference', 'status', 'source', 'business_name', 'contact_name', 'contact_info', 'plan_id', 'created_at'].join(','));
      for (const r of rows) {
        lines.push([r.reference, r.status, r.source, r.business_name, r.contact_name, r.contact_info, r.plan_id, r.created_at].map(sanitizeCsvCell).join(','));
      }
    } else if (entity === 'invoices') {
      const [rows, clients] = await Promise.all([repo.listInvoices(), repo.listClients()]);
      const cmap = new Map(clients.map((c) => [c.id, c.business_name]));
      lines.push(['invoice_number', 'client', 'quote_ref', 'stage', 'status', 'amount_due_kobo', 'amount_paid_kobo', 'balance_kobo', 'mode', 'issued_at'].join(','));
      for (const r of rows) {
        lines.push([r.invoice_number, cmap.get(r.client_id) || '', r.quote_ref, r.payment_stage, r.status, r.amount_due_kobo, r.amount_paid_kobo, r.balance_kobo, r.mode, r.issued_at || ''].map(sanitizeCsvCell).join(','));
      }
    } else if (entity === 'payments') {
      const [rows, invs] = await Promise.all([repo.listPayments(), repo.listInvoices()]);
      const imap = new Map(invs.map((i) => [i.id, i.invoice_number]));
      lines.push(['provider_reference', 'invoice_number', 'status', 'amount_kobo', 'refunded_kobo', 'currency', 'mode', 'verified_at'].join(','));
      for (const r of rows) {
        lines.push([r.provider_reference, imap.get(r.invoice_id) || '', r.status, r.amount_kobo, r.refunded_kobo, r.currency, r.mode, r.verified_at || ''].map(sanitizeCsvCell).join(','));
      }
    } else {
      return { status: 400, body: { ok: false, error: 'invalid_export_entity', message: 'Export entity must be inquiries, invoices, or payments.' } };
    }

    await repo.recordActivity({
      actor_email: owner.email,
      action: 'export.csv',
      entity_type: entity,
      entity_id: entity,
      summary: `Exported ${entity} CSV snapshot`,
    });

    return {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="dbd-${entity}-${new Date().toISOString().slice(0, 10)}.csv"`,
        'Cache-Control': 'no-store',
      },
      body: null,
      rawText: lines.join('\r\n'),
    };
  }

  return { status: 404, body: { ok: false, error: 'not_found', message: 'Admin API route not found.' } };
}
