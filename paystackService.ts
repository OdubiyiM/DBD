import crypto from 'node:crypto';
import { createSupabaseRepository, getSupabaseEnvConfig, type DbdRepository } from './supabaseAdapter.js';

export type InvoiceStatus =
  | 'pending'
  | 'paid'
  | 'failed'
  | 'abandoned'
  | 'overdue'
  | 'void';

export interface InvoiceLineItem {
  readonly name: string;
  readonly description?: string;
  readonly quantity: number;
  readonly unitAmountKobo: number;
  readonly lineTotalKobo: number;
}

export interface InvoiceRecord {
  invoiceNumber: string;
  requestCode: string | null;
  quoteRef: string;
  paymentStage: string;
  customerName: string;
  customerEmailLabel: string;
  currency: 'NGN';
  issuedAt: string;
  dueDate: string;
  lineItems: readonly InvoiceLineItem[];
  amountDueKobo: number;
  amountPaidKobo: number;
  balanceKobo: number;
  status: InvoiceStatus;
  ownerApproved: boolean;
  isSandboxDemo: boolean;
  hostedInvoiceUrl: string | null;
  receiptReady: boolean;
  receiptNumber: string | null;
  transactionRef: string | null;
  verifiedAt: string | null;
  gatewayResponse?: string;
  verificationSource?: string;
  linkedQuoteTotalKobo?: number;
  note?: string;
}

export interface ServiceResponse<T = Record<string, unknown>> {
  status: number;
  headers?: Record<string, string>;
  body: T;
}

const BUSINESS_INFO = Object.freeze({
  name: 'Dara Digital Build (DBD)',
  location: 'Nigeria · Remote services',
  email: 'odubiyidarasimi.work@gmail.com',
  whatsapp: '08063988299',
});

/**
 * Immutable Test-Mode Sandbox Demo Invoices.
 *
 * IMPORTANT PRODUCTION PREREQUISITES:
 * - No database or owner authentication is configured in this repository yet.
 * - Therefore NO public/unauthenticated create-invoice endpoint is exposed; owner invoice creation
 *   happens in Paystack Dashboard (Test Mode) until auth + durable DB storage exist.
 * - Deposit vs. balance invoices are issued as separate owner-approved invoices; no default
 *   deposit split or refund policy is assumed in code.
 */
const SANDBOX_DEMO_INVOICES: Readonly<Record<string, InvoiceRecord>> = Object.freeze({
  'DBD-INV-TEST-001': {
    invoiceNumber: 'DBD-INV-TEST-001',
    requestCode: null,
    quoteRef: 'DBD-Q-TEST-101',
    paymentStage: 'Separate Deposit Invoice (Milestone 1 — Owner-Approved Sample)',
    customerName: 'Demo Business Ventures Ltd (Test)',
    customerEmailLabel: 'demo-client@example.com',
    currency: 'NGN',
    issuedAt: '2026-12-01',
    dueDate: '2026-12-18',
    lineItems: Object.freeze([
      Object.freeze({
        name: 'Business Website Discovery, Architecture & Core Build (Invoice 1 of 2)',
        description: 'Agreed Milestone 1 scope on Quote DBD-Q-TEST-101 (no assumed deposit rule).',
        quantity: 1,
        unitAmountKobo: 7_500_000,
        lineTotalKobo: 7_500_000,
      }),
    ]),
    amountDueKobo: 7_500_000, // ₦75,000.00
    amountPaidKobo: 0,
    balanceKobo: 7_500_000,
    status: 'pending',
    ownerApproved: true,
    isSandboxDemo: true,
    hostedInvoiceUrl: null,
    receiptReady: false,
    receiptNumber: null,
    transactionRef: null,
    verifiedAt: null,
    linkedQuoteTotalKobo: 15_000_000,
    note: 'Sample unpaid deposit invoice. To run a live hosted Paystack Test payment, create a Payment Request in Paystack Dashboard (Test Mode) and look up its PRQ_... code here.',
  },
  'DBD-INV-TEST-002': {
    invoiceNumber: 'DBD-INV-TEST-002',
    requestCode: null,
    quoteRef: 'DBD-Q-TEST-101',
    paymentStage: 'Separate Balance Invoice (Milestone 2 — Pre-Launch Sample)',
    customerName: 'Demo Business Ventures Ltd (Test)',
    customerEmailLabel: 'demo-client@example.com',
    currency: 'NGN',
    issuedAt: '2026-12-03',
    dueDate: '2026-12-28',
    lineItems: Object.freeze([
      Object.freeze({
        name: 'Business Website Final Polish, QA & Launch Handover (Invoice 2 of 2)',
        description: 'Final deliverables, responsiveness check & handover on Quote DBD-Q-TEST-101.',
        quantity: 1,
        unitAmountKobo: 6_500_000,
        lineTotalKobo: 6_500_000,
      }),
      Object.freeze({
        name: 'Google Business Profile Verification Setup',
        description: 'Category, pin accuracy & business metadata alignment.',
        quantity: 1,
        unitAmountKobo: 1_000_000,
        lineTotalKobo: 1_000_000,
      }),
    ]),
    amountDueKobo: 7_500_000, // ₦75,000.00
    amountPaidKobo: 0,
    balanceKobo: 7_500_000,
    status: 'pending',
    ownerApproved: true,
    isSandboxDemo: true,
    hostedInvoiceUrl: null,
    receiptReady: false,
    receiptNumber: null,
    transactionRef: null,
    verifiedAt: null,
    linkedQuoteTotalKobo: 15_000_000,
    note: 'Separate balance invoice issued independently from Milestone 1 invoice.',
  },
  'DBD-INV-TEST-003': {
    invoiceNumber: 'DBD-INV-TEST-003',
    requestCode: 'PRQ_DEMO_TEST_003',
    quoteRef: 'DBD-Q-TEST-102',
    paymentStage: 'Single Full-Scope Invoice (Pre-Verified Receipt Demo)',
    customerName: 'Sample Lagos Studio (Test)',
    customerEmailLabel: 'sample-studio@example.com',
    currency: 'NGN',
    issuedAt: '2026-12-01',
    dueDate: '2026-12-10',
    lineItems: Object.freeze([
      Object.freeze({
        name: 'Mobile-First Service & Showcase Website Revamp',
        description: 'Responsive redesign & core page restructure.',
        quantity: 1,
        unitAmountKobo: 5_000_000,
        lineTotalKobo: 5_000_000,
      }),
      Object.freeze({
        name: 'Performance & SEO Metadata Optimization',
        description: 'Image optimization, titles, and WhatsApp lead routing.',
        quantity: 1,
        unitAmountKobo: 1_000_000,
        lineTotalKobo: 1_000_000,
      }),
    ]),
    amountDueKobo: 6_000_000, // ₦60,000.00
    amountPaidKobo: 6_000_000,
    balanceKobo: 0,
    status: 'paid',
    ownerApproved: true,
    isSandboxDemo: true,
    hostedInvoiceUrl: null,
    receiptReady: true,
    receiptNumber: 'DBD-RCT-TEST-003',
    transactionRef: 'PSK-TEST-DEMO-003',
    verifiedAt: '2026-12-03T14:30:00.000Z',
    gatewayResponse: 'Successful (Sandbox Demo Record)',
    verificationSource: 'sandbox_demo_record',
    linkedQuoteTotalKobo: 6_000_000,
    note: 'Illustrative already-verified test receipt sample. Not a real payment.',
  },
});

