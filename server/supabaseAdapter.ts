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
  settlePaystackInvoice(args: {
    eventKey: string;
    invoiceId: string;
    providerReference: string;
    requestCode: string | null;
    amountKobo: number;
    mode: 'test';
    verificationSource: string;
    gatewayResponse: string;
    verifiedAt: string;
    receiptNumber: string;
    receiptSnapshot: Record<string, unknown>;
  }): Promise<{ ok: boolean; deduplicated?: boolean; error?: string; paymentId?: string; receiptNumber?: string }>;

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
    async settlePaystackInvoice(args) {
      const result = await req<{
        ok: boolean;
        deduplicated?: boolean;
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
          if (row && row.status === 'failed' && row.ambiguous_delivery) {
            await req<DbRequestNotification[]>(
              `/request_notifications?inquiry_id=eq.${encodeURIComponent(args.inquiryId)}`,
              {
                method: 'PATCH',
                body: JSON.stringify({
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
    async settlePaystackInvoice(args) {
      if (args.mode !== 'test') return { ok: false, error: 'live_mode_blocked' };
      const inv = invoices.find((i) => i.id === args.invoiceId);
      if (!inv) return { ok: false, error: 'invoice_not_found' };
      if (inv.status === 'void') return { ok: false, error: 'invoice_void' };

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

      if (args.amountKobo !== inv.amount_due_kobo) {
        inv.status = 'mismatch';
        inv.updated_at = new Date().toISOString();
        return { ok: false, error: 'amount_mismatch' };
      }

      const existing = payments.find(
        (p) => p.provider_reference === args.providerReference || (p.invoice_id === inv.id && p.status === 'succeeded'),
      );
      if (existing) {
        const r = receipts.find((rec) => rec.payment_id === existing.id);
        return { ok: true, deduplicated: true, paymentId: existing.id, receiptNumber: r?.receipt_number };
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
      if (args.allowAmbiguousRetry && existing.status === 'failed' && existing.ambiguous_delivery) {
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
  };
}
