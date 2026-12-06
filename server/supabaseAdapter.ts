import crypto from 'node:crypto';

export type InquiryStatus = 'new' | 'contacted' | 'qualified' | 'converted' | 'closed';
export type InquirySource = 'website_form' | 'owner_manual' | 'whatsapp_note' | 'other';
export type ProjectStage = 'agreed' | 'in_progress' | 'review' | 'completed' | 'on_hold' | 'cancelled';
export type DbInvoiceStatus =
  | 'draft'
  | 'issued'
  | 'paid'
  | 'void'
  | 'failed'
  | 'abandoned'
  | 'overdue'
  | 'refunded'
  | 'mismatch';
export type DbPaymentStage = 'deposit' | 'balance' | 'full' | 'other';
export type DbPaymentStatus = 'pending' | 'succeeded' | 'failed' | 'cancelled' | 'refunded' | 'mismatch';

export interface DbInquiry {
  id: string;
  reference: string;
  idempotency_key: string | null;
  source: InquirySource;
  status: InquiryStatus;
  business_name: string;
  contact_name: string;
  contact_info: string;
  plan_id: string;
  existing_url: string | null;
  target_date: string | null;
  desired_features: string[];
  brief: string;
  owner_notes: string;
  converted_client_id: string | null;
  converted_project_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbClient {
  id: string;
  business_name: string;
  contact_name: string;
  email: string | null;
  phone: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface DbProject {
  id: string;
  reference: string;
  inquiry_id: string | null;
  client_id: string;
  title: string;
  stage: ProjectStage;
  approved_quote_kobo: number;
  currency: 'NGN';
  scope_summary: string;
  next_action: string;
  due_date: string | null;
  mode: 'test' | 'live';
  created_at: string;
  updated_at: string;
}

export interface DbInvoiceItem {
  id: string;
  invoice_id: string;
  sort_order: number;
  name: string;
  description: string;
  quantity: number;
  unit_amount_kobo: number;
  line_total_kobo: number;
}

export interface DbInvoice {
  id: string;
  invoice_number: string;
  project_id: string | null;
  client_id: string;
  quote_ref: string;
  payment_stage: DbPaymentStage;
  stage_label: string;
  currency: 'NGN';
  amount_due_kobo: number;
  amount_paid_kobo: number;
  balance_kobo: number;
  status: DbInvoiceStatus;
  owner_approved: boolean;
  frozen_at: string | null;
  issued_at: string | null;
  due_date: string | null;
  paystack_request_code: string | null;
  hosted_invoice_url: string | null;
  access_token_hash: string | null;
  mode: 'test' | 'live';
  note: string;
  created_at: string;
  updated_at: string;
}

export interface DbPayment {
  id: string;
  invoice_id: string;
  provider: string;
  provider_reference: string;
  request_code: string | null;
  status: DbPaymentStatus;
  amount_kobo: number;
  refunded_kobo: number;
  currency: 'NGN';
  mode: 'test' | 'live';
  verification_source: string;
  gateway_response: string;
  verified_at: string | null;
  created_at: string;
}

export interface DbReceipt {
  id: string;
  receipt_number: string;
  invoice_id: string;
  payment_id: string;
  mode: 'test' | 'live';
  issued_at: string;
  snapshot: Record<string, unknown>;
}

export interface DbPaymentEvent {
  id: string;
  event_key: string;
  provider: string;
  event_type: string;
  invoice_id: string | null;
  mode: 'test' | 'live';
  status: string;
  processed_at: string;
}

export interface DbActivityEvent {
  id: string;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_id: string;
  summary: string;
  created_at: string;
}

export type RequestNotificationStatus = 'sending' | 'sent' | 'failed';

export interface DbRequestNotification {
  id: string;
  inquiry_id: string;
  inquiry_reference: string;
  status: RequestNotificationStatus;
  ambiguous_delivery: boolean;
  attempts: number;
  recipient_email: string;
  provider_message_id: string | null;
  last_error: string | null;
  claimed_at: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClaimRequestNotificationResult {
  available: boolean;
  claimed: boolean;
  status: RequestNotificationStatus | 'unconfigured';
  ambiguousDelivery: boolean;
  attempts: number;
}

export type DbPaymentAttemptStatus =
  | 'initializing'
  | 'initialized'
  | 'ambiguous'
  | 'succeeded'
  | 'failed'
  | 'abandoned'
  | 'cancelled';

export interface DbPaymentAttempt {
  id: string;
  invoice_id: string;
  provider: string;
  provider_reference: string;
  access_code: string | null;
  authorization_url: string | null;
  amount_kobo: number;
  currency: 'NGN';
  mode: 'test' | 'live';
  customer_email: string;
  status: DbPaymentAttemptStatus;
  last_error?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReservePaymentAttemptResult {
  ok: boolean;
  action:
    | 'reserved'
    | 'reuse_initialized'
    | 'pending'
    | 'already_paid'
    | 'not_payable'
    | 'not_found'
    | 'conflict'
    | 'invalid';
  error?: string;
  attempt?: DbPaymentAttempt;
}

export type BillingEmailType = 'invoice' | 'receipt';
export type BillingEmailStatus = 'sending' | 'sent' | 'failed';

export interface DbBillingEmailOutbox {
  id: string;
  invoice_id: string;
  email_type: BillingEmailType;
  recipient_email: string;
  status: BillingEmailStatus;
  ambiguous_delivery: boolean;
  attempts: number;
  provider_message_id: string | null;
  last_error: string | null;
  claimed_at: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClaimBillingEmailResult {
  available: boolean;
  claimed: boolean;
  status: BillingEmailStatus | 'unconfigured';
  ambiguousDelivery: boolean;
  attempts: number;
}

export interface SupabaseEnvConfig {
  configured: boolean;
  authConfigured: boolean;
  url?: string;
  anonKey?: string;
  serviceRoleKey?: string;
  allowlistEmails: string[];
}

export function getSupabaseEnvConfig(): SupabaseEnvConfig {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = (process.env.SUPABASE_ANON_KEY || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const allowlistRaw = (process.env.OWNER_ALLOWLIST_EMAILS || '').trim();
  const allowlistEmails = allowlistRaw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.includes('@'));

  const validUrl = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(url) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(url);
  const dbReady = Boolean(validUrl && serviceRoleKey.length > 20);
  const authReady = Boolean(dbReady && anonKey.length > 20 && allowlistEmails.length > 0);

  return {
    configured: dbReady,
    authConfigured: authReady,
    url: validUrl ? url : undefined,
    anonKey: anonKey || undefined,
    serviceRoleKey: serviceRoleKey || undefined,
    allowlistEmails,
  };
}

export interface DbdRepository {
  // Inquiries
  listInquiries(): Promise<DbInquiry[]>;
  getInquiryById(id: string): Promise<DbInquiry | null>;
  getInquiryByIdempotencyKey(key: string): Promise<DbInquiry | null>;
  createInquiry(input: Omit<DbInquiry, 'id' | 'created_at' | 'updated_at'>): Promise<DbInquiry>;
  updateInquiry(id: string, patch: Partial<DbInquiry>): Promise<DbInquiry | null>;

  // Clients
  listClients(): Promise<DbClient[]>;
  getClientById(id: string): Promise<DbClient | null>;
  createClient(input: Omit<DbClient, 'id' | 'created_at' | 'updated_at'>): Promise<DbClient>;
  updateClient(id: string, patch: Partial<DbClient>): Promise<DbClient | null>;

  // Projects
  listProjects(): Promise<DbProject[]>;
  getProjectById(id: string): Promise<DbProject | null>;
  getProjectByInquiryId(inquiryId: string): Promise<DbProject | null>;
  createProject(input: Omit<DbProject, 'id' | 'created_at' | 'updated_at'>): Promise<DbProject>;
  updateProject(id: string, patch: Partial<DbProject>): Promise<DbProject | null>;

  // Invoices & Items
  listInvoices(): Promise<DbInvoice[]>;
  getInvoiceById(id: string): Promise<DbInvoice | null>;
  getInvoiceByLookup(refOrCode: string): Promise<DbInvoice | null>;
  listInvoiceItems(invoiceId: string): Promise<DbInvoiceItem[]>;
  listAllInvoiceItems(): Promise<DbInvoiceItem[]>;
  createInvoice(
    invoice: Omit<DbInvoice, 'id' | 'created_at' | 'updated_at'>,
    items: Array<Omit<DbInvoiceItem, 'id' | 'invoice_id'>>,
  ): Promise<{ invoice: DbInvoice; items: DbInvoiceItem[] }>;
  updateInvoice(id: string, patch: Partial<DbInvoice>): Promise<DbInvoice | null>;

  // Payments, Receipts & Events
  listPayments(): Promise<DbPayment[]>;
  getPaymentById(id: string): Promise<DbPayment | null>;
  updatePayment(id: string, patch: Partial<DbPayment>): Promise<DbPayment | null>;
  listReceipts(): Promise<DbReceipt[]>;
  getReceiptByInvoiceId(invoiceId: string): Promise<DbReceipt | null>;
  createPaymentAttempt(input: Omit<DbPaymentAttempt, 'id' | 'created_at' | 'updated_at'>): Promise<DbPaymentAttempt>;
  reservePaymentAttempt(args: {
    invoiceId: string;
    providerReference: string;
    amountKobo: number;
    mode: 'test' | 'live';
    customerEmail: string;
  }): Promise<ReservePaymentAttemptResult>;
  completePaymentAttemptInit(args: {
    attemptId: string;
    providerReference: string;
    status: 'initialized' | 'ambiguous' | 'failed';
    accessCode?: string | null;
    authorizationUrl?: string | null;
    lastError?: string | null;
  }): Promise<{ ok: boolean; error?: string; attempt?: DbPaymentAttempt }>;
  getPaymentAttemptByReference(reference: string): Promise<DbPaymentAttempt | null>;
  listPaymentAttemptsByInvoiceId(invoiceId: string): Promise<DbPaymentAttempt[]>;
  updatePaymentAttemptStatus(reference: string, status: DbPaymentAttemptStatus): Promise<void>;
  listPaymentEvents(limit?: number): Promise<DbPaymentEvent[]>;
  settlePaystackInvoice(args: {
    eventKey: string;
    invoiceId: string;
    providerReference: string;
    requestCode: string | null;
    amountKobo: number;
    mode: 'test' | 'live';
    verificationSource: string;
    gatewayResponse: string;
    verifiedAt: string;
    receiptNumber: string;
    receiptSnapshot: Record<string, unknown>;
  }): Promise<{
    ok: boolean;
    deduplicated?: boolean;
    duplicateCharge?: boolean;
    existingReference?: string;
    conflictingReference?: string;
    error?: string;
    paymentId?: string;
    receiptNumber?: string;
  }>;

  // Activity Log
  listActivity(limit?: number): Promise<DbActivityEvent[]>;
  recordActivity(entry: Omit<DbActivityEvent, 'id' | 'created_at'>): Promise<DbActivityEvent>;

  // Request Email Notifications
  claimRequestNotification(args: {
    inquiryId: string;
    inquiryReference: string;
    recipientEmail: string;
    allowAmbiguousRetry?: boolean;
  }): Promise<ClaimRequestNotificationResult>;
  markRequestNotificationSent(inquiryId: string, messageId: string): Promise<void>;
  markRequestNotificationFailed(
    inquiryId: string,
    args: { error: string; ambiguousDelivery: boolean },
  ): Promise<void>;
  getRequestNotificationByInquiryId(inquiryId: string): Promise<DbRequestNotification | null>;
  listRequestNotifications(): Promise<DbRequestNotification[]>;

  // Billing Email Outbox (Invoice & Receipt PDFs)
  claimBillingEmail(args: {
    invoiceId: string;
    emailType: BillingEmailType;
    recipientEmail: string;
    allowAmbiguousRetry?: boolean;
  }): Promise<ClaimBillingEmailResult>;
  markBillingEmailSent(invoiceId: string, emailType: BillingEmailType, messageId: string): Promise<void>;
  markBillingEmailFailed(
    invoiceId: string,
    emailType: BillingEmailType,
    args: { error: string; ambiguousDelivery: boolean },
  ): Promise<void>;
  listBillingEmailOutbox(): Promise<DbBillingEmailOutbox[]>;
  getBillingEmailOutboxEntry(invoiceId: string, emailType: BillingEmailType): Promise<DbBillingEmailOutbox | null>;
}

/**
 * Production Supabase PostgREST Repository.
 * Uses server-side service role key ONLY after verifyOwnerRequest succeeds (or for validated public inquiry POST).
 */
export function createSupabaseRepository(cfg: SupabaseEnvConfig, fetchImpl: typeof fetch = fetch): DbdRepository {
  if (!cfg.configured || !cfg.url || !cfg.serviceRoleKey) {
    throw new Error('Supabase configuration incomplete');
  }
  const baseUrl = `${cfg.url}/rest/v1`;
  const headers = {
    apikey: cfg.serviceRoleKey,
    Authorization: `Bearer ${cfg.serviceRoleKey}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
  };

  async function req<T>(pathWithQuery: string, init: RequestInit = {}): Promise<T> {
    const res = await fetchImpl(`${baseUrl}${pathWithQuery}`, {
      ...init,
      headers: {
        ...headers,
        ...(init.headers || {}),
      },
    });
    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    if (!res.ok) {
      const msg = (parsed && typeof parsed === 'object' && 'message' in parsed ? String((parsed as { message: string }).message) : '') || `Supabase HTTP ${res.status}`;
      throw new Error(msg);
    }
    return parsed as T;
  }

  return {
    async listInquiries() {
      return req<DbInquiry[]>('/inquiries?order=created_at.desc');
    },
    async getInquiryById(id) {
      const rows = await req<DbInquiry[]>(`/inquiries?id=eq.${encodeURIComponent(id)}&limit=1`);
      return rows[0] || null;
    },
    async getInquiryByIdempotencyKey(key) {
      const rows = await req<DbInquiry[]>(`/inquiries?idempotency_key=eq.${encodeURIComponent(key)}&limit=1`);
      return rows[0] || null;
    },
    async createInquiry(input) {
      const rows = await req<DbInquiry[]>('/inquiries', { method: 'POST', body: JSON.stringify(input) });
      return rows[0];
    },
    async updateInquiry(id, patch) {
      const rows = await req<DbInquiry[]>(`/inquiries?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
      });
      return rows[0] || null;
    },

    async listClients() {
      return req<DbClient[]>('/clients?order=created_at.desc');
    },
    async getClientById(id) {
      const rows = await req<DbClient[]>(`/clients?id=eq.${encodeURIComponent(id)}&limit=1`);
      return rows[0] || null;
    },
    async createClient(input) {
      const rows = await req<DbClient[]>('/clients', { method: 'POST', body: JSON.stringify(input) });
      return rows[0];
    },
    async updateClient(id, patch) {
      const rows = await req<DbClient[]>(`/clients?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
      });
      return rows[0] || null;
    },

    async listProjects() {
      return req<DbProject[]>('/projects?order=created_at.desc');
    },
    async getProjectById(id) {
      const rows = await req<DbProject[]>(`/projects?id=eq.${encodeURIComponent(id)}&limit=1`);
      return rows[0] || null;
    },
    async getProjectByInquiryId(inquiryId) {
      const rows = await req<DbProject[]>(`/projects?inquiry_id=eq.${encodeURIComponent(inquiryId)}&limit=1`);
      return rows[0] || null;
    },
    async createProject(input) {
      const rows = await req<DbProject[]>('/projects', { method: 'POST', body: JSON.stringify(input) });
      return rows[0];
    },
    async updateProject(id, patch) {
      const rows = await req<DbProject[]>(`/projects?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
      });
      return rows[0] || null;
    },

    async listInvoices() {
      return req<DbInvoice[]>('/invoices?order=created_at.desc');
    },
    async getInvoiceById(id) {
      const rows = await req<DbInvoice[]>(`/invoices?id=eq.${encodeURIComponent(id)}&limit=1`);
      return rows[0] || null;
    },
    async getInvoiceByLookup(refOrCode) {
      const clean = refOrCode.trim();
      const byNum = await req<DbInvoice[]>(`/invoices?invoice_number=eq.${encodeURIComponent(clean.toUpperCase())}&limit=1`);
      if (byNum[0]) return byNum[0];
      const byPrq = await req<DbInvoice[]>(`/invoices?paystack_request_code=eq.${encodeURIComponent(clean)}&limit=1`);
      return byPrq[0] || null;
    },
    async listInvoiceItems(invoiceId) {
      return req<DbInvoiceItem[]>(`/invoice_items?invoice_id=eq.${encodeURIComponent(invoiceId)}&order=sort_order.asc`);
    },
    async listAllInvoiceItems() {
      return req<DbInvoiceItem[]>('/invoice_items?order=sort_order.asc');
    },
    async createInvoice(invoice, items) {
      const invRows = await req<DbInvoice[]>('/invoices', { method: 'POST', body: JSON.stringify(invoice) });
      const created = invRows[0];
      const payload = items.map((it, idx) => ({ ...it, invoice_id: created.id, sort_order: idx }));
      const itemRows = payload.length > 0
        ? await req<DbInvoiceItem[]>('/invoice_items', { method: 'POST', body: JSON.stringify(payload) })
        : [];
      return { invoice: created, items: itemRows };
    },
    async updateInvoice(id, patch) {
      const rows = await req<DbInvoice[]>(`/invoices?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
      });
      return rows[0] || null;
    },

    async listPayments() {
      return req<DbPayment[]>('/payments?order=created_at.desc');
    },
    async getPaymentById(id) {
      const rows = await req<DbPayment[]>(`/payments?id=eq.${encodeURIComponent(id)}&limit=1`);
      return rows[0] || null;
    },
    async updatePayment(id, patch) {
      const rows = await req<DbPayment[]>(`/payments?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      return rows[0] || null;
    },
    async listReceipts() {
      return req<DbReceipt[]>('/receipts?order=issued_at.desc');
    },
    async getReceiptByInvoiceId(invoiceId) {
      const rows = await req<DbReceipt[]>(`/receipts?invoice_id=eq.${encodeURIComponent(invoiceId)}&limit=1`);
      return rows[0] || null;
    },
    async createPaymentAttempt(input) {
      const rows = await req<DbPaymentAttempt[]>('/payment_attempts', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return rows[0];
    },
    async reservePaymentAttempt(args) {
      const result = await req<{
        ok?: boolean;
        action?: ReservePaymentAttemptResult['action'];
        error?: string;
        attempt?: DbPaymentAttempt;
      }>('/rpc/reserve_payment_attempt', {
        method: 'POST',
        body: JSON.stringify({
          p_invoice_id: args.invoiceId,
          p_provider_reference: args.providerReference,
          p_amount_kobo: args.amountKobo,
          p_mode: args.mode,
          p_customer_email: args.customerEmail,
        }),
      });
      return {
        ok: Boolean(result?.ok),
        action: result?.action || 'conflict',
        error: result?.error,
        attempt: result?.attempt,
      };
    },
    async completePaymentAttemptInit(args) {
      const result = await req<{
        ok?: boolean;
        error?: string;
        attempt?: DbPaymentAttempt;
      }>('/rpc/complete_payment_attempt_init', {
        method: 'POST',
        body: JSON.stringify({
          p_attempt_id: args.attemptId,
          p_provider_reference: args.providerReference,
          p_status: args.status,
          p_access_code: args.accessCode ?? null,
          p_authorization_url: args.authorizationUrl ?? null,
          p_last_error: args.lastError ?? null,
        }),
      });
      return {
        ok: Boolean(result?.ok),
        error: result?.error,
        attempt: result?.attempt,
      };
    },
    async getPaymentAttemptByReference(reference) {
      try {
        const rows = await req<DbPaymentAttempt[]>(
          `/payment_attempts?provider_reference=eq.${encodeURIComponent(reference.trim())}&limit=1`,
        );
        return rows[0] || null;
      } catch {
        return null;
      }
    },
    async listPaymentAttemptsByInvoiceId(invoiceId) {
      try {
        return await req<DbPaymentAttempt[]>(
          `/payment_attempts?invoice_id=eq.${encodeURIComponent(invoiceId)}&order=created_at.desc`,
        );
      } catch {
        return [];
      }
    },
    async updatePaymentAttemptStatus(reference, status) {
      try {
        await req<DbPaymentAttempt[]>(
          `/payment_attempts?provider_reference=eq.${encodeURIComponent(reference.trim())}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ status, updated_at: new Date().toISOString() }),
          },
        );
      } catch {
        // Non-blocking if migration isn't applied yet
      }
    },
    async listPaymentEvents(limit = 100) {
      try {
        return await req<DbPaymentEvent[]>(
          `/payment_events?order=processed_at.desc&limit=${Math.min(200, Math.max(1, limit))}`,
        );
      } catch {
        return [];
      }
    },
    async settlePaystackInvoice(args) {
      const result = await req<{
        ok: boolean;
        deduplicated?: boolean;
        duplicate_charge?: boolean;
        existing_reference?: string;
        conflicting_reference?: string;
        error?: string;
        payment_id?: string;
        receipt_number?: string;
      }>('/rpc/settle_paystack_invoice', {
        method: 'POST',
        body: JSON.stringify({
          p_event_key: args.eventKey,
          p_invoice_id: args.invoiceId,
          p_provider_reference: args.providerReference,
          p_request_code: args.requestCode,
          p_amount_kobo: args.amountKobo,
          p_mode: args.mode,
          p_verification_source: args.verificationSource,
          p_gateway_response: args.gatewayResponse,
          p_verified_at: args.verifiedAt,
          p_receipt_number: args.receiptNumber,
          p_receipt_snapshot: args.receiptSnapshot,
        }),
      });
      return {
        ok: Boolean(result?.ok),
        deduplicated: result?.deduplicated,
        duplicateCharge: result?.duplicate_charge,
        existingReference: result?.existing_reference,
        conflictingReference: result?.conflicting_reference,
        error: result?.error,
        paymentId: result?.payment_id,
        receiptNumber: result?.receipt_number,
      };
    },

    async listActivity(limit = 50) {
      return req<DbActivityEvent[]>(`/activity_events?order=created_at.desc&limit=${Math.min(200, Math.max(1, limit))}`);
    },
    async recordActivity(entry) {
      const rows = await req<DbActivityEvent[]>('/activity_events', { method: 'POST', body: JSON.stringify(entry) });
      return rows[0];
    },

    async claimRequestNotification(args) {
      try {
        if (args.allowAmbiguousRetry) {
          const existing = await req<DbRequestNotification[]>(
            `/request_notifications?inquiry_id=eq.${encodeURIComponent(args.inquiryId)}&limit=1`,
          );
          const row = existing[0];
          if (row && ((row.status === 'failed' && row.ambiguous_delivery) || row.status === 'sending')) {
            await req<DbRequestNotification[]>(
              `/request_notifications?inquiry_id=eq.${encodeURIComponent(args.inquiryId)}`,
              {
                method: 'PATCH',
                body: JSON.stringify({
                  status: 'failed',
                  ambiguous_delivery: false,
                  updated_at: new Date().toISOString(),
                }),
              },
            );
          }
        }

        const result = await req<{
          claimed?: boolean;
          status?: RequestNotificationStatus;
          ambiguous_delivery?: boolean;
          attempts?: number;
        }>('/rpc/claim_request_notification', {
          method: 'POST',
          body: JSON.stringify({
            p_inquiry_id: args.inquiryId,
            p_inquiry_reference: args.inquiryReference,
            p_recipient_email: args.recipientEmail,
          }),
        });
        return {
          available: true,
          claimed: Boolean(result?.claimed),
          status: result?.status || 'failed',
          ambiguousDelivery: Boolean(result?.ambiguous_delivery),
          attempts: Number(result?.attempts || 0),
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        if (
          msg.includes('request_notifications') ||
          msg.includes('claim_request_notification') ||
          msg.includes('does not exist') ||
          msg.includes('could not find the function') ||
          msg.includes('pgrst202') ||
          msg.includes('pgrst205') ||
          msg.includes('404')
        ) {
          return {
            available: false,
            claimed: false,
            status: 'unconfigured',
            ambiguousDelivery: false,
            attempts: 0,
          };
        }
        throw err;
      }
    },
    async markRequestNotificationSent(inquiryId, messageId) {
      await req<DbRequestNotification[]>(
        `/request_notifications?inquiry_id=eq.${encodeURIComponent(inquiryId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: 'sent',
            ambiguous_delivery: false,
            provider_message_id: messageId,
            last_error: null,
            sent_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }),
        },
      );
    },
    async markRequestNotificationFailed(inquiryId, args) {
      await req<DbRequestNotification[]>(
        `/request_notifications?inquiry_id=eq.${encodeURIComponent(inquiryId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: 'failed',
            ambiguous_delivery: args.ambiguousDelivery,
            last_error: args.error.slice(0, 240),
            updated_at: new Date().toISOString(),
          }),
        },
      );
    },
    async getRequestNotificationByInquiryId(inquiryId) {
      try {
        const rows = await req<DbRequestNotification[]>(
          `/request_notifications?inquiry_id=eq.${encodeURIComponent(inquiryId)}&limit=1`,
        );
        return rows[0] || null;
      } catch {
        return null;
      }
    },
    async listRequestNotifications() {
      try {
        return await req<DbRequestNotification[]>('/request_notifications?order=updated_at.desc');
      } catch {
        return [];
      }
    },

    async claimBillingEmail(args) {
      try {
        if (args.allowAmbiguousRetry) {
          const existing = await req<DbBillingEmailOutbox[]>(
            `/billing_email_outbox?invoice_id=eq.${encodeURIComponent(args.invoiceId)}&email_type=eq.${encodeURIComponent(args.emailType)}&limit=1`,
          );
          const row = existing[0];
          if (row && ((row.status === 'failed' && row.ambiguous_delivery) || row.status === 'sending')) {
            await req<DbBillingEmailOutbox[]>(
              `/billing_email_outbox?invoice_id=eq.${encodeURIComponent(args.invoiceId)}&email_type=eq.${encodeURIComponent(args.emailType)}`,
              {
                method: 'PATCH',
                body: JSON.stringify({
                  status: 'failed',
                  ambiguous_delivery: false,
                  updated_at: new Date().toISOString(),
                }),
              },
            );
          }
        }

        const result = await req<{
          claimed?: boolean;
          status?: BillingEmailStatus;
          ambiguous_delivery?: boolean;
          attempts?: number;
        }>('/rpc/claim_billing_email', {
          method: 'POST',
          body: JSON.stringify({
            p_invoice_id: args.invoiceId,
            p_email_type: args.emailType,
            p_recipient_email: args.recipientEmail,
          }),
        });
        return {
          available: true,
          claimed: Boolean(result?.claimed),
          status: result?.status || 'failed',
          ambiguousDelivery: Boolean(result?.ambiguous_delivery),
          attempts: Number(result?.attempts || 0),
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        if (
          msg.includes('billing_email_outbox') ||
          msg.includes('claim_billing_email') ||
          msg.includes('does not exist') ||
          msg.includes('could not find the function') ||
          msg.includes('pgrst202') ||
          msg.includes('pgrst205') ||
          msg.includes('404')
        ) {
          return {
            available: false,
            claimed: false,
            status: 'unconfigured',
            ambiguousDelivery: false,
            attempts: 0,
          };
        }
        throw err;
      }
    },
    async markBillingEmailSent(invoiceId, emailType, messageId) {
      await req<DbBillingEmailOutbox[]>(
        `/billing_email_outbox?invoice_id=eq.${encodeURIComponent(invoiceId)}&email_type=eq.${encodeURIComponent(emailType)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: 'sent',
            ambiguous_delivery: false,
            provider_message_id: messageId,
            last_error: null,
            sent_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }),
        },
      );
    },
    async markBillingEmailFailed(invoiceId, emailType, args) {
      await req<DbBillingEmailOutbox[]>(
        `/billing_email_outbox?invoice_id=eq.${encodeURIComponent(invoiceId)}&email_type=eq.${encodeURIComponent(emailType)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: 'failed',
            ambiguous_delivery: args.ambiguousDelivery,
            last_error: args.error.slice(0, 240),
            updated_at: new Date().toISOString(),
          }),
        },
      );
    },
    async listBillingEmailOutbox() {
      try {
        return await req<DbBillingEmailOutbox[]>('/billing_email_outbox?order=updated_at.desc');
      } catch {
        return [];
      }
    },
    async getBillingEmailOutboxEntry(invoiceId, emailType) {
      try {
        const rows = await req<DbBillingEmailOutbox[]>(
          `/billing_email_outbox?invoice_id=eq.${encodeURIComponent(invoiceId)}&email_type=eq.${encodeURIComponent(emailType)}&limit=1`,
        );
        return rows[0] || null;
      } catch {
        return null;
      }
    },
  };
}

/**
 * Automated unit-test repository ONLY.
 * Never used by production/dev HTTP servers so missing credentials always fail closed.
 */
export function createInMemoryTestRepository(): DbdRepository {
  const inquiries: DbInquiry[] = [];
  const clients: DbClient[] = [];
  const projects: DbProject[] = [];
  const invoices: DbInvoice[] = [];
  const invoiceItems: DbInvoiceItem[] = [];
  const payments: DbPayment[] = [];
  const receipts: DbReceipt[] = [];
  const paymentEvents: DbPaymentEvent[] = [];
  const activityEvents: DbActivityEvent[] = [];
  const requestNotifications: DbRequestNotification[] = [];
  const paymentAttempts: DbPaymentAttempt[] = [];
  const billingEmailOutbox: DbBillingEmailOutbox[] = [];

  return {
    async listInquiries() {
      return [...inquiries].sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async getInquiryById(id) {
      return inquiries.find((i) => i.id === id) || null;
    },
    async getInquiryByIdempotencyKey(key) {
      return inquiries.find((i) => i.idempotency_key === key) || null;
    },
    async createInquiry(input) {
      if (input.idempotency_key) {
        const dup = inquiries.find((i) => i.idempotency_key === input.idempotency_key);
        if (dup) return dup;
      }
      const now = new Date().toISOString();
      const row: DbInquiry = { ...input, id: crypto.randomUUID(), created_at: now, updated_at: now };
      inquiries.push(row);
      return row;
    },
    async updateInquiry(id, patch) {
      const row = inquiries.find((i) => i.id === id);
      if (!row) return null;
      Object.assign(row, patch, { updated_at: new Date().toISOString() });
      return row;
    },

    async listClients() {
      return [...clients].sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async getClientById(id) {
      return clients.find((c) => c.id === id) || null;
    },
    async createClient(input) {
      const now = new Date().toISOString();
      const row: DbClient = { ...input, id: crypto.randomUUID(), created_at: now, updated_at: now };
      clients.push(row);
      return row;
    },
    async updateClient(id, patch) {
      const row = clients.find((c) => c.id === id);
      if (!row) return null;
      Object.assign(row, patch, { updated_at: new Date().toISOString() });
      return row;
    },

    async listProjects() {
      return [...projects].sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async getProjectById(id) {
      return projects.find((p) => p.id === id) || null;
    },
    async getProjectByInquiryId(inquiryId) {
      return projects.find((p) => p.inquiry_id === inquiryId) || null;
    },
    async createProject(input) {
      if (input.inquiry_id) {
        const existing = projects.find((p) => p.inquiry_id === input.inquiry_id);
        if (existing) return existing;
      }
      const now = new Date().toISOString();
      const row: DbProject = { ...input, id: crypto.randomUUID(), created_at: now, updated_at: now };
      projects.push(row);
      return row;
    },
    async updateProject(id, patch) {
      const row = projects.find((p) => p.id === id);
      if (!row) return null;
      Object.assign(row, patch, { updated_at: new Date().toISOString() });
      return row;
    },

    async listInvoices() {
      return [...invoices].sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async getInvoiceById(id) {
      return invoices.find((inv) => inv.id === id) || null;
    },
    async getInvoiceByLookup(refOrCode) {
      const clean = refOrCode.trim();
      return (
        invoices.find((inv) => inv.invoice_number === clean.toUpperCase()) ||
        invoices.find((inv) => inv.paystack_request_code === clean) ||
        null
      );
    },
    async listInvoiceItems(invoiceId) {
      return invoiceItems.filter((it) => it.invoice_id === invoiceId).sort((a, b) => a.sort_order - b.sort_order);
    },
    async listAllInvoiceItems() {
      return [...invoiceItems];
    },
    async createInvoice(invoice, items) {
      const now = new Date().toISOString();
      const created: DbInvoice = { ...invoice, id: crypto.randomUUID(), created_at: now, updated_at: now };
      invoices.push(created);
      const createdItems = items.map((it, idx) => {
        const item: DbInvoiceItem = { ...it, id: crypto.randomUUID(), invoice_id: created.id, sort_order: idx };
        invoiceItems.push(item);
        return item;
      });
      return { invoice: created, items: createdItems };
    },
    async updateInvoice(id, patch) {
      const row = invoices.find((inv) => inv.id === id);
      if (!row) return null;
      Object.assign(row, patch, { updated_at: new Date().toISOString() });
      return row;
    },

    async listPayments() {
      return [...payments].sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async getPaymentById(id) {
      return payments.find((p) => p.id === id) || null;
    },
    async updatePayment(id, patch) {
      const row = payments.find((p) => p.id === id);
      if (!row) return null;
      Object.assign(row, patch);
      return row;
    },
    async listReceipts() {
      return [...receipts].sort((a, b) => b.issued_at.localeCompare(a.issued_at));
    },
    async getReceiptByInvoiceId(invoiceId) {
      return receipts.find((r) => r.invoice_id === invoiceId) || null;
    },
    async createPaymentAttempt(input) {
      const blockingStatuses = new Set<DbPaymentAttemptStatus>([
        'initializing',
        'initialized',
        'ambiguous',
        'abandoned',
        'succeeded',
      ]);
      if (
        blockingStatuses.has(input.status) &&
        paymentAttempts.some((a) => a.invoice_id === input.invoice_id && blockingStatuses.has(a.status))
      ) {
        throw new Error('duplicate key value violates unique constraint uq_payment_attempts_one_active_per_invoice');
      }
      const now = new Date().toISOString();
      const row: DbPaymentAttempt = { ...input, id: crypto.randomUUID(), created_at: now, updated_at: now };
      paymentAttempts.push(row);
      return row;
    },
    async reservePaymentAttempt(args) {
      if (args.mode !== 'test' && args.mode !== 'live') {
        return { ok: false, action: 'invalid', error: 'invalid_mode' };
      }
      if (!Number.isFinite(args.amountKobo) || args.amountKobo <= 0) {
        return { ok: false, action: 'invalid', error: 'invalid_amount' };
      }
      const inv = invoices.find((i) => i.id === args.invoiceId);
      if (!inv) {
        return { ok: false, action: 'not_found', error: 'invoice_not_found' };
      }
      if (!inv.owner_approved || ['draft', 'void', 'refunded', 'mismatch'].includes(inv.status)) {
        return { ok: false, action: 'not_payable', error: 'invoice_not_payable' };
      }
      if (inv.status === 'paid' || inv.balance_kobo <= 0) {
        return { ok: false, action: 'already_paid', error: 'invoice_already_paid' };
      }
      if (inv.mode !== args.mode) {
        return { ok: false, action: 'conflict', error: 'mode_mismatch' };
      }
      if (inv.currency !== 'NGN' || inv.amount_due_kobo !== args.amountKobo) {
        return { ok: false, action: 'conflict', error: 'amount_or_currency_mismatch' };
      }
      if (payments.some((p) => p.invoice_id === inv.id && p.status === 'succeeded')) {
        return { ok: false, action: 'already_paid', error: 'invoice_already_paid' };
      }

      const blockingStatuses = new Set<DbPaymentAttemptStatus>([
        'initializing',
        'initialized',
        'ambiguous',
        'abandoned',
        'succeeded',
      ]);
      const existing = paymentAttempts.find((a) => a.invoice_id === inv.id && blockingStatuses.has(a.status));
      if (existing) {
        if (existing.status === 'succeeded') {
          return { ok: false, action: 'already_paid', error: 'invoice_already_paid', attempt: { ...existing } };
        }
        if (existing.status === 'initialized' && existing.authorization_url && existing.authorization_url.trim()) {
          return { ok: true, action: 'reuse_initialized', attempt: { ...existing } };
        }
        return {
          ok: false,
          action: 'pending',
          error:
            existing.status === 'ambiguous'
              ? 'attempt_ambiguous_pending_reconciliation'
              : existing.status === 'abandoned'
                ? 'attempt_abandoned_pending_reconciliation'
                : 'attempt_in_progress',
          attempt: { ...existing },
        };
      }

      const now = new Date().toISOString();
      const created: DbPaymentAttempt = {
        id: crypto.randomUUID(),
        invoice_id: inv.id,
        provider: 'paystack',
        provider_reference: args.providerReference,
        access_code: null,
        authorization_url: null,
        amount_kobo: args.amountKobo,
        currency: 'NGN',
        mode: args.mode,
        customer_email: args.customerEmail,
        status: 'initializing',
        last_error: null,
        created_at: now,
        updated_at: now,
      };
      paymentAttempts.push(created);
      return { ok: true, action: 'reserved', attempt: { ...created } };
    },
    async completePaymentAttemptInit(args) {
      const row = paymentAttempts.find(
        (a) =>
          a.id === args.attemptId &&
          a.provider_reference === args.providerReference &&
          a.status === 'initializing',
      );
      if (!row) {
        return { ok: false, error: 'attempt_not_initializing' };
      }
      row.status = args.status;
      if (args.status === 'initialized') {
        row.access_code = args.accessCode ?? null;
        row.authorization_url = args.authorizationUrl ?? null;
        row.last_error = null;
      } else {
        row.last_error = (args.lastError || '').slice(0, 240);
      }
      row.updated_at = new Date().toISOString();
      return { ok: true, attempt: { ...row } };
    },
    async getPaymentAttemptByReference(reference) {
      return paymentAttempts.find((a) => a.provider_reference === reference.trim()) || null;
    },
    async listPaymentAttemptsByInvoiceId(invoiceId) {
      return paymentAttempts
        .filter((a) => a.invoice_id === invoiceId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async updatePaymentAttemptStatus(reference, status) {
      const row = paymentAttempts.find((a) => a.provider_reference === reference.trim());
      if (row) {
        row.status = status;
        row.updated_at = new Date().toISOString();
      }
    },
    async listPaymentEvents(limit = 100) {
      return [...paymentEvents].sort((a, b) => b.processed_at.localeCompare(a.processed_at)).slice(0, limit);
    },
    async settlePaystackInvoice(args) {
      if (args.mode !== 'test' && args.mode !== 'live') return { ok: false, error: 'invalid_mode' };
      const inv = invoices.find((i) => i.id === args.invoiceId);
      if (!inv) return { ok: false, error: 'invoice_not_found' };
      if (!inv.owner_approved) return { ok: false, error: 'invoice_not_approved' };
      if (inv.mode !== args.mode) return { ok: false, error: 'mode_mismatch' };
      if (['draft', 'void', 'refunded', 'mismatch'].includes(inv.status)) {
        return { ok: false, error: 'invoice_not_payable' };
      }

      // Cross-invoice / mode check on stored attempt
      const refAttempt = paymentAttempts.find((a) => a.provider_reference === args.providerReference);
      if (refAttempt && (refAttempt.invoice_id !== inv.id || refAttempt.mode !== args.mode)) {
        const key = `${args.eventKey}:cross_attempt`;
        if (!paymentEvents.some((e) => e.event_key === key)) {
          paymentEvents.push({
            id: crypto.randomUUID(),
            event_key: key,
            provider: 'paystack',
            event_type: args.verificationSource,
            invoice_id: inv.id,
            mode: args.mode,
            status: 'conflict',
            processed_at: new Date().toISOString(),
          });
        }
        activityEvents.push({
          id: crypto.randomUUID(),
          actor_email: 'paystack-reconciliation',
          action: 'payment.cross_invoice_reference_rejected',
          entity_type: 'invoice',
          entity_id: inv.invoice_number,
          summary: `Rejected reference ${args.providerReference} bound to another invoice or mode.`,
          created_at: new Date().toISOString(),
        });
        return { ok: false, error: 'reference_belongs_to_another_invoice' };
      }

      // Cross-invoice check OR true same-reference replay on payments
      const refPayment = payments.find((p) => p.provider_reference === args.providerReference);
      if (refPayment) {
        if (refPayment.invoice_id !== inv.id) {
          const key = `${args.eventKey}:cross_payment`;
          if (!paymentEvents.some((e) => e.event_key === key)) {
            paymentEvents.push({
              id: crypto.randomUUID(),
              event_key: key,
              provider: 'paystack',
              event_type: args.verificationSource,
              invoice_id: inv.id,
              mode: args.mode,
              status: 'conflict',
              processed_at: new Date().toISOString(),
            });
          }
          activityEvents.push({
            id: crypto.randomUUID(),
            actor_email: 'paystack-reconciliation',
            action: 'payment.cross_invoice_reference_rejected',
            entity_type: 'invoice',
            entity_id: inv.invoice_number,
            summary: `Rejected duplicate reference ${args.providerReference} already settled on another invoice.`,
            created_at: new Date().toISOString(),
          });
          return { ok: false, error: 'reference_belongs_to_another_invoice' };
        }

        const r = receipts.find((rec) => rec.payment_id === refPayment.id);
        if (refAttempt && refAttempt.invoice_id === inv.id) {
          refAttempt.status = 'succeeded';
          refAttempt.updated_at = new Date().toISOString();
        }
        if (!paymentEvents.some((e) => e.event_key === args.eventKey)) {
          paymentEvents.push({
            id: crypto.randomUUID(),
            event_key: args.eventKey,
            provider: 'paystack',
            event_type: args.verificationSource,
            invoice_id: inv.id,
            mode: args.mode,
            status: 'processed',
            processed_at: new Date().toISOString(),
          });
        }
        return { ok: true, deduplicated: true, paymentId: refPayment.id, receiptNumber: r?.receipt_number };
      }

      // Detect distinct successful payment on an already-paid invoice -> flag for reconciliation!
      const otherSuccess = payments.find(
        (p) => p.invoice_id === inv.id && p.status === 'succeeded' && p.provider_reference !== args.providerReference,
      );
      if (otherSuccess || inv.status === 'paid') {
        const recKey = `${args.eventKey}:reconcile:${args.providerReference}`;
        if (!paymentEvents.some((e) => e.event_key === recKey)) {
          paymentEvents.push({
            id: crypto.randomUUID(),
            event_key: recKey,
            provider: 'paystack',
            event_type: args.verificationSource,
            invoice_id: inv.id,
            mode: args.mode,
            status: 'reconciliation_required',
            processed_at: new Date().toISOString(),
          });
        }
        activityEvents.push({
          id: crypto.randomUUID(),
          actor_email: 'paystack-reconciliation',
          action: 'payment.duplicate_charge_reconciliation',
          entity_type: 'invoice',
          entity_id: inv.invoice_number,
          summary: `Distinct successful payment ${args.providerReference} detected on already-settled invoice ${inv.invoice_number}; flagged for owner reconciliation.`,
          created_at: new Date().toISOString(),
        });
        return {
          ok: false,
          duplicateCharge: true,
          existingReference: otherSuccess?.provider_reference,
          conflictingReference: args.providerReference,
          error: 'duplicate_payment_requires_reconciliation',
        };
      }

      if (args.amountKobo !== inv.amount_due_kobo) {
        inv.status = 'mismatch';
        inv.updated_at = new Date().toISOString();
        return { ok: false, error: 'amount_mismatch' };
      }

      if (!paymentEvents.some((e) => e.event_key === args.eventKey)) {
        paymentEvents.push({
          id: crypto.randomUUID(),
          event_key: args.eventKey,
          provider: 'paystack',
          event_type: args.verificationSource,
          invoice_id: inv.id,
          mode: args.mode,
          status: 'processed',
          processed_at: new Date().toISOString(),
        });
      }

      const payment: DbPayment = {
        id: crypto.randomUUID(),
        invoice_id: inv.id,
        provider: 'paystack',
        provider_reference: args.providerReference,
        request_code: args.requestCode,
        status: 'succeeded',
        amount_kobo: args.amountKobo,
        refunded_kobo: 0,
        currency: 'NGN',
        mode: args.mode,
        verification_source: args.verificationSource,
        gateway_response: args.gatewayResponse,
        verified_at: args.verifiedAt,
        created_at: new Date().toISOString(),
      };
      payments.push(payment);

      receipts.push({
        id: crypto.randomUUID(),
        receipt_number: args.receiptNumber,
        invoice_id: inv.id,
        payment_id: payment.id,
        mode: args.mode,
        issued_at: args.verifiedAt,
        snapshot: args.receiptSnapshot,
      });

      inv.status = 'paid';
      inv.amount_paid_kobo = inv.amount_due_kobo;
      inv.balance_kobo = 0;
      inv.frozen_at = inv.frozen_at || new Date().toISOString();
      inv.updated_at = new Date().toISOString();

      if (refAttempt && refAttempt.invoice_id === inv.id) {
        refAttempt.status = 'succeeded';
        refAttempt.updated_at = new Date().toISOString();
      }

      return { ok: true, deduplicated: false, paymentId: payment.id, receiptNumber: args.receiptNumber };
    },

    async listActivity(limit = 50) {
      return [...activityEvents].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
    },
    async recordActivity(entry) {
      const row: DbActivityEvent = { ...entry, id: crypto.randomUUID(), created_at: new Date().toISOString() };
      activityEvents.push(row);
      return row;
    },

    async claimRequestNotification(args) {
      const now = new Date().toISOString();
      const existing = requestNotifications.find((n) => n.inquiry_id === args.inquiryId);
      if (!existing) {
        const created: DbRequestNotification = {
          id: crypto.randomUUID(),
          inquiry_id: args.inquiryId,
          inquiry_reference: args.inquiryReference,
          status: 'sending',
          ambiguous_delivery: false,
          attempts: 1,
          recipient_email: args.recipientEmail,
          provider_message_id: null,
          last_error: null,
          claimed_at: now,
          sent_at: null,
          created_at: now,
          updated_at: now,
        };
        requestNotifications.push(created);
        return {
          available: true,
          claimed: true,
          status: 'sending',
          ambiguousDelivery: false,
          attempts: 1,
        };
      }
      if (args.allowAmbiguousRetry && ((existing.status === 'failed' && existing.ambiguous_delivery) || existing.status === 'sending')) {
        existing.status = 'failed';
        existing.ambiguous_delivery = false;
        existing.updated_at = now;
      }
      if (existing.status === 'failed' && !existing.ambiguous_delivery) {
        existing.status = 'sending';
        existing.attempts += 1;
        existing.recipient_email = args.recipientEmail;
        existing.claimed_at = now;
        existing.updated_at = now;
        return {
          available: true,
          claimed: true,
          status: 'sending',
          ambiguousDelivery: false,
          attempts: existing.attempts,
        };
      }
      return {
        available: true,
        claimed: false,
        status: existing.status,
        ambiguousDelivery: existing.ambiguous_delivery,
        attempts: existing.attempts,
      };
    },
    async markRequestNotificationSent(inquiryId, messageId) {
      const row = requestNotifications.find((n) => n.inquiry_id === inquiryId);
      if (!row) return;
      const now = new Date().toISOString();
      row.status = 'sent';
      row.ambiguous_delivery = false;
      row.provider_message_id = messageId;
      row.last_error = null;
      row.sent_at = now;
      row.updated_at = now;
    },
    async markRequestNotificationFailed(inquiryId, args) {
      const row = requestNotifications.find((n) => n.inquiry_id === inquiryId);
      if (!row) return;
      row.status = 'failed';
      row.ambiguous_delivery = args.ambiguousDelivery;
      row.last_error = args.error.slice(0, 240);
      row.updated_at = new Date().toISOString();
    },
    async getRequestNotificationByInquiryId(inquiryId) {
      return requestNotifications.find((n) => n.inquiry_id === inquiryId) || null;
    },
    async listRequestNotifications() {
      return [...requestNotifications].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    },

    async claimBillingEmail(args) {
      const now = new Date().toISOString();
      const existing = billingEmailOutbox.find(
        (b) => b.invoice_id === args.invoiceId && b.email_type === args.emailType,
      );
      if (!existing) {
        const created: DbBillingEmailOutbox = {
          id: crypto.randomUUID(),
          invoice_id: args.invoiceId,
          email_type: args.emailType,
          recipient_email: args.recipientEmail,
          status: 'sending',
          ambiguous_delivery: false,
          attempts: 1,
          provider_message_id: null,
          last_error: null,
          claimed_at: now,
          sent_at: null,
          created_at: now,
          updated_at: now,
        };
        billingEmailOutbox.push(created);
        return {
          available: true,
          claimed: true,
          status: 'sending',
          ambiguousDelivery: false,
          attempts: 1,
        };
      }
      if (
        args.allowAmbiguousRetry &&
        ((existing.status === 'failed' && existing.ambiguous_delivery) || existing.status === 'sending')
      ) {
        existing.status = 'failed';
        existing.ambiguous_delivery = false;
        existing.updated_at = now;
      }
      if (existing.status === 'failed' && !existing.ambiguous_delivery) {
        existing.status = 'sending';
        existing.attempts += 1;
        existing.recipient_email = args.recipientEmail;
        existing.claimed_at = now;
        existing.updated_at = now;
        return {
          available: true,
          claimed: true,
          status: 'sending',
          ambiguousDelivery: false,
          attempts: existing.attempts,
        };
      }
      return {
        available: true,
        claimed: false,
        status: existing.status,
        ambiguousDelivery: existing.ambiguous_delivery,
        attempts: existing.attempts,
      };
    },
    async markBillingEmailSent(invoiceId, emailType, messageId) {
      const row = billingEmailOutbox.find((b) => b.invoice_id === invoiceId && b.email_type === emailType);
      if (!row) return;
      const now = new Date().toISOString();
      row.status = 'sent';
      row.ambiguous_delivery = false;
      row.provider_message_id = messageId;
      row.last_error = null;
      row.sent_at = now;
      row.updated_at = now;
    },
    async markBillingEmailFailed(invoiceId, emailType, args) {
      const row = billingEmailOutbox.find((b) => b.invoice_id === invoiceId && b.email_type === emailType);
      if (!row) return;
      row.status = 'failed';
      row.ambiguous_delivery = args.ambiguousDelivery;
      row.last_error = args.error.slice(0, 240);
      row.updated_at = new Date().toISOString();
    },
    async listBillingEmailOutbox() {
      return [...billingEmailOutbox].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    },
    async getBillingEmailOutboxEntry(invoiceId, emailType) {
      return billingEmailOutbox.find((b) => b.invoice_id === invoiceId && b.email_type === emailType) || null;
    },
  };
}