// Non-durable in-memory test registries for active preview verification only
const liveTestInvoicesByKey = new Map<string, InvoiceRecord>(); // keyed by upper invoiceNumber and PRQ code
const settledReceiptByInvoice = new Map<string, { receiptNumber: string; transactionRef: string; verifiedAt: string }>();
const processedWebhookEvents = new Set<string>();
const rateStore = new Map<string, number[]>();

const RATE_WINDOW_MS = 10 * 60_000;
const RATE_MAX_REQUESTS = 25;
const BURST_WINDOW_MS = 30_000;
const BURST_MAX_REQUESTS = 6;

const PAYSTACK_API_BASE = 'https://api.paystack.co';
const DEMO_INVOICE_RE = /^DBD-INV-TEST-[A-Z0-9-]{1,20}$/;
const PRQ_CODE_RE = /^PRQ_[A-Za-z0-9]{4,40}$/;
const TX_REF_RE = /^[A-Za-z0-9_.-]{4,80}$/;

function checkRateLimit(clientIp: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const key = clientIp || 'anonymous';
  const prev = rateStore.get(key) || [];
  const inWindow = prev.filter((t) => now - t < RATE_WINDOW_MS);
  const inBurst = inWindow.filter((t) => now - t < BURST_WINDOW_MS);

  if (inBurst.length >= BURST_MAX_REQUESTS) {
    const oldest = inBurst[0];
    rateStore.set(key, inWindow);
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((BURST_WINDOW_MS - (now - oldest)) / 1000)),
    };
  }
  if (inWindow.length >= RATE_MAX_REQUESTS) {
    const oldest = inWindow[0];
    rateStore.set(key, inWindow);
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000)),
    };
  }
  inWindow.push(now);
  rateStore.set(key, inWindow);
  return { allowed: true };
}

export function getPaystackKeyState(): {
  mode: 'test';
  liveEnabled: false;
  configured: boolean;
  liveKeyRejected: boolean;
  secretKey?: string;
  durableStorageConfigured: boolean;
  ownerAuthConfigured: boolean;
} {
  const supa = getSupabaseEnvConfig();
  const requestedMode = (process.env.PAYSTACK_MODE || 'test').trim().toLowerCase();
  const rawKey = (process.env.PAYSTACK_SECRET_KEY || '').trim();
  const liveRequested =
    requestedMode !== 'test' || process.env.PAYSTACK_LIVE_ENABLED === 'true';

  if (rawKey.startsWith('sk_live_') || liveRequested) {
    return {
      mode: 'test',
      liveEnabled: false,
      configured: false,
      liveKeyRejected: true,
      durableStorageConfigured: supa.configured,
      ownerAuthConfigured: supa.authConfigured,
    };
  }

  const isTestKey = rawKey.startsWith('sk_test_') && rawKey.length > 12;
  return {
    mode: 'test',
    liveEnabled: false,
    configured: isTestKey,
    liveKeyRejected: false,
    secretKey: isTestKey ? rawKey : undefined,
    durableStorageConfigured: supa.configured,
    ownerAuthConfigured: supa.authConfigured,
  };
}

const EPHEMERAL_TOKEN_SECRET = crypto.randomBytes(32).toString('hex');

function getInvoiceTokenSecret(): string {
  return (
    (process.env.PAYSTACK_TOKEN_SECRET || '').trim() ||
    (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim() ||
    (process.env.PAYSTACK_SECRET_KEY || '').trim() ||
    EPHEMERAL_TOKEN_SECRET
  );
}

export function isAllowedPaystackHostedUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'paystack.com' || host === 'checkout.paystack.com';
  } catch {
    return false;
  }
}

export function issueScopedInvoiceToken(invoiceNumber: string): { token: string; tokenHash: string } {
  const cleanNum = invoiceNumber.trim().toUpperCase();
  const nonce = crypto.createHmac('sha256', getInvoiceTokenSecret()).update('DBD-share:' + cleanNum).digest('hex').slice(0, 32);
  const sig = crypto
    .createHmac('sha256', getInvoiceTokenSecret())
    .update(`${cleanNum}.${nonce}`)
    .digest('hex');
  const token = `${cleanNum}.${nonce}.${sig}`;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  return { token, tokenHash };
}

export function verifyScopedInvoiceToken(token: string, expectedHash?: string | null): string | null {
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;
  const [invoiceNumber, nonce, providedSig] = parts;
  if (!invoiceNumber || !/^[0-9a-f]{32}$/i.test(nonce) || !/^[0-9a-f]{64}$/i.test(providedSig)) {
    return null;
  }
  const expectedSig = crypto
    .createHmac('sha256', getInvoiceTokenSecret())
    .update(`${invoiceNumber.toUpperCase()}.${nonce}`)
    .digest('hex');
  const a = Buffer.from(expectedSig, 'hex');
  const b = Buffer.from(providedSig, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  if (expectedHash) {
    const actualHash = crypto.createHash('sha256').update(token.trim()).digest('hex');
    const ha = Buffer.from(expectedHash, 'hex');
    const hb = Buffer.from(actualHash, 'hex');
    if (ha.length !== hb.length || !crypto.timingSafeEqual(ha, hb)) return null;
  }
  return invoiceNumber.toUpperCase();
}

function buildPaystackHostedInvoiceUrl(requestCode: string): string | null {
  if (!PRQ_CODE_RE.test(requestCode)) return null;
  const candidate = `https://paystack.com/pay/${encodeURIComponent(requestCode)}`;
  return isAllowedPaystackHostedUrl(candidate) ? candidate : null;
}

function generateReceiptNumber(invoiceNumber: string, txRef: string): string {
  const hash = crypto
    .createHash('sha256')
    .update(`${invoiceNumber}:${txRef}`)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();
  const cleanInv = invoiceNumber.replace(/[^A-Z0-9-]/gi, '').slice(-10).toUpperCase();
  return `DBD-RCT-${cleanInv}-${hash}`;
}

function maskEmail(email: string | undefined): string {
  const trimmed = (email || '').trim();
  const at = trimmed.indexOf('@');
  if (at <= 1) return 'Approved Customer';
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  return `${local.slice(0, 2)}***@${domain}`;
}

interface PaystackCustomer {
  first_name?: string;
  last_name?: string;
  email?: string;
  customer_code?: string;
}

interface PaystackLineItem {
  name?: string;
  amount?: number;
  quantity?: number;
}

interface PaystackPaymentRequestData {
  id?: number | string;
  domain?: string;
  amount?: number;
  currency?: string;
  due_date?: string | null;
  has_invoice?: boolean;
  invoice_number?: number | string | null;
  description?: string | null;
  line_items?: PaystackLineItem[];
  tax?: Array<{ name?: string; amount?: number }>;
  request_code?: string;
  status?: string;
  paid?: boolean;
  paid_at?: string | null;
  created_at?: string;
  createdAt?: string;
  offline_reference?: string | null;
  metadata?: Record<string, unknown> | null;
  customer?: PaystackCustomer | number | string;
}

function parsePaymentRequestLineItems(
  data: PaystackPaymentRequestData,
): { items: InvoiceLineItem[]; computedSumKobo: number } {
  const rawItems = Array.isArray(data.line_items) ? data.line_items : [];
  if (rawItems.length === 0) {
    const amount = Number(data.amount) || 0;
    return {
      items: [
        {
          name: (data.description || 'Owner-Approved Paystack Invoice').trim(),
          quantity: 1,
          unitAmountKobo: amount,
          lineTotalKobo: amount,
        },
      ],
      computedSumKobo: amount,
    };
  }

  let sum = 0;
  const items: InvoiceLineItem[] = rawItems.map((item, idx) => {
    const qty = Number.isFinite(Number(item.quantity)) && Number(item.quantity) > 0 ? Math.trunc(Number(item.quantity)) : 1;
    const unit = Math.max(0, Math.round(Number(item.amount) || 0));
    const lineTotal = unit * qty;
    sum += lineTotal;
    return {
      name: (item.name || `Invoice Item ${idx + 1}`).trim(),
      quantity: qty,
      unitAmountKobo: unit,
      lineTotalKobo: lineTotal,
    };
  });

  const rawTaxes = Array.isArray(data.tax) ? data.tax : [];
  for (const t of rawTaxes) {
    const taxAmt = Math.max(0, Math.round(Number(t.amount) || 0));
    if (taxAmt > 0) {
      sum += taxAmt;
      items.push({
        name: (t.name || 'Tax').trim(),
        quantity: 1,
        unitAmountKobo: taxAmt,
        lineTotalKobo: taxAmt,
      });
    }
  }

  return { items, computedSumKobo: sum };
}

function normalizePaystackPaymentRequest(
  data: PaystackPaymentRequestData,
  fallbackRequestCode?: string,
): { ok: true; invoice: InvoiceRecord } | { ok: false; status: number; error: string; message: string } {
  if (data.domain && data.domain !== 'test') {
    return {
      ok: false,
      status: 403,
      error: 'live_invoice_rejected',
      message: 'Non-test Paystack invoice rejected. Only Paystack Test Mode invoices are allowed.',
    };
  }

  const currency = String(data.currency || '').toUpperCase();
  if (currency !== 'NGN') {
    return {
      ok: false,
      status: 409,
      error: 'currency_mismatch',
      message: `Unsupported invoice currency (${currency || 'unknown'}). Only NGN invoices are supported.`,
    };
  }

  const requestCode = String(data.request_code || fallbackRequestCode || '').trim();
  if (!PRQ_CODE_RE.test(requestCode)) {
    return {
      ok: false,
      status: 502,
      error: 'invalid_paystack_request_code',
      message: 'Paystack returned an invalid Payment Request code.',
    };
  }

  const amountDueKobo = Math.round(Number(data.amount) || 0);
  if (!Number.isFinite(amountDueKobo) || amountDueKobo <= 0) {
    return {
      ok: false,
      status: 409,
      error: 'invalid_invoice_amount',
      message: 'Invoice amount in kobo must be greater than zero.',
    };
  }

  const { items, computedSumKobo } = parsePaymentRequestLineItems(data);
  if (Array.isArray(data.line_items) && data.line_items.length > 0 && computedSumKobo !== amountDueKobo) {
    return {
      ok: false,
      status: 409,
      error: 'line_item_sum_mismatch',
      message: 'Paystack invoice line items do not match the total kobo amount due.',
    };
  }

  const meta = (data.metadata && typeof data.metadata === 'object' ? data.metadata : {}) as Record<string, unknown>;
  const invNumFromMeta = typeof meta.invoiceNumber === 'string' && meta.invoiceNumber.trim()
    ? meta.invoiceNumber.trim().toUpperCase()
    : '';
  const invoiceNumber =
    invNumFromMeta ||
    (data.invoice_number !== null && data.invoice_number !== undefined && String(data.invoice_number).trim()
      ? `DBD-INV-${String(data.invoice_number).trim()}`
      : `DBD-INV-${requestCode}`);

  const quoteRef =
    typeof meta.quoteRef === 'string' && meta.quoteRef.trim()
      ? meta.quoteRef.trim().toUpperCase()
      : 'Owner-Approved Paystack Request';

  const paymentStage =
    typeof meta.paymentStage === 'string' && meta.paymentStage.trim()
      ? meta.paymentStage.trim()
      : data.description?.trim() || 'Owner-Approved Paystack Invoice';

  let customerName = 'Paystack Approved Customer';
  let customerEmailLabel = 'Approved Customer';
  if (data.customer && typeof data.customer === 'object') {
    const full = `${data.customer.first_name || ''} ${data.customer.last_name || ''}`.trim();
    if (full) customerName = full;
    customerEmailLabel = maskEmail(data.customer.email);
  }

  const rawStatus = String(data.status || 'pending').toLowerCase();
  const isPaid = Boolean(data.paid === true || rawStatus === 'success');
  const existingSettlement = settledReceiptByInvoice.get(invoiceNumber) || settledReceiptByInvoice.get(requestCode);

  const verifiedTxRef = existingSettlement?.transactionRef || (data.offline_reference ? String(data.offline_reference) : null);
  const receiptReady = Boolean(isPaid || existingSettlement);
  const effectiveStatus: InvoiceStatus = receiptReady
    ? 'paid'
    : rawStatus === 'failed'
      ? 'failed'
      : rawStatus === 'abandoned'
        ? 'abandoned'
        : rawStatus === 'archived' || rawStatus === 'void'
          ? 'void'
          : 'pending';

  const receiptNumber = receiptReady
    ? existingSettlement?.receiptNumber || generateReceiptNumber(invoiceNumber, verifiedTxRef || requestCode)
    : null;

  const verifiedAt = receiptReady
    ? existingSettlement?.verifiedAt || data.paid_at || new Date().toISOString()
    : null;

  const invoice: InvoiceRecord = {
    invoiceNumber,
    requestCode,
    quoteRef,
    paymentStage,
    customerName,
    customerEmailLabel,
    currency: 'NGN',
    issuedAt: (data.created_at || data.createdAt || new Date().toISOString()).slice(0, 10),
    dueDate: data.due_date ? String(data.due_date).slice(0, 10) : 'Due upon receipt',
    lineItems: items,
    amountDueKobo,
    amountPaidKobo: receiptReady ? amountDueKobo : 0,
    balanceKobo: receiptReady ? 0 : amountDueKobo,
    status: effectiveStatus,
    ownerApproved: true,
    isSandboxDemo: false,
    hostedInvoiceUrl: buildPaystackHostedInvoiceUrl(requestCode),
    receiptReady,
    receiptNumber,
    transactionRef: receiptReady ? verifiedTxRef || requestCode : null,
    verifiedAt,
    verificationSource: receiptReady ? 'paystack_paymentrequest_api' : undefined,
    note: receiptReady
      ? 'Verified via Paystack Payment Requests Test API. No real charge occurred.'
      : 'Owner-created Paystack Payment Request (Test Mode). Pay via Paystack hosted link, then verify status here.',
  };

  liveTestInvoicesByKey.set(invoiceNumber.toUpperCase(), invoice);
  liveTestInvoicesByKey.set(requestCode, invoice);
  return { ok: true, invoice };
}

function buildStatusMeta() {
  const keyState = getPaystackKeyState();
  return {
    mode: 'test' as const,
    liveEnabled: false as const,
    testConfigured: keyState.configured,
    liveKeyRejected: keyState.liveKeyRejected,
    durableStorageConfigured: keyState.durableStorageConfigured,
    ownerAuthConfigured: keyState.ownerAuthConfigured,
    publicCreateEndpointDisabled: !keyState.durableStorageConfigured,
    ownerWorkflow: keyState.durableStorageConfigured
      ? 'DBD Owner Studio + Paystack Dashboard (Test Mode)'
      : 'Paystack Dashboard Invoices (Test Mode)',
    sampleRefs: Object.keys(SANDBOX_DEMO_INVOICES),
    business: BUSINESS_INFO,
    persistenceNotice: keyState.durableStorageConfigured
      ? 'Test mode only: owner-approved invoices are stored in Supabase Postgres and protected by scoped customer access tokens.'
      : 'Test mode demo only: no durable database or owner auth is configured yet, so public invoice creation is disabled and session state resets on restart.',
  };
}

function cloneDemoWithSessionState(base: InvoiceRecord): InvoiceRecord {
  const settled = settledReceiptByInvoice.get(base.invoiceNumber);
  if (!settled) {
    return { ...base, lineItems: [...base.lineItems] };
  }
  return {
    ...base,
    lineItems: [...base.lineItems],
    status: 'paid',
    amountPaidKobo: base.amountDueKobo,
    balanceKobo: 0,
    receiptReady: true,
    receiptNumber: settled.receiptNumber,
    transactionRef: settled.transactionRef,
    verifiedAt: settled.verifiedAt,
    verificationSource: 'paystack_test_session',
  };
}

export async function handlePaystackInvoiceLookup(
  rawRef: unknown,
  clientIp = 'anonymous',
  fetchImpl: typeof fetch = fetch,
  options: { scopedToken?: string; repoOverride?: DbdRepository } = {},
): Promise<ServiceResponse> {
  const statusMeta = buildStatusMeta();
  const input = typeof rawRef === 'string' ? rawRef.trim() : '';
  const scopedToken = typeof options.scopedToken === 'string' ? options.scopedToken.trim() : '';

  if (!input && !scopedToken) {
    return {
      status: 200,
      body: {
        ...statusMeta,
        invoice: null,
      },
    };
  }

  // Scoped customer access lookup against durable DB invoice
  const supaCfg = getSupabaseEnvConfig();
  const dbRepo = options.repoOverride || (supaCfg.configured ? createSupabaseRepository(supaCfg, fetchImpl) : null);

  if (scopedToken && dbRepo) {
    const verifiedNum = verifyScopedInvoiceToken(scopedToken);
    if (!verifiedNum) {
      return {
        status: 403,
        body: {
          ...statusMeta,
          error: 'invalid_scoped_token',
          message: 'Invoice access link is invalid or expired.',
        },
      };
    }
    const dbInv = await dbRepo.getInvoiceByLookup(verifiedNum);
    if (!dbInv || !dbInv.access_token_hash || (input && input.toUpperCase() !== verifiedNum) || !dbInv.owner_approved || dbInv.status === 'draft' || !verifyScopedInvoiceToken(scopedToken, dbInv.access_token_hash)) {
      return {
        status: 404,
        body: { ...statusMeta, error: 'invoice_not_found', message: 'Approved invoice not found.' },
      };
    }
    const [items, client, receipt] = await Promise.all([
      dbRepo.listInvoiceItems(dbInv.id),
      dbRepo.getClientById(dbInv.client_id),
      dbRepo.getReceiptByInvoiceId(dbInv.id),
    ]);
    const mapped: InvoiceRecord = {
      invoiceNumber: dbInv.invoice_number,
      requestCode: dbInv.paystack_request_code,
      quoteRef: dbInv.quote_ref,
      paymentStage: dbInv.stage_label,
      customerName: client?.business_name || 'Approved Client',
      customerEmailLabel: maskEmail(client?.email || undefined),
      currency: 'NGN',
      issuedAt: (dbInv.issued_at || dbInv.created_at).slice(0, 10),
      dueDate: dbInv.due_date || 'Due upon receipt',
      lineItems: items.map((it) => ({
        name: it.name,
        description: it.description,
        quantity: it.quantity,
        unitAmountKobo: it.unit_amount_kobo,
        lineTotalKobo: it.line_total_kobo,
      })),
      amountDueKobo: dbInv.amount_due_kobo,
      amountPaidKobo: dbInv.amount_paid_kobo,
      balanceKobo: dbInv.balance_kobo,
      status: (dbInv.status === 'issued' ? 'pending' : dbInv.status) as InvoiceStatus,
      ownerApproved: dbInv.owner_approved,
      isSandboxDemo: false,
      hostedInvoiceUrl: dbInv.hosted_invoice_url,
      receiptReady: Boolean(receipt),
      receiptNumber: receipt?.receipt_number || null,
      transactionRef: receipt ? String(receipt.snapshot?.providerReference || dbInv.paystack_request_code || '') : null,
      verifiedAt: receipt?.issued_at || null,
      note: dbInv.note || undefined,
    };
    return { status: 200, body: { ...statusMeta, invoice: mapped } };
  }

  if (dbRepo && PRQ_CODE_RE.test(input) && await dbRepo.getInvoiceByLookup(input)) return {status:403, body:{...statusMeta, message:'Open the private invoice link.'}};
  const upper = input.toUpperCase();
  if (/^DBD-INV-[A-Z0-9-]{1,32}$/.test(upper) && !DEMO_INVOICE_RE.test(upper)) {
    return {
      status: 403,
      body: {
        ...statusMeta,
        error: 'scoped_token_required',
        message: 'Owner-issued invoices require the private invoice link/token shared by Dara Digital Build.',
      },
    };
  }

  if (DEMO_INVOICE_RE.test(upper)) {
    const demo = SANDBOX_DEMO_INVOICES[upper];
    if (!demo || !demo.ownerApproved) {
      return {
        status: 404,
        body: {
          ...statusMeta,
          error: 'invoice_not_found',
          message:
            'Demo invoice not found. Try DBD-INV-TEST-001, DBD-INV-TEST-002, or DBD-INV-TEST-003, or enter a Paystack PRQ_... code.',
        },
      };
    }
    return {
      status: 200,
      body: {
        ...statusMeta,
        invoice: cloneDemoWithSessionState(demo),
      },
    };
  }

  if (PRQ_CODE_RE.test(input)) {
    const rate = checkRateLimit(clientIp);
    if (!rate.allowed) {
      return {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSec ?? 30) },
        body: {
          ...statusMeta,
          error: 'rate_limited',
          message: 'Too many invoice lookups. Please wait briefly.',
        },
      };
    }

    const keyState = getPaystackKeyState();
    if (keyState.liveKeyRejected) {
      return {
        status: 403,
        body: {
          ...statusMeta,
          error: 'live_mode_blocked',
          message: 'Live Paystack keys are blocked. Only Paystack Test Mode (sk_test_...) is permitted.',
        },
      };
    }
    if (!keyState.configured || !keyState.secretKey) {
      return {
        status: 503,
        body: {
          ...statusMeta,
          error: 'paystack_test_unconfigured',
          message:
            'PAYSTACK_SECRET_KEY (sk_test_...) is not configured on this server, so live Paystack Payment Requests (PRQ_...) cannot be fetched yet. Preview demo invoices DBD-INV-TEST-001/002/003 below.',
        },
      };
    }

    try {
      const res = await fetchImpl(
        `${PAYSTACK_API_BASE}/paymentrequest/${encodeURIComponent(input)}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${keyState.secretKey}` },
        },
      );
      const payload = (await res.json().catch(() => null)) as {
        status?: boolean;
        message?: string;
        data?: PaystackPaymentRequestData;
      } | null;

      if (!res.ok || !payload?.status || !payload.data) {
        return {
          status: res.status === 404 ? 404 : 502,
          body: {
            ...statusMeta,
            error: res.status === 404 ? 'invoice_not_found' : 'paystack_fetch_failed',
            message:
              res.status === 404
                ? 'Paystack Payment Request code not found in this Test account.'
                : 'Could not retrieve Paystack Payment Request right now.',
          },
        };
      }

      const normalized = normalizePaystackPaymentRequest(payload.data, input);
      if (!normalized.ok) {
        return {
          status: normalized.status,
          body: {
            ...statusMeta,
            error: normalized.error,
            message: normalized.message,
          },
        };
      }

      return {
        status: 200,
        body: {
          ...statusMeta,
          invoice: normalized.invoice,
        },
      };
    } catch {
      return {
        status: 502,
        body: {
          ...statusMeta,
          error: 'paystack_network_error',
          message: 'Network error contacting Paystack Payment Requests API.',
        },
      };
    }
  }

  return {
    status: 400,
    body: {
      ...statusMeta,
      error: 'invalid_invoice_ref',
      message: 'Enter a demo invoice number (e.g. DBD-INV-TEST-001) or Paystack Payment Request code (PRQ_...).',
    },
  };
}

export async function handlePaystackVerify(
  rawInput: unknown,
  clientIp = 'anonymous',
  fetchImpl: typeof fetch = fetch,
  options: { repoOverride?: DbdRepository } = {},
): Promise<ServiceResponse> {
  const statusMeta = buildStatusMeta();
  const supaCfg = getSupabaseEnvConfig();
  const dbRepo = options.repoOverride || (supaCfg.configured ? createSupabaseRepository(supaCfg, fetchImpl) : null);
  const rate = checkRateLimit(clientIp);
  if (!rate.allowed) {
    return {
      status: 429,
      headers: { 'Retry-After': String(rate.retryAfterSec ?? 30) },
      body: { ...statusMeta, error: 'rate_limited', message: 'Too many verification checks. Please wait briefly.' },
    };
  }

  const keyState = getPaystackKeyState();
  if (keyState.liveKeyRejected) {
    return {
      status: 403,
      body: {
        ...statusMeta,
        error: 'live_mode_blocked',
        message: 'Live Paystack keys are rejected in test-only mode.',
      },
    };
  }
  if (!keyState.configured || !keyState.secretKey) {
    return {
      status: 503,
      body: {
        ...statusMeta,
        error: 'paystack_test_unconfigured',
        message:
          'Paystack Test verification is disabled until PAYSTACK_SECRET_KEY (sk_test_...) is configured on the server.',
      },
    };
  }

  let requestCode = '';
  let reference = '';
  let invoiceNumber = '';

  if (typeof rawInput === 'string') {
    const s = rawInput.trim();
    if (PRQ_CODE_RE.test(s)) requestCode = s;
    else if (DEMO_INVOICE_RE.test(s.toUpperCase())) invoiceNumber = s.toUpperCase();
    else reference = s;
  } else if (rawInput && typeof rawInput === 'object') {
    const rec = rawInput as Record<string, unknown>;
    requestCode = typeof rec.requestCode === 'string' ? rec.requestCode.trim() : '';
    reference = typeof rec.reference === 'string' ? rec.reference.trim() : '';
    invoiceNumber = typeof rec.invoiceNumber === 'string' ? rec.invoiceNumber.trim().toUpperCase() : '';
  }

  if (!requestCode && !reference && !invoiceNumber) {
    return {
      status: 400,
      body: {
        ...statusMeta,
        verified: false,
        receiptReady: false,
        error: 'missing_verification_target',
        message: 'Provide a Paystack Payment Request code (PRQ_...) or bound transaction reference to verify.',
      },
    };
  }

  if (requestCode && !PRQ_CODE_RE.test(requestCode)) {
    return {
      status: 400,
      body: { ...statusMeta, verified: false, receiptReady: false, error: 'invalid_request_code', message: 'Invalid Payment Request code format.' },
    };
  }
  if (reference && !TX_REF_RE.test(reference)) {
    return {
      status: 400,
      body: { ...statusMeta, verified: false, receiptReady: false, error: 'invalid_reference', message: 'Invalid transaction reference format.' },
    };
  }

  const token = rawInput && typeof rawInput === 'object' && typeof (rawInput as Record<string, unknown>).token === 'string' ? String((rawInput as Record<string, unknown>).token) : '';
  const scopedInvoice = dbRepo && requestCode ? await dbRepo.getInvoiceByLookup(requestCode) : null;
  if (token || scopedInvoice) {
    if (!scopedInvoice || !scopedInvoice.access_token_hash || !scopedInvoice.owner_approved || ['draft','void'].includes(scopedInvoice.status) || scopedInvoice.mode !== 'test' ||
      scopedInvoice.invoice_number !== invoiceNumber || verifyScopedInvoiceToken(token, scopedInvoice.access_token_hash) !== invoiceNumber || scopedInvoice.paystack_request_code !== requestCode || reference) {
      return {status:403,body:{...statusMeta,verified:false,receiptReady:false,message:'Open a valid private invoice link.'}};
    }
  }

  // Never mark demo-only unpaid invoices paid without an actual Paystack Payment Request verification
  if (invoiceNumber && DEMO_INVOICE_RE.test(invoiceNumber) && !requestCode && !reference) {
    const demo = SANDBOX_DEMO_INVOICES[invoiceNumber];
    if (!demo) {
      return {
        status: 404,
        body: { ...statusMeta, verified: false, receiptReady: false, error: 'invoice_not_found', message: 'Demo invoice not found.' },
      };
    }
    const cur = cloneDemoWithSessionState(demo);
    return {
      status: 200,
      body: {
        ...statusMeta,
        verified: cur.receiptReady,
        receiptReady: cur.receiptReady,
        alreadyVerified: cur.receiptReady,
        status: cur.status,
        invoice: cur,
        message: cur.receiptReady
          ? 'Sample pre-verified demo receipt loaded (Test Mode only).'
          : 'Demo invoice is awaiting payment and cannot produce a receipt until verified against Paystack Test API.',
      },
    };
  }

  const earlyKey = requestCode || invoiceNumber;
  if (!scopedInvoice && earlyKey && settledReceiptByInvoice.has(earlyKey) && liveTestInvoicesByKey.has(earlyKey)) {
    const settled = settledReceiptByInvoice.get(earlyKey)!;
    const inv = liveTestInvoicesByKey.get(earlyKey)!;
    inv.status = 'paid';
    inv.amountPaidKobo = inv.amountDueKobo;
    inv.balanceKobo = 0;
    inv.receiptReady = true;
    inv.receiptNumber = settled.receiptNumber;
    inv.transactionRef = settled.transactionRef;
    inv.verifiedAt = settled.verifiedAt;
    return {
      status: 200,
      body: {
        ...statusMeta,
        verified: true,
        receiptReady: true,
        alreadyVerified: true,
        status: 'paid',
        invoice: inv,
        message: 'Test invoice payment already verified (deduplicated). No real charge occurred.',
      },
    };
  }

  try {
    let prData: PaystackPaymentRequestData | null = null;
    if (requestCode) {
      const prRes = await fetchImpl(
        `${PAYSTACK_API_BASE}/paymentrequest/verify/${encodeURIComponent(requestCode)}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${keyState.secretKey}` },
        },
      );
      const prJson = (await prRes.json().catch(() => null)) as {
        status?: boolean;
        data?: PaystackPaymentRequestData;
      } | null;

      if (!prRes.ok || !prJson?.status || !prJson.data) {
        return {
          status: prRes.status === 404 ? 404 : 502,
          body: {
            ...statusMeta,
            verified: false,
            receiptReady: false,
            error: 'paystack_verify_failed',
            message: 'Unable to verify Paystack Payment Request on the server right now.',
          },
        };
      }
      prData = prJson.data;
    }

    interface PaystackTransactionData {
      id?: number | string;
      domain?: string;
      status?: string;
      reference?: string;
      amount?: number;
      currency?: string;
      gateway_response?: string;
      paid_at?: string;
      metadata?: Record<string, unknown> | null;
    }
    let txData: PaystackTransactionData | null = null;

    if (reference) {
      const txRes = await fetchImpl(
        `${PAYSTACK_API_BASE}/transaction/verify/${encodeURIComponent(reference)}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${keyState.secretKey}` },
        },
      );
      const txJson = (await txRes.json().catch(() => null)) as {
        status?: boolean;
        data?: PaystackTransactionData;
      } | null;

      if (!txRes.ok || !txJson?.status || !txJson.data) {
        return {
          status: txRes.status === 404 ? 404 : 502,
          body: {
            ...statusMeta,
            verified: false,
            receiptReady: false,
            error: 'transaction_verify_failed',
            message: 'Could not verify transaction reference with Paystack Test API.',
          },
        };
      }
      txData = txJson.data;

      if (txData.domain && txData.domain !== 'test') {
        return {
          status: 403,
          body: {
            ...statusMeta,
            verified: false,
            receiptReady: false,
            error: 'live_transaction_rejected',
            message: 'Non-test transaction domain rejected by strict test-only guard.',
          },
        };
      }
      if (txData.reference !== reference) {
        return {
          status: 409,
          body: {
            ...statusMeta,
            verified: false,
            receiptReady: false,
            error: 'reference_mismatch',
            message: 'Paystack transaction reference mismatch.',
          },
        };
      }
      if (String(txData.currency || '').toUpperCase() !== 'NGN') {
        return {
          status: 409,
          body: {
            ...statusMeta,
            verified: false,
            receiptReady: false,
            error: 'currency_mismatch',
            message: 'Transaction currency is not NGN.',
          },
        };
      }

      // Bind transaction to Payment Request if requestCode wasn't explicitly passed
      if (!requestCode) {
        const meta = (txData.metadata && typeof txData.metadata === 'object' ? txData.metadata : {}) as Record<string, unknown>;
        const metaPrq =
          (typeof meta.request_code === 'string' && meta.request_code.trim()) ||
          (typeof meta.requestCode === 'string' && meta.requestCode.trim()) ||
          '';
        const metaInv =
          (typeof meta.invoiceNumber === 'string' && meta.invoiceNumber.trim().toUpperCase()) ||
          invoiceNumber ||
          '';

        if (metaPrq && PRQ_CODE_RE.test(metaPrq)) {
          requestCode = metaPrq;
          const prRes = await fetchImpl(
            `${PAYSTACK_API_BASE}/paymentrequest/verify/${encodeURIComponent(requestCode)}`,
            {
              method: 'GET',
              headers: { Authorization: `Bearer ${keyState.secretKey}` },
            },
          );
          const prJson = (await prRes.json().catch(() => null)) as {
            status?: boolean;
            data?: PaystackPaymentRequestData;
          } | null;
          if (prRes.ok && prJson?.status && prJson.data) {
            prData = prJson.data;
          }
        } else if (metaInv && liveTestInvoicesByKey.has(metaInv)) {
          invoiceNumber = metaInv;
        } else {
          // Reject unbound callback transactions — no receipt from callback reference alone!
          return {
            status: 404,
            body: {
              ...statusMeta,
              verified: false,
              receiptReady: false,
              error: 'invoice_not_bound',
              message:
                'This transaction reference is not bound to an approved DBD invoice or Paystack Payment Request (PRQ_...). Look up your invoice first or supply the PRQ_... code.',
            },
          };
        }
      }
    }

    // Resolve bound invoice from prData or registry
    let invoice: InvoiceRecord | null = null;
    if (prData) {
      const normalized = normalizePaystackPaymentRequest(prData, requestCode);
      if (!normalized.ok) {
        return {
          status: normalized.status,
          body: {
            ...statusMeta,
            verified: false,
            receiptReady: false,
            error: normalized.error,
            message: normalized.message,
          },
        };
      }
      invoice = normalized.invoice;
    } else if (invoiceNumber && liveTestInvoicesByKey.has(invoiceNumber)) {
      invoice = liveTestInvoicesByKey.get(invoiceNumber)!;
    }

    if (!invoice) {
      return {
        status: 404,
        body: {
          ...statusMeta,
          verified: false,
          receiptReady: false,
          error: 'invoice_not_bound',
          message: 'No approved invoice record could be bound to this verification request.',
        },
      };
    }

    // If both invoice and transaction were fetched, enforce exact amount & binding checks
    if (txData) {
      if (Number(txData.amount) !== invoice.amountDueKobo) {
        return {
          status: 409,
          body: {
            ...statusMeta,
            verified: false,
            receiptReady: false,
            error: 'amount_mismatch',
            message: 'Verified kobo transaction amount did not match the approved invoice amount due.',
          },
        };
      }
      const meta = (txData.metadata && typeof txData.metadata === 'object' ? txData.metadata : {}) as Record<string, unknown>;
      const boundMetaPrq = String(meta.request_code || meta.requestCode || '').trim();
      const boundMetaInv = String(meta.invoiceNumber || '').trim().toUpperCase();
      if (boundMetaPrq && invoice.requestCode && boundMetaPrq !== invoice.requestCode) {
        return {
          status: 409,
          body: {
            ...statusMeta,
            verified: false,
            receiptReady: false,
            error: 'invoice_binding_mismatch',
            message: 'Transaction belongs to a different Paystack Payment Request.',
          },
        };
      }
      if (boundMetaInv && boundMetaInv !== invoice.invoiceNumber) {
        return {
          status: 409,
          body: {
            ...statusMeta,
            verified: false,
            receiptReady: false,
            error: 'invoice_binding_mismatch',
            message: 'Transaction metadata belongs to a different invoice number.',
          },
        };
      }
    }

    if (scopedInvoice && (!prData || prData.domain !== 'test' || invoice.requestCode !== scopedInvoice.paystack_request_code || invoice.amountDueKobo !== scopedInvoice.amount_due_kobo)) {
      return {status:409,body:{...statusMeta,verified:false,receiptReady:false,message:'Payment does not match the issued invoice.'}};
    }
    const settlementKey = invoice.requestCode || invoice.invoiceNumber;
    const priorSettlement = scopedInvoice ? null : settledReceiptByInvoice.get(settlementKey);
    if (priorSettlement) {
      invoice.status = 'paid';
      invoice.amountPaidKobo = invoice.amountDueKobo;
      invoice.balanceKobo = 0;
      invoice.receiptReady = true;
      invoice.receiptNumber = priorSettlement.receiptNumber;
      invoice.transactionRef = priorSettlement.transactionRef;
      invoice.verifiedAt = priorSettlement.verifiedAt;
      return {
        status: 200,
        body: {
          ...statusMeta,
          verified: true,
          receiptReady: true,
          alreadyVerified: true,
          status: 'paid',
          invoice,
          message: 'Test invoice payment already verified (deduplicated). No real charge occurred.',
        },
      };
    }

    const txSuccess = txData ? String(txData.status || '').toLowerCase() === 'success' : true;
    const prSuccess = prData ? Boolean(prData.paid === true || String(prData.status || '').toLowerCase() === 'success') : false;

    if (prSuccess && txSuccess) {
      const txRef = txData?.reference || (prData?.offline_reference ? String(prData.offline_reference) : invoice.requestCode || invoice.invoiceNumber);
      const receiptNumber = generateReceiptNumber(invoice.invoiceNumber, txRef);
      const verifiedAt = txData?.paid_at || prData?.paid_at || new Date().toISOString();


      invoice.status = 'paid';
      invoice.amountPaidKobo = invoice.amountDueKobo;
      invoice.balanceKobo = 0;
      invoice.receiptReady = true;
      invoice.receiptNumber = receiptNumber;
      invoice.transactionRef = txRef;
      invoice.verifiedAt = verifiedAt;
      invoice.gatewayResponse = txData?.gateway_response || 'Paid (Paystack Test Payment Request)';
      invoice.verificationSource = txData ? 'paystack_paymentrequest_and_transaction_verify' : 'paystack_paymentrequest_verify';

      liveTestInvoicesByKey.set(invoice.invoiceNumber, invoice);
      if (invoice.requestCode) liveTestInvoicesByKey.set(invoice.requestCode, invoice);

      if (dbRepo) {
        const dbInv = scopedInvoice ||
          (invoice.requestCode ? await dbRepo.getInvoiceByLookup(invoice.requestCode) : null) ||
          (await dbRepo.getInvoiceByLookup(invoice.invoiceNumber));
        if (dbInv) {
          const settlement = await dbRepo.settlePaystackInvoice({
            eventKey: `verify:${invoice.requestCode || invoice.invoiceNumber}:${txRef}`,
            invoiceId: dbInv.id,
            providerReference: txRef,
            requestCode: invoice.requestCode,
            amountKobo: invoice.amountDueKobo,
            mode: 'test',
            verificationSource: invoice.verificationSource,
            gatewayResponse: invoice.gatewayResponse,
            verifiedAt,
            receiptNumber,
            receiptSnapshot: {
              receiptNumber,
              invoiceNumber: dbInv.invoice_number,
              quoteRef: dbInv.quote_ref,
              providerReference: txRef,
              amountDueKobo: dbInv.amount_due_kobo,
              verifiedAt,
              mode: 'test',
            },
          });
          if (!settlement.ok) {
            return {
              status: 409,
              body: {
                ...statusMeta,
                verified: false,
                receiptReady: false,
                error: settlement.error || 'settlement_conflict',
                message: 'Verified transaction conflicted with stored invoice terms.',
              },
            };
          }
          if (settlement.receiptNumber) invoice.receiptNumber = settlement.receiptNumber;
        }
      }

      return {
        status: 200,
        body: {
          ...statusMeta,
          verified: true,
          receiptReady: true,
          alreadyVerified: false,
          status: 'paid',
          invoice,
          message: 'Paystack Test Payment verified against invoice record. No real charge occurred.',
        },
      };
    }

    const remoteStatus = String(txData?.status || prData?.status || 'pending').toLowerCase();
    if (remoteStatus === 'abandoned') {
      invoice.status = 'abandoned';
      invoice.receiptReady = false;
      return {
        status: 200,
        body: {
          ...statusMeta,
          verified: false,
          receiptReady: false,
          status: 'abandoned',
          invoice,
          message: 'Checkout was cancelled before payment completed. No receipt issued.',
        },
      };
    }
    if (remoteStatus === 'failed') {
      invoice.status = 'failed';
      invoice.receiptReady = false;
      return {
        status: 200,
        body: {
          ...statusMeta,
          verified: false,
          receiptReady: false,
          status: 'failed',
          invoice,
          message: txData?.gateway_response
            ? `Test payment failed (${txData.gateway_response}). No receipt issued.`
            : 'Test payment did not succeed. No receipt issued.',
        },
      };
    }

    invoice.status = 'pending';
    invoice.receiptReady = false;
    return {
      status: 200,
      body: {
        ...statusMeta,
        verified: false,
        receiptReady: false,
        status: 'pending',
        invoice,
        message: 'Invoice payment is still pending confirmation from Paystack. Click Retry Verification after completing payment.',
      },
    };
  } catch {
    return {
      status: 502,
      body: {
        ...statusMeta,
        verified: false,
        receiptReady: false,
        error: 'paystack_verify_network_error',
        message: 'Network error verifying invoice with Paystack Test API.',
      },
    };
  }
}

export async function handlePaystackWebhook(
  rawBody: Buffer,
  signatureHeader: string | string[] | undefined,
  options: { repoOverride?: DbdRepository } = {},
): Promise<ServiceResponse> {
  const keyState = getPaystackKeyState();
  if (keyState.liveKeyRejected || !keyState.configured || !keyState.secretKey) {
    return {
      status: 503,
      body: { error: 'webhook_unavailable', message: 'Paystack test webhook verifier unavailable.' },
    };
  }

  const supaCfg = getSupabaseEnvConfig();
  const dbRepo = options.repoOverride || (supaCfg.configured ? createSupabaseRepository(supaCfg) : null);

  const sig = (Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader || '').trim();
  if (!/^[0-9a-f]{128}$/i.test(sig) || !Buffer.isBuffer(rawBody) || rawBody.length === 0) {
    return { status: 401, body: { error: 'invalid_signature' } };
  }

  const computedHex = crypto
    .createHmac('sha512', keyState.secretKey)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(computedHex, 'hex');
  const providedBuf = Buffer.from(sig, 'hex');
  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return { status: 401, body: { error: 'invalid_signature' } };
  }

  let event: {
    event?: string;
    data?: PaystackPaymentRequestData & {
      reference?: string;
      gateway_response?: string;
    };
  };
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return { status: 400, body: { error: 'invalid_json' } };
  }

  const eventName = String(event.event || '');
  const data = event.data;
  if (!data || (data.domain && data.domain !== 'test')) {
    return { status: 200, body: { received: true, ignored: 'non_test_event' } };
  }

  const identifier = String(data.request_code || data.reference || '');
  const eventKey = `${eventName}:${String(data.id || '')}:${identifier}`;
  if (processedWebhookEvents.has(eventKey)) {
    return { status: 200, body: { received: true, deduplicated: true, mode: 'test' } };
  }
  processedWebhookEvents.add(eventKey);

  if (eventName === 'paymentrequest.success') {
    const normalized = normalizePaystackPaymentRequest(data, data.request_code);
    if (normalized.ok && (data.paid === true || String(data.status || '').toLowerCase() === 'success')) {
      const inv = normalized.invoice;
      const settlementKey = inv.requestCode || inv.invoiceNumber;
      const txRef = String(data.offline_reference || data.reference || inv.requestCode || inv.invoiceNumber);
      const receiptNumber = generateReceiptNumber(inv.invoiceNumber, txRef);
      const verifiedAt = data.paid_at || new Date().toISOString();

      if (dbRepo) {
        const dbInv =
          (inv.requestCode ? await dbRepo.getInvoiceByLookup(inv.requestCode) : null) ||
          (await dbRepo.getInvoiceByLookup(inv.invoiceNumber));
        if (dbInv) {
          const settled = await dbRepo.settlePaystackInvoice({
            eventKey,
            invoiceId: dbInv.id,
            providerReference: txRef,
            requestCode: inv.requestCode,
            amountKobo: inv.amountDueKobo,
            mode: 'test',
            verificationSource: 'paystack_webhook_paymentrequest_success',
            gatewayResponse: 'Paid (Paystack Webhook)',
            verifiedAt,
            receiptNumber,
            receiptSnapshot: {
              receiptNumber,
              invoiceNumber: dbInv.invoice_number,
              quoteRef: dbInv.quote_ref,
              providerReference: txRef,
              amountDueKobo: dbInv.amount_due_kobo,
              verifiedAt,
              mode: 'test',
            },
          });
          if (settled.deduplicated) {
            return { status: 200, body: { received: true, deduplicated: true, mode: 'test', event: eventName } };
          }
        }
      }

      if (!settledReceiptByInvoice.has(settlementKey)) {
        settledReceiptByInvoice.set(settlementKey, { receiptNumber, transactionRef: txRef, verifiedAt });
        settledReceiptByInvoice.set(inv.invoiceNumber, { receiptNumber, transactionRef: txRef, verifiedAt });
        inv.status = 'paid';
        inv.amountPaidKobo = inv.amountDueKobo;
        inv.balanceKobo = 0;
        inv.receiptReady = true;
        inv.receiptNumber = receiptNumber;
        inv.transactionRef = txRef;
        inv.verifiedAt = verifiedAt;
        inv.verificationSource = 'paystack_webhook_paymentrequest_success';
      }
    }
  } else if (eventName === 'charge.success' && data.status === 'success') {
    const meta = (data.metadata && typeof data.metadata === 'object' ? data.metadata : {}) as Record<string, unknown>;
    const key =
      (typeof meta.request_code === 'string' && meta.request_code.trim()) ||
      (typeof meta.requestCode === 'string' && meta.requestCode.trim()) ||
      (typeof meta.invoiceNumber === 'string' && meta.invoiceNumber.trim().toUpperCase()) ||
      '';

    const txRef = String(data.reference || key || '');
    const verifiedAt = data.paid_at || new Date().toISOString();

    if (key && dbRepo) {
      const dbInv = await dbRepo.getInvoiceByLookup(key);
      if (
        dbInv &&
        dbInv.currency === String(data.currency || '').toUpperCase() &&
        dbInv.amount_due_kobo === Number(data.amount)
      ) {
        const receiptNumber = generateReceiptNumber(dbInv.invoice_number, txRef);
        const settled = await dbRepo.settlePaystackInvoice({
          eventKey,
          invoiceId: dbInv.id,
          providerReference: txRef,
          requestCode: dbInv.paystack_request_code,
          amountKobo: dbInv.amount_due_kobo,
          mode: 'test',
          verificationSource: 'paystack_webhook_charge_success',
          gatewayResponse: data.gateway_response || 'Paid (Paystack Webhook)',
          verifiedAt,
          receiptNumber,
          receiptSnapshot: {
            receiptNumber,
            invoiceNumber: dbInv.invoice_number,
            quoteRef: dbInv.quote_ref,
            providerReference: txRef,
            amountDueKobo: dbInv.amount_due_kobo,
            verifiedAt,
            mode: 'test',
          },
        });
        if (settled.deduplicated) {
          return { status: 200, body: { received: true, deduplicated: true, mode: 'test', event: eventName } };
        }
      }
    }

    const inv = key ? liveTestInvoicesByKey.get(key) : undefined;
    if (
      inv &&
      inv.currency === String(data.currency || '').toUpperCase() &&
      inv.amountDueKobo === Number(data.amount)
    ) {
      const settlementKey = inv.requestCode || inv.invoiceNumber;
      if (!settledReceiptByInvoice.has(settlementKey)) {
        const receiptNumber = generateReceiptNumber(inv.invoiceNumber, txRef || settlementKey);
        settledReceiptByInvoice.set(settlementKey, { receiptNumber, transactionRef: txRef || settlementKey, verifiedAt });
        settledReceiptByInvoice.set(inv.invoiceNumber, { receiptNumber, transactionRef: txRef || settlementKey, verifiedAt });
        inv.status = 'paid';
        inv.amountPaidKobo = inv.amountDueKobo;
        inv.balanceKobo = 0;
        inv.receiptReady = true;
        inv.receiptNumber = receiptNumber;
        inv.transactionRef = txRef || settlementKey;
        inv.verifiedAt = verifiedAt;
        inv.gatewayResponse = data.gateway_response || undefined;
        inv.verificationSource = 'paystack_webhook_charge_success';
      }
    }
  }

  return { status: 200, body: { received: true, deduplicated: false, mode: 'test', event: eventName } };
}

export function _resetPaystackTestMemoryForVerification(): void {
  liveTestInvoicesByKey.clear();
  settledReceiptByInvoice.clear();
  processedWebhookEvents.clear();
  rateStore.clear();
}
