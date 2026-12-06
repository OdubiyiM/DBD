import crypto from 'node:crypto';
import {
  deliverReceiptEmailWithOutbox,
  resolvePublicAppBaseUrl,
} from './billingOutboxService.js';
import { extractValidSingleEmail, type MailTransporterLike, type SmtpConfigState } from './mailService.js';
import { generateBillingPdfBuffer } from './pdfService.js';
import {
  createSupabaseRepository,
  getSupabaseEnvConfig,
  type DbInvoice,
  type DbdRepository,
} from './supabaseAdapter.js';

export type PaystackMode = 'test' | 'live';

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
  mode: PaystackMode;
  paystackReady: boolean;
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
  rawBuffer?: Buffer;
}

const BUSINESS_INFO = Object.freeze({
  name: 'Dara Digital Build (DBD)',
  location: 'Nigeria · Remote services',
  email: 'odubiyidarasimi.work@gmail.com',
  whatsapp: '08063988299',
});

const SANDBOX_DEMO_INVOICES: Readonly<Record<string, InvoiceRecord>> = Object.freeze({
  'DBD-INV-TEST-001': {
    invoiceNumber: 'DBD-INV-TEST-001',
    requestCode: null,
    quoteRef: 'DBD-Q-TEST-101',
    paymentStage: 'Separate Deposit Invoice (Milestone 1 — Owner-Approved Sample)',
    customerName: 'Demo Business Ventures Ltd (Test)',
    customerEmailLabel: 'demo-client@example.com',
    currency: 'NGN',
    mode: 'test',
    paystackReady: false,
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
    amountDueKobo: 7_500_000,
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
    note: 'Sample unpaid deposit invoice.',
  },
  'DBD-INV-TEST-002': {
    invoiceNumber: 'DBD-INV-TEST-002',
    requestCode: null,
    quoteRef: 'DBD-Q-TEST-101',
    paymentStage: 'Separate Balance Invoice (Milestone 2 — Pre-Launch Sample)',
    customerName: 'Demo Business Ventures Ltd (Test)',
    customerEmailLabel: 'demo-client@example.com',
    currency: 'NGN',
    mode: 'test',
    paystackReady: false,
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
    amountDueKobo: 7_500_000,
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
    mode: 'test',
    paystackReady: false,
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
    amountDueKobo: 6_000_000,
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

const liveTestInvoicesByKey = new Map<string, InvoiceRecord>();
const settledReceiptByInvoice = new Map<string, { receiptNumber: string; transactionRef: string; verifiedAt: string }>();
const processedWebhookEvents = new Set<string>();
const rateStore = new Map<string, number[]>();

const RATE_WINDOW_MS = 10 * 60_000;
const RATE_MAX_REQUESTS = 35;
const BURST_WINDOW_MS = 30_000;
const BURST_MAX_REQUESTS = 10;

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

export interface PaystackKeyState {
  mode: PaystackMode;
  activeMode: PaystackMode;
  liveEnabled: boolean;
  liveConfigured: boolean;
  testConfigured: boolean;
  configured: boolean;
  liveKeyRejected: boolean;
  testSecretKey?: string;
  liveSecretKey?: string;
  secretKey?: string;
  durableStorageConfigured: boolean;
  ownerAuthConfigured: boolean;
  getKeyForMode(mode: PaystackMode): string | undefined;
}

export function getPaystackKeyState(): PaystackKeyState {
  const supa = getSupabaseEnvConfig();
  const requestedMode = (process.env.PAYSTACK_MODE || 'test').trim().toLowerCase();
  const rawTestKey = (process.env.PAYSTACK_SECRET_KEY || '').trim();
  const rawLiveKey = (process.env.PAYSTACK_LIVE_SECRET_KEY || '').trim();
  const liveFlag = (process.env.PAYSTACK_LIVE_ENABLED || 'false').trim().toLowerCase() === 'true';

  const testMisplacedLive = rawTestKey.startsWith('sk_live_');
  const liveMisplacedTest = rawLiveKey.startsWith('sk_test_');

  const testConfigured = !testMisplacedLive && rawTestKey.startsWith('sk_test_') && rawTestKey.length > 12;
  const liveConfigured = !liveMisplacedTest && rawLiveKey.startsWith('sk_live_') && rawLiveKey.length > 12;
  const liveEnabled = Boolean(liveFlag && liveConfigured);

  const liveKeyRejected = testMisplacedLive || (requestedMode === 'live' && !liveFlag);
  const activeMode: PaystackMode = requestedMode === 'live' && liveEnabled ? 'live' : 'test';
  const testSecretKey = testConfigured ? rawTestKey : undefined;
  const liveSecretKey = liveEnabled ? rawLiveKey : undefined;
  const secretKey = activeMode === 'live' ? liveSecretKey : testSecretKey;

  return {
    mode: activeMode,
    activeMode,
    liveEnabled,
    liveConfigured,
    testConfigured,
    configured: Boolean(secretKey),
    liveKeyRejected,
    testSecretKey,
    liveSecretKey,
    secretKey,
    durableStorageConfigured: supa.configured,
    ownerAuthConfigured: supa.authConfigured,
    getKeyForMode(mode: PaystackMode): string | undefined {
      if (mode === 'live') return liveSecretKey;
      return testSecretKey;
    },
  };
}

const EPHEMERAL_TOKEN_SECRET = crypto.randomBytes(32).toString('hex');

function getInvoiceTokenSecret(): string {
  return (
    (process.env.PAYSTACK_TOKEN_SECRET || '').trim() ||
    (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim() ||
    (process.env.PAYSTACK_SECRET_KEY || '').trim() ||
    (process.env.PAYSTACK_LIVE_SECRET_KEY || '').trim() ||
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
  const nonce = crypto
    .createHmac('sha256', getInvoiceTokenSecret())
    .update('DBD-share:' + cleanNum)
    .digest('hex')
    .slice(0, 32);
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

export function generateReceiptNumber(invoiceNumber: string, txRef: string): string {
  const hash = crypto
    .createHash('sha256')
    .update(`${invoiceNumber}:${txRef}`)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();
  const cleanInv = invoiceNumber.replace(/[^A-Z0-9-]/gi, '').slice(-10).toUpperCase();
  return `DBD-RCT-${cleanInv}-${hash}`;
}

function maskEmail(email: string | undefined | null): string {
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
  expectedMode: PaystackMode = 'test',
): { ok: true; invoice: InvoiceRecord } | { ok: false; status: number; error: string; message: string } {
  const remoteDomain = String(data.domain || '').toLowerCase();
  if (remoteDomain && remoteDomain !== expectedMode) {
    return {
      ok: false,
      status: 403,
      error: 'mode_mismatch',
      message: `Paystack request domain (${remoteDomain}) does not match expected ${expectedMode} mode.`,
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
  const invNumFromMeta =
    typeof meta.invoiceNumber === 'string' && meta.invoiceNumber.trim()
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
    mode: expectedMode,
    paystackReady: true,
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
      ? 'Verified via Paystack Payment Requests API.'
      : 'Owner-created Paystack Payment Request.',
  };

  if (expectedMode === 'test') {
    liveTestInvoicesByKey.set(invoiceNumber.toUpperCase(), invoice);
    liveTestInvoicesByKey.set(requestCode, invoice);
  }
  return { ok: true, invoice };
}

function buildStatusMeta() {
  const keyState = getPaystackKeyState();
  return {
    mode: keyState.activeMode,
    liveEnabled: keyState.liveEnabled,
    liveConfigured: keyState.liveConfigured,
    testConfigured: keyState.testConfigured,
    liveKeyRejected: keyState.liveKeyRejected,
    durableStorageConfigured: keyState.durableStorageConfigured,
    ownerAuthConfigured: keyState.ownerAuthConfigured,
    publicCreateEndpointDisabled: true as const,
    ownerWorkflow: keyState.durableStorageConfigured
      ? 'DBD Studio Owner Workspace + Paystack Checkout'
      : 'Paystack Dashboard Invoices (Test Mode)',
    sampleRefs: Object.keys(SANDBOX_DEMO_INVOICES),
    business: BUSINESS_INFO,
  };
}

function cloneDemoWithSessionState(base: InvoiceRecord): InvoiceRecord {
  const keyState = getPaystackKeyState();
  const settled = settledReceiptByInvoice.get(base.invoiceNumber);
  if (!settled) {
    return { ...base, paystackReady: keyState.testConfigured, lineItems: [...base.lineItems] };
  }
  return {
    ...base,
    paystackReady: keyState.testConfigured,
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

async function buildHydratedScopedInvoice(
  dbRepo: DbdRepository,
  dbInv: DbInvoice,
  keyState: PaystackKeyState,
): Promise<InvoiceRecord> {
  const [items, client, receipt, attempts] = await Promise.all([
    dbRepo.listInvoiceItems(dbInv.id),
    dbRepo.getClientById(dbInv.client_id),
    dbRepo.getReceiptByInvoiceId(dbInv.id),
    dbRepo.listPaymentAttemptsByInvoiceId(dbInv.id),
  ]);
  const activeOrLatestAttempt = attempts[0] || null;
  const reusableAttempt = attempts.find((a) => a.status === 'initialized' && Boolean(a.authorization_url)) || null;
  const txRefFromReceipt = receipt?.snapshot?.providerReference
    ? String(receipt.snapshot.providerReference)
    : null;
  const paystackReady = Boolean(keyState.getKeyForMode(dbInv.mode));

  return {
    invoiceNumber: dbInv.invoice_number,
    requestCode: dbInv.paystack_request_code,
    quoteRef: dbInv.quote_ref,
    paymentStage: dbInv.stage_label,
    customerName: client?.business_name || 'Approved Client',
    customerEmailLabel: maskEmail(client?.email),
    currency: 'NGN',
    mode: dbInv.mode,
    paystackReady,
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
    hostedInvoiceUrl: dbInv.hosted_invoice_url || reusableAttempt?.authorization_url || null,
    receiptReady: Boolean(receipt && dbInv.status === 'paid'),
    receiptNumber: receipt?.receipt_number || null,
    transactionRef:
      txRefFromReceipt || activeOrLatestAttempt?.provider_reference || dbInv.paystack_request_code || null,
    verifiedAt: receipt?.issued_at || null,
    note: dbInv.note || undefined,
  };
}

export async function handlePaystackInvoiceLookup(
  rawRef: unknown,
  clientIp = 'anonymous',
  fetchImpl: typeof fetch = fetch,
  options: {
    scopedToken?: string;
    repoOverride?: DbdRepository;
    format?: string;
    doc?: string;
  } = {},
): Promise<ServiceResponse> {
  const statusMeta = buildStatusMeta();
  const keyState = getPaystackKeyState();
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
    if (
      !dbInv ||
      !dbInv.access_token_hash ||
      (input && input.toUpperCase() !== verifiedNum) ||
      !dbInv.owner_approved ||
      dbInv.status === 'draft' ||
      !verifyScopedInvoiceToken(scopedToken, dbInv.access_token_hash)
    ) {
      return {
        status: 404,
        body: { ...statusMeta, error: 'invoice_not_found', message: 'Approved invoice not found.' },
      };
    }

    if (options.format === 'pdf') {
      const docType = options.doc === 'receipt' ? 'receipt' : 'invoice';
      const [items, client, receipt] = await Promise.all([
        dbRepo.listInvoiceItems(dbInv.id),
        dbRepo.getClientById(dbInv.client_id),
        dbRepo.getReceiptByInvoiceId(dbInv.id),
      ]);
      if (docType === 'receipt' && (dbInv.status !== 'paid' || !receipt)) {
        return {
          status: 409,
          body: {
            ...statusMeta,
            error: 'receipt_not_ready',
            message: 'Payment receipt is only available after payment is verified.',
          },
        };
      }
      const pdfBuf = await generateBillingPdfBuffer({
        docType,
        invoiceNumber: dbInv.invoice_number,
        quoteRef: dbInv.quote_ref,
        paymentStage: dbInv.stage_label,
        status: dbInv.status,
        mode: dbInv.mode,
        issuedAt: dbInv.issued_at || dbInv.created_at,
        dueDate: dbInv.due_date,
        customerName: client?.business_name || 'Approved Client',
        customerContactName: client?.contact_name || null,
        customerEmail: maskEmail(client?.email),
        customerPhone: client?.phone || null,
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
        note: dbInv.note,
        paymentRef: receipt?.snapshot?.providerReference
          ? String(receipt.snapshot.providerReference)
          : dbInv.paystack_request_code,
        receiptNumber: receipt?.receipt_number || null,
        verifiedAt: receipt?.issued_at || null,
        verificationSource: docType === 'receipt' ? 'paystack_server_verified' : null,
      });

      const filenameBase = (
        docType === 'receipt' && receipt ? receipt.receipt_number : dbInv.invoice_number
      ).replace(/[^A-Za-z0-9_.-]/g, '_');

      return {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${filenameBase}.pdf"`,
          'Cache-Control': 'no-store',
        },
        body: { ok: true },
        rawBuffer: pdfBuf,
      };
    }

    const mapped = await buildHydratedScopedInvoice(dbRepo, dbInv, keyState);
    return { status: 200, body: { ...statusMeta, invoice: mapped } };
  }

  if (dbRepo && PRQ_CODE_RE.test(input) && (await dbRepo.getInvoiceByLookup(input))) {
    return { status: 403, body: { ...statusMeta, message: 'Open the private invoice link.' } };
  }
  const upper = input.toUpperCase();
  if (/^DBD-INV-[A-Z0-9-]{1,32}$/.test(upper) && !DEMO_INVOICE_RE.test(upper)) {
    return {
      status: 403,
      body: {
        ...statusMeta,
        error: 'scoped_token_required',
        message: 'Owner-issued invoices require the private invoice link shared by Dara Digital Build.',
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
          message: 'Demo invoice not found.',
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

    const testKey = keyState.getKeyForMode('test');
    if (!testKey) {
      return {
        status: 503,
        body: {
          ...statusMeta,
          error: 'paystack_test_unconfigured',
          message: 'Paystack Test Mode lookup is unavailable because PAYSTACK_SECRET_KEY (sk_test_...) is not configured.',
        },
      };
    }

    try {
      const res = await fetchImpl(`${PAYSTACK_API_BASE}/paymentrequest/${encodeURIComponent(input)}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${testKey}` },
      });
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
                ? 'Paystack Payment Request code not found in Test Mode.'
                : 'Could not retrieve Paystack Payment Request right now.',
          },
        };
      }

      const normalized = normalizePaystackPaymentRequest(payload.data, input, 'test');
      if (!normalized.ok) {
        return {
          status: normalized.status,
          body: { ...statusMeta, error: normalized.error, message: normalized.message },
        };
      }

      return {
        status: 200,
        body: { ...statusMeta, invoice: normalized.invoice },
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
      message: 'Provide a valid invoice access link or Paystack Payment Request code.',
    },
  };
}

export async function handlePaystackInitialize(
  rawInput: unknown,
  clientIp = 'anonymous',
  fetchImpl: typeof fetch = fetch,
  options: { requestOrigin?: string; repoOverride?: DbdRepository } = {},
): Promise<ServiceResponse> {
  const statusMeta = buildStatusMeta();
  const rate = checkRateLimit(clientIp);
  if (!rate.allowed) {
    return {
      status: 429,
      headers: { 'Retry-After': String(rate.retryAfterSec ?? 30) },
      body: { ...statusMeta, ok: false, error: 'rate_limited', message: 'Too many checkout requests. Please wait briefly.' },
    };
  }

  const supaCfg = getSupabaseEnvConfig();
  const dbRepo = options.repoOverride || (supaCfg.configured ? createSupabaseRepository(supaCfg, fetchImpl) : null);
  if (!dbRepo) {
    return {
      status: 503,
      body: { ...statusMeta, ok: false, error: 'storage_unconfigured', message: 'Invoice checkout storage is unavailable.' },
    };
  }

  const rec = rawInput && typeof rawInput === 'object' ? (rawInput as Record<string, unknown>) : {};
  const invoiceNumber = typeof rec.invoiceNumber === 'string' ? rec.invoiceNumber.trim().toUpperCase() : '';
  const token = typeof rec.token === 'string' ? rec.token.trim() : '';

  if (!invoiceNumber || !token) {
    return {
      status: 400,
      body: { ...statusMeta, ok: false, error: 'missing_invoice_token', message: 'Open a valid private invoice link to pay.' },
    };
  }

  const verifiedNum = verifyScopedInvoiceToken(token);
  if (!verifiedNum || verifiedNum !== invoiceNumber) {
    return {
      status: 403,
      body: { ...statusMeta, ok: false, error: 'invalid_scoped_token', message: 'Invoice access link is invalid.' },
    };
  }

  const dbInv = await dbRepo.getInvoiceByLookup(invoiceNumber);
  if (!dbInv || !dbInv.access_token_hash || !verifyScopedInvoiceToken(token, dbInv.access_token_hash)) {
    return {
      status: 404,
      body: { ...statusMeta, ok: false, error: 'invoice_not_found', message: 'Approved invoice not found.' },
    };
  }

  if (!dbInv.owner_approved || dbInv.status !== 'issued' || dbInv.currency !== 'NGN') {
    if (dbInv.status === 'paid' || dbInv.balance_kobo <= 0) {
      return {
        status: 409,
        body: { ...statusMeta, ok: false, error: 'invoice_already_paid', message: 'This invoice has already been paid.' },
      };
    }
    return {
      status: 409,
      body: { ...statusMeta, ok: false, error: 'invoice_not_payable', message: 'This invoice is not open for payment.' },
    };
  }

  if (dbInv.balance_kobo <= 0) {
    return {
      status: 409,
      body: { ...statusMeta, ok: false, error: 'invoice_already_paid', message: 'This invoice has already been paid.' },
    };
  }

  if (dbInv.paystack_request_code) {
    return {
      status: 409,
      body: {
        ...statusMeta,
        ok: false,
        error: 'legacy_payment_request_only',
        message: 'This invoice uses an existing Paystack Payment Request link.',
      },
    };
  }

  const keyState = getPaystackKeyState();
  if (dbInv.mode === 'live' && !keyState.liveEnabled) {
    return {
      status: 403,
      body: {
        ...statusMeta,
        ok: false,
        error: 'live_payments_disabled',
        message: 'Online payments are not yet available. Please contact Dara Digital Build.',
      },
    };
  }

  const secretKey = keyState.getKeyForMode(dbInv.mode);
  if (!secretKey) {
    return {
      status: 503,
      body: {
        ...statusMeta,
        ok: false,
        error: 'paystack_unconfigured',
        message:
          dbInv.mode === 'test'
            ? 'Paystack Test Mode is not configured on this server yet.'
            : 'Online payments are not yet available. Please contact Dara Digital Build.',
      },
    };
  }

  const client = await dbRepo.getClientById(dbInv.client_id);
  const clientEmail = extractValidSingleEmail(client?.email || '');
  if (!clientEmail) {
    return {
      status: 400,
      body: {
        ...statusMeta,
        ok: false,
        error: 'customer_email_required',
        message: 'A customer email address is required on the invoice before starting Paystack checkout. Please contact Dara Digital Build.',
      },
    };
  }

  const cleanInv = dbInv.invoice_number.replace(/[^A-Z0-9-]/gi, '').slice(-14).toUpperCase();
  const reservedRef = `DBD-TX-${cleanInv}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  const origin = resolvePublicAppBaseUrl(options.requestOrigin);
  const callbackUrl = `${origin}/?invoice=${encodeURIComponent(dbInv.invoice_number)}&token=${encodeURIComponent(token)}`;

  let reservation: Awaited<ReturnType<DbdRepository['reservePaymentAttempt']>>;
  try {
    reservation = await dbRepo.reservePaymentAttempt({
      invoiceId: dbInv.id,
      providerReference: reservedRef,
      amountKobo: dbInv.amount_due_kobo,
      mode: dbInv.mode,
      customerEmail: clientEmail,
    });
  } catch {
    return {
      status: 503,
      body: {
        ...statusMeta,
        ok: false,
        error: 'payment_reservation_unavailable',
        message: 'Checkout reservation service is temporarily unavailable. Please try again shortly.',
      },
    };
  }

  if (!reservation.ok) {
    if (reservation.action === 'already_paid' || reservation.error === 'invoice_already_paid') {
      return {
        status: 409,
        body: { ...statusMeta, ok: false, error: 'invoice_already_paid', message: 'This invoice has already been paid.' },
      };
    }
    if (reservation.action === 'pending') {
      const attemptStatus = reservation.attempt?.status;
      const errCode = reservation.error || 'attempt_in_progress';
      const msg =
        attemptStatus === 'ambiguous'
          ? 'A previous checkout initialization requires status verification or owner reconciliation before starting another attempt.'
          : attemptStatus === 'abandoned'
            ? 'Your previous checkout session requires status verification or owner reconciliation before starting another attempt.'
            : 'Checkout initialization is already in progress. Please wait briefly or check status.';
      return {
        status: 409,
        body: {
          ...statusMeta,
          ok: false,
          pending: true,
          status: 'pending',
          error: errCode,
          reference: reservation.attempt?.provider_reference || null,
          message: msg,
        },
      };
    }
    return {
      status: 409,
      body: {
        ...statusMeta,
        ok: false,
        error: reservation.error || 'invoice_not_payable',
        message: 'This invoice is not open for checkout initialization.',
      },
    };
  }

  if (reservation.action === 'reuse_initialized' && reservation.attempt) {
    const existing = reservation.attempt;
    const existingUrl = (existing.authorization_url || '').trim();
    if (
      existing.mode !== dbInv.mode ||
      existing.amount_kobo !== dbInv.amount_due_kobo ||
      !isAllowedPaystackHostedUrl(existingUrl)
    ) {
      return {
        status: 409,
        body: {
          ...statusMeta,
          ok: false,
          pending: true,
          status: 'pending',
          error: 'attempt_reconciliation_required',
          reference: existing.provider_reference,
          message: 'Existing checkout attempt does not match current invoice terms and requires owner reconciliation.',
        },
      };
    }
    return {
      status: 200,
      body: {
        ...statusMeta,
        ok: true,
        reused: true,
        mode: existing.mode,
        reference: existing.provider_reference,
        authorizationUrl: existingUrl,
        accessCode: existing.access_code || null,
      },
    };
  }

  if (!reservation.attempt || reservation.attempt.provider_reference !== reservedRef) {
    return {
      status: 500,
      body: {
        ...statusMeta,
        ok: false,
        error: 'reservation_state_invalid',
        message: 'Could not reserve a valid payment reference.',
      },
    };
  }

  const attemptId = reservation.attempt.id;

  const markAmbiguous = async (reason: string) => {
    try {
      await dbRepo.completePaymentAttemptInit({
        attemptId,
        providerReference: reservedRef,
        status: 'ambiguous',
        lastError: reason,
      });
    } catch {
      // Slot remains 'initializing' (still fails closed against duplicate attempts)
    }
  };

  try {
    const res = await fetchImpl(`${PAYSTACK_API_BASE}/transaction/initialize`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: clientEmail,
        amount: dbInv.amount_due_kobo,
        currency: 'NGN',
        reference: reservedRef,
        callback_url: callbackUrl,
        metadata: {
          invoiceId: dbInv.id,
          invoiceNumber: dbInv.invoice_number,
          quoteRef: dbInv.quote_ref,
          mode: dbInv.mode,
        },
      }),
    });

    const payload = (await res.json().catch(() => null)) as {
      status?: boolean;
      message?: string;
      data?: {
        authorization_url?: string;
        access_code?: string;
        reference?: string;
      };
    } | null;

    const authUrl = String(payload?.data?.authorization_url || '').trim();
    const returnedRef = String(payload?.data?.reference || '').trim();
    const msgLower = String(payload?.message || '').toLowerCase();

    const isDefinitePreCreationRejection =
      res.status >= 400 &&
      res.status < 500 &&
      res.status !== 408 &&
      res.status !== 429 &&
      payload?.status === false &&
      !payload.data?.reference &&
      !payload.data?.authorization_url &&
      !msgLower.includes('duplicate');

    if (isDefinitePreCreationRejection) {
      await dbRepo.completePaymentAttemptInit({
        attemptId,
        providerReference: reservedRef,
        status: 'failed',
        lastError: payload?.message || `HTTP ${res.status}`,
      });
      return {
        status: 502,
        body: {
          ...statusMeta,
          ok: false,
          error: 'paystack_initialize_failed',
          message: payload?.message || 'Unable to initialize Paystack checkout right now. Please try again.',
        },
      };
    }

    if (!res.ok || !payload?.status) {
      await markAmbiguous(payload?.message || `Paystack initialize HTTP ${res.status}`);
      return {
        status: 502,
        body: {
          ...statusMeta,
          ok: false,
          pending: true,
          status: 'pending',
          error: 'paystack_initialize_ambiguous',
          reference: reservedRef,
          message: 'Checkout initialization status could not be confirmed and is paused pending reconciliation.',
        },
      };
    }

    if (!returnedRef || returnedRef !== reservedRef) {
      await markAmbiguous(`Returned reference (${returnedRef || 'empty'}) did not match reserved (${reservedRef})`);
      return {
        status: 502,
        body: {
          ...statusMeta,
          ok: false,
          pending: true,
          status: 'pending',
          error: 'returned_reference_mismatch',
          reference: reservedRef,
          message: 'Checkout provider returned an unexpected reference. Initialization paused pending reconciliation.',
        },
      };
    }

    if (!authUrl || !isAllowedPaystackHostedUrl(authUrl)) {
      await markAmbiguous('Missing or non-allowlisted authorization_url');
      return {
        status: 502,
        body: {
          ...statusMeta,
          ok: false,
          pending: true,
          status: 'pending',
          error: 'paystack_initialize_ambiguous',
          reference: reservedRef,
          message: 'Checkout provider returned an unexpected redirect URL. Initialization paused pending reconciliation.',
        },
      };
    }

    const completed = await dbRepo.completePaymentAttemptInit({
      attemptId,
      providerReference: reservedRef,
      status: 'initialized',
      accessCode: payload.data?.access_code ? String(payload.data.access_code) : null,
      authorizationUrl: authUrl,
    });

    if (!completed.ok) {
      await markAmbiguous(completed.error || 'complete_init_failed');
      return {
        status: 502,
        body: {
          ...statusMeta,
          ok: false,
          pending: true,
          status: 'pending',
          error: 'paystack_initialize_ambiguous',
          reference: reservedRef,
          message: 'Checkout state could not be finalized and is paused pending reconciliation.',
        },
      };
    }

    try {
      await dbRepo.recordActivity({
        actor_email: 'customer-checkout',
        action: 'payment.initialized',
        entity_type: 'invoice',
        entity_id: dbInv.invoice_number,
        summary: `Initialized Paystack ${dbInv.mode} checkout (${reservedRef}) for ${dbInv.invoice_number}`,
      });
    } catch {
      // Non-blocking audit log
    }

    return {
      status: 200,
      body: {
        ...statusMeta,
        ok: true,
        mode: dbInv.mode,
        reference: reservedRef,
        authorizationUrl: authUrl,
        accessCode: payload.data?.access_code || null,
      },
    };
  } catch {
    await markAmbiguous('Network timeout or connection error contacting Paystack');
    return {
      status: 502,
      body: {
        ...statusMeta,
        ok: false,
        pending: true,
        status: 'pending',
        error: 'paystack_initialize_ambiguous',
        reference: reservedRef,
        message: 'Checkout initialization timed out and is paused pending reconciliation.',
      },
    };
  }
}

export async function handlePaystackVerify(
  rawInput: unknown,
  clientIp = 'anonymous',
  fetchImpl: typeof fetch = fetch,
  options: {
    repoOverride?: DbdRepository;
    transporterOverride?: MailTransporterLike;
    smtpConfigOverride?: SmtpConfigState;
    requestOrigin?: string;
  } = {},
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

  let requestCode = '';
  let reference = '';
  let invoiceNumber = '';
  let token = '';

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
    token = typeof rec.token === 'string' ? rec.token.trim() : '';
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

  const keyState = getPaystackKeyState();

  // Check scoped durable DB invoice path
  const scopedInvoice =
    dbRepo && token && invoiceNumber
      ? await dbRepo.getInvoiceByLookup(invoiceNumber)
      : dbRepo && requestCode
        ? await dbRepo.getInvoiceByLookup(requestCode)
        : null;

  if (token || scopedInvoice) {
    if (
      !dbRepo ||
      !scopedInvoice ||
      !scopedInvoice.access_token_hash ||
      !scopedInvoice.owner_approved ||
      ['draft', 'void'].includes(scopedInvoice.status) ||
      scopedInvoice.invoice_number !== invoiceNumber ||
      verifyScopedInvoiceToken(token, scopedInvoice.access_token_hash) !== invoiceNumber
    ) {
      return {
        status: 403,
        body: { ...statusMeta, verified: false, receiptReady: false, message: 'Open a valid private invoice link.' },
      };
    }

    if (scopedInvoice.mode === 'live' && !keyState.liveEnabled) {
      return {
        status: 403,
        body: {
          ...statusMeta,
          verified: false,
          receiptReady: false,
          error: 'live_payments_disabled',
          message: 'Online payments are not yet available. Please contact Dara Digital Build.',
        },
      };
    }

    const secretKey = keyState.getKeyForMode(scopedInvoice.mode);
    if (!secretKey) {
      return {
        status: 503,
        body: {
          ...statusMeta,
          verified: false,
          receiptReady: false,
          error: 'paystack_unconfigured',
          message: 'Payment verification is unavailable until Paystack credentials are configured.',
        },
      };
    }

    // Return already-settled DB invoice ONLY if no conflicting distinct reference was supplied
    if (scopedInvoice.status === 'paid') {
      const [items, client, receipt] = await Promise.all([
        dbRepo.listInvoiceItems(scopedInvoice.id),
        dbRepo.getClientById(scopedInvoice.client_id),
        dbRepo.getReceiptByInvoiceId(scopedInvoice.id),
      ]);
      const settledRef = receipt?.snapshot?.providerReference
        ? String(receipt.snapshot.providerReference)
        : '';
      const isDifferentReference = Boolean(reference && settledRef && reference !== settledRef);
      if (receipt && !isDifferentReference) {
        const txRef = settledRef || scopedInvoice.paystack_request_code || scopedInvoice.invoice_number;
        const emailOutcome = await deliverReceiptEmailWithOutbox(dbRepo, {
          invoice: scopedInvoice,
          items,
          client,
          receipt,
          receiptNumber: receipt.receipt_number,
          transactionRef: txRef,
          verifiedAt: receipt.issued_at,
          scopedToken: token,
          requestOrigin: options.requestOrigin,
          actorEmail: 'customer-verify',
          transporterOverride: options.transporterOverride,
          smtpConfigOverride: options.smtpConfigOverride,
        });
        const mapped = await buildHydratedScopedInvoice(dbRepo, scopedInvoice, keyState);
        return {
          status: 200,
          body: {
            ...statusMeta,
            verified: true,
            receiptReady: true,
            alreadyVerified: true,
            status: 'paid',
            invoice: mapped,
            receiptEmailStatus: emailOutcome.deliveryStatus,
            message: 'Invoice payment is verified.',
          },
        };
      }
    }

    // Verify by stored Checkout Attempt reference OR isolated legacy PRQ code
    try {
      if (reference) {
        const attempt = await dbRepo.getPaymentAttemptByReference(reference);
        if (!attempt) {
          return {
            status: 409,
            body: {
              ...statusMeta,
              verified: false,
              receiptReady: false,
              error: 'attempt_binding_required',
              message: 'Transaction reference is not registered to a server-reserved checkout attempt.',
            },
          };
        }
        if (
          attempt.invoice_id !== scopedInvoice.id ||
          attempt.mode !== scopedInvoice.mode ||
          attempt.currency !== 'NGN' ||
          attempt.amount_kobo !== scopedInvoice.amount_due_kobo ||
          attempt.provider_reference !== reference
        ) {
          return {
            status: 409,
            body: {
              ...statusMeta,
              verified: false,
              receiptReady: false,
              error: 'invoice_binding_mismatch',
              message: 'Transaction reference belongs to a different invoice, mode, or amount.',
            },
          };
        }

        const txRes = await fetchImpl(`${PAYSTACK_API_BASE}/transaction/verify/${encodeURIComponent(reference)}`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${secretKey}` },
        });
        const txJson = (await txRes.json().catch(() => null)) as {
          status?: boolean;
          data?: {
            domain?: string;
            status?: string;
            reference?: string;
            amount?: number;
            currency?: string;
            gateway_response?: string;
            paid_at?: string;
            metadata?: Record<string, unknown> | null;
          };
        } | null;

        if (!txRes.ok || !txJson?.status || !txJson.data) {
          return {
            status: txRes.status === 404 ? 404 : 502,
            body: {
              ...statusMeta,
              verified: false,
              receiptReady: false,
              error: 'transaction_verify_failed',
              message: 'Could not verify transaction reference with Paystack.',
            },
          };
        }

        const txData = txJson.data;
        const txDomain = String(txData.domain || '').toLowerCase();
        if (txDomain !== scopedInvoice.mode) {
          return {
            status: 403,
            body: {
              ...statusMeta,
              verified: false,
              receiptReady: false,
              error: 'mode_mismatch',
              message: 'Transaction mode does not match invoice mode.',
            },
          };
        }
        if (txData.reference !== attempt.provider_reference) {
          return {
            status: 409,
            body: { ...statusMeta, verified: false, receiptReady: false, error: 'reference_mismatch', message: 'Transaction reference mismatch.' },
          };
        }
        if (String(txData.currency || '').toUpperCase() !== 'NGN') {
          return {
            status: 409,
            body: { ...statusMeta, verified: false, receiptReady: false, error: 'currency_mismatch', message: 'Transaction currency is not NGN.' },
          };
        }
        if (Number(txData.amount) !== attempt.amount_kobo || Number(txData.amount) !== scopedInvoice.amount_due_kobo) {
          return {
            status: 409,
            body: { ...statusMeta, verified: false, receiptReady: false, error: 'amount_mismatch', message: 'Transaction amount did not match the approved invoice.' },
          };
        }

        const meta = (txData.metadata && typeof txData.metadata === 'object' ? txData.metadata : {}) as Record<string, unknown>;
        const metaInvId = typeof meta.invoiceId === 'string' ? meta.invoiceId.trim() : '';
        const metaInvNum = typeof meta.invoiceNumber === 'string' ? meta.invoiceNumber.trim().toUpperCase() : '';
        const metaMode = typeof meta.mode === 'string' ? meta.mode.trim().toLowerCase() : '';
        if (metaInvId && metaInvId !== scopedInvoice.id) {
          return {
            status: 409,
            body: { ...statusMeta, verified: false, receiptReady: false, error: 'invoice_binding_mismatch', message: 'Transaction metadata invoice ID mismatch.' },
          };
        }
        if (metaInvNum && metaInvNum !== scopedInvoice.invoice_number) {
          return {
            status: 409,
            body: { ...statusMeta, verified: false, receiptReady: false, error: 'invoice_binding_mismatch', message: 'Transaction metadata invoice number mismatch.' },
          };
        }
        if (metaMode && metaMode !== scopedInvoice.mode) {
          return {
            status: 403,
            body: { ...statusMeta, verified: false, receiptReady: false, error: 'mode_mismatch', message: 'Transaction metadata mode mismatch.' },
          };
        }

        const remoteStatus = String(txData.status || '').toLowerCase();
        if (remoteStatus === 'success') {
          const verifiedAt = txData.paid_at || new Date().toISOString();
          const receiptNumber = generateReceiptNumber(scopedInvoice.invoice_number, reference);
          const settlement = await dbRepo.settlePaystackInvoice({
            eventKey: `verify:tx:${scopedInvoice.invoice_number}:${reference}`,
            invoiceId: scopedInvoice.id,
            providerReference: reference,
            requestCode: scopedInvoice.paystack_request_code,
            amountKobo: scopedInvoice.amount_due_kobo,
            mode: scopedInvoice.mode,
            verificationSource: 'paystack_transaction_verify',
            gatewayResponse: txData.gateway_response || 'Paid (Paystack Verified)',
            verifiedAt,
            receiptNumber,
            receiptSnapshot: {
              receiptNumber,
              invoiceNumber: scopedInvoice.invoice_number,
              quoteRef: scopedInvoice.quote_ref,
              providerReference: reference,
              amountDueKobo: scopedInvoice.amount_due_kobo,
              verifiedAt,
              mode: scopedInvoice.mode,
            },
          });

          if (!settlement.ok) {
            return {
              status: 409,
              body: {
                ...statusMeta,
                verified: false,
                receiptReady: false,
                duplicateCharge: Boolean(settlement.duplicateCharge),
                error: settlement.error || 'settlement_conflict',
                message:
                  settlement.error === 'duplicate_payment_requires_reconciliation'
                    ? 'A distinct payment was already recorded for this invoice and has been flagged for owner reconciliation.'
                    : settlement.error === 'reference_belongs_to_another_invoice'
                      ? 'Transaction reference belongs to another invoice.'
                      : 'Verified transaction conflicted with stored invoice terms.',
              },
            };
          }

          const [freshInv, items, client, receipt] = await Promise.all([
            dbRepo.getInvoiceById(scopedInvoice.id),
            dbRepo.listInvoiceItems(scopedInvoice.id),
            dbRepo.getClientById(scopedInvoice.client_id),
            dbRepo.getReceiptByInvoiceId(scopedInvoice.id),
          ]);
          const invForEmail = freshInv || scopedInvoice;
          const finalReceiptNo = receipt?.receipt_number || settlement.receiptNumber || receiptNumber;
          const emailOutcome = await deliverReceiptEmailWithOutbox(dbRepo, {
            invoice: invForEmail,
            items,
            client,
            receipt,
            receiptNumber: finalReceiptNo,
            transactionRef: reference,
            verifiedAt,
            verificationSource: 'paystack_transaction_verify',
            scopedToken: token,
            requestOrigin: options.requestOrigin,
            actorEmail: 'customer-verify',
            transporterOverride: options.transporterOverride,
            smtpConfigOverride: options.smtpConfigOverride,
          });
          const mapped = await buildHydratedScopedInvoice(dbRepo, invForEmail, keyState);

          return {
            status: 200,
            body: {
              ...statusMeta,
              verified: true,
              receiptReady: true,
              alreadyVerified: Boolean(settlement.deduplicated),
              status: 'paid',
              invoice: mapped,
              receiptEmailStatus: emailOutcome.deliveryStatus,
              message:
                scopedInvoice.mode === 'test'
                  ? 'Paystack Test Payment verified against invoice record. No real charge occurred.'
                  : 'Payment verified and receipt issued.',
            },
          };
        }

        if (remoteStatus === 'abandoned') {
          await dbRepo.updatePaymentAttemptStatus(reference, 'abandoned');
          const mapped = await buildHydratedScopedInvoice(dbRepo, scopedInvoice, keyState);
          mapped.status = 'abandoned';
          return {
            status: 200,
            body: {
              ...statusMeta,
              verified: false,
              receiptReady: false,
              status: 'abandoned',
              invoice: mapped,
              message: 'Checkout was not completed and remains held pending verification or owner reconciliation.',
            },
          };
        }
        if (remoteStatus === 'failed' || remoteStatus === 'cancelled') {
          await dbRepo.updatePaymentAttemptStatus(reference, remoteStatus === 'cancelled' ? 'cancelled' : 'failed');
          const mapped = await buildHydratedScopedInvoice(dbRepo, scopedInvoice, keyState);
          mapped.status = 'failed';
          return {
            status: 200,
            body: {
              ...statusMeta,
              verified: false,
              receiptReady: false,
              status: 'failed',
              invoice: mapped,
              message: txData.gateway_response
                ? `Payment did not succeed (${txData.gateway_response}). You may retry checkout.`
                : 'Payment did not succeed. You may retry checkout.',
            },
          };
        }

        const mapped = await buildHydratedScopedInvoice(dbRepo, scopedInvoice, keyState);
        return {
          status: 200,
          body: {
            ...statusMeta,
            verified: false,
            receiptReady: false,
            status: 'pending',
            invoice: mapped,
            message: 'Payment is still pending confirmation from Paystack.',
          },
        };
      }

      // Isolated Legacy PRQ verification (disabled for all new checkout invoices)
      const attempts = await dbRepo.listPaymentAttemptsByInvoiceId(scopedInvoice.id);
      const targetPrq = requestCode || scopedInvoice.paystack_request_code || '';
      if (!scopedInvoice.paystack_request_code || attempts.length > 0 || targetPrq !== scopedInvoice.paystack_request_code) {
        return {
          status: 400,
          body: {
            ...statusMeta,
            verified: false,
            receiptReady: false,
            error: 'missing_payment_reference',
            message: 'Start Paystack checkout or provide your bound transaction reference before verifying.',
          },
        };
      }

      const prRes = await fetchImpl(`${PAYSTACK_API_BASE}/paymentrequest/verify/${encodeURIComponent(targetPrq)}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${secretKey}` },
      });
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
            message: 'Unable to verify Paystack Payment Request right now.',
          },
        };
      }

      const prData = prJson.data;
      const prDomain = String(prData.domain || '').toLowerCase();
      if (
        (prDomain && prDomain !== scopedInvoice.mode) ||
        prData.request_code !== scopedInvoice.paystack_request_code ||
        Math.round(Number(prData.amount) || 0) !== scopedInvoice.amount_due_kobo ||
        String(prData.currency || '').toUpperCase() !== 'NGN'
      ) {
        return {
          status: 409,
          body: { ...statusMeta, verified: false, receiptReady: false, message: 'Payment does not match the issued invoice.' },
        };
      }

      const prPaid = Boolean(prData.paid === true || String(prData.status || '').toLowerCase() === 'success');
      if (prPaid) {
        const txRef = prData.offline_reference ? String(prData.offline_reference) : targetPrq;
        const verifiedAt = prData.paid_at || new Date().toISOString();
        const receiptNumber = generateReceiptNumber(scopedInvoice.invoice_number, txRef);

        const settlement = await dbRepo.settlePaystackInvoice({
          eventKey: `verify:prq:${targetPrq}:${txRef}`,
          invoiceId: scopedInvoice.id,
          providerReference: txRef,
          requestCode: targetPrq,
          amountKobo: scopedInvoice.amount_due_kobo,
          mode: scopedInvoice.mode,
          verificationSource: 'paystack_paymentrequest_verify',
          gatewayResponse: 'Paid (Paystack Payment Request)',
          verifiedAt,
          receiptNumber,
          receiptSnapshot: {
            receiptNumber,
            invoiceNumber: scopedInvoice.invoice_number,
            quoteRef: scopedInvoice.quote_ref,
            providerReference: txRef,
            amountDueKobo: scopedInvoice.amount_due_kobo,
            verifiedAt,
            mode: scopedInvoice.mode,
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
              message: 'Verified payment conflicted with stored invoice terms.',
            },
          };
        }

        const [freshInv, items, client, receipt] = await Promise.all([
          dbRepo.getInvoiceById(scopedInvoice.id),
          dbRepo.listInvoiceItems(scopedInvoice.id),
          dbRepo.getClientById(scopedInvoice.client_id),
          dbRepo.getReceiptByInvoiceId(scopedInvoice.id),
        ]);
        const invForEmail = freshInv || scopedInvoice;
        const finalReceiptNo = receipt?.receipt_number || settlement.receiptNumber || receiptNumber;
        const emailOutcome = await deliverReceiptEmailWithOutbox(dbRepo, {
          invoice: invForEmail,
          items,
          client,
          receipt,
          receiptNumber: finalReceiptNo,
          transactionRef: txRef,
          verifiedAt,
          verificationSource: 'paystack_paymentrequest_verify',
          scopedToken: token,
          requestOrigin: options.requestOrigin,
          actorEmail: 'customer-verify',
          transporterOverride: options.transporterOverride,
          smtpConfigOverride: options.smtpConfigOverride,
        });
        const mapped = await buildHydratedScopedInvoice(dbRepo, invForEmail, keyState);

        return {
          status: 200,
          body: {
            ...statusMeta,
            verified: true,
            receiptReady: true,
            alreadyVerified: Boolean(settlement.deduplicated),
            status: 'paid',
            invoice: mapped,
            receiptEmailStatus: emailOutcome.deliveryStatus,
            message:
              scopedInvoice.mode === 'test'
                ? 'Paystack Test Payment verified against invoice record. No real charge occurred.'
                : 'Payment verified and receipt issued.',
          },
        };
      }

      const mapped = await buildHydratedScopedInvoice(dbRepo, scopedInvoice, keyState);
      return {
        status: 200,
        body: {
          ...statusMeta,
          verified: false,
          receiptReady: false,
          status: 'pending',
          invoice: mapped,
          message: 'Invoice payment is still pending confirmation from Paystack.',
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
          message: 'Network error verifying invoice with Paystack.',
        },
      };
    }
  }

  // Unscoped Static Sandbox Demo & Standalone Test PRQ Preview ONLY (disabled for DB/new invoices & references)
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

  if (reference || !requestCode) {
    return {
      status: 403,
      body: {
        ...statusMeta,
        verified: false,
        receiptReady: false,
        error: 'scoped_token_required',
        message: 'Transaction verification requires a valid private invoice access link.',
      },
    };
  }

  const testSecret = keyState.getKeyForMode('test');
  if (!testSecret) {
    return {
      status: 503,
      body: {
        ...statusMeta,
        verified: false,
        receiptReady: false,
        error: 'paystack_test_unconfigured',
        message: 'Paystack Test verification is disabled until PAYSTACK_SECRET_KEY (sk_test_...) is configured.',
      },
    };
  }

  try {
    const prRes = await fetchImpl(`${PAYSTACK_API_BASE}/paymentrequest/verify/${encodeURIComponent(requestCode)}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${testSecret}` },
    });
    const prJson = (await prRes.json().catch(() => null)) as { status?: boolean; data?: PaystackPaymentRequestData } | null;
    if (!prRes.ok || !prJson?.status || !prJson.data) {
      return {
        status: prRes.status === 404 ? 404 : 502,
        body: { ...statusMeta, verified: false, receiptReady: false, error: 'paystack_verify_failed', message: 'Unable to verify Paystack Payment Request.' },
      };
    }
    const normalized = normalizePaystackPaymentRequest(prJson.data, requestCode, 'test');
    if (!normalized.ok) {
      return {
        status: normalized.status,
        body: { ...statusMeta, verified: false, receiptReady: false, error: normalized.error, message: normalized.message },
      };
    }
    const invoice = normalized.invoice;
    const prSuccess = Boolean(prJson.data.paid === true || String(prJson.data.status || '').toLowerCase() === 'success');
    if (prSuccess) {
      const txRef = prJson.data.offline_reference ? String(prJson.data.offline_reference) : invoice.requestCode || invoice.invoiceNumber;
      const receiptNumber = generateReceiptNumber(invoice.invoiceNumber, txRef);
      const verifiedAt = prJson.data.paid_at || new Date().toISOString();
      invoice.status = 'paid';
      invoice.amountPaidKobo = invoice.amountDueKobo;
      invoice.balanceKobo = 0;
      invoice.receiptReady = true;
      invoice.receiptNumber = receiptNumber;
      invoice.transactionRef = txRef;
      invoice.verifiedAt = verifiedAt;
      invoice.gatewayResponse = 'Paid (Paystack Test)';
      return {
        status: 200,
        body: {
          ...statusMeta,
          verified: true,
          receiptReady: true,
          alreadyVerified: false,
          status: 'paid',
          invoice,
          message: 'Paystack Test Payment Request verified. No real charge occurred.',
        },
      };
    }
    return {
      status: 200,
      body: {
        ...statusMeta,
        verified: false,
        receiptReady: false,
        status: 'pending',
        invoice,
        message: 'Payment request is still pending confirmation from Paystack.',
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
        message: 'Network error verifying invoice with Paystack.',
      },
    };
  }
}

function verifyHmacSha512(rawBody: Buffer, sigHex: string, secret: string): boolean {
  const computedHex = crypto.createHmac('sha512', secret).update(rawBody).digest('hex');
  const expectedBuf = Buffer.from(computedHex, 'hex');
  const providedBuf = Buffer.from(sigHex, 'hex');
  return expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export async function handlePaystackWebhook(
  rawBody: Buffer,
  signatureHeader: string | string[] | undefined,
  options: {
    repoOverride?: DbdRepository;
    transporterOverride?: MailTransporterLike;
    smtpConfigOverride?: SmtpConfigState;
    requestOrigin?: string;
  } = {},
): Promise<ServiceResponse> {
  const keyState = getPaystackKeyState();
  if (!keyState.testSecretKey && !keyState.liveSecretKey) {
    return {
      status: 503,
      body: { error: 'webhook_unavailable', message: 'Paystack webhook verifier unavailable.' },
    };
  }

  const sig = (Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader || '').trim();
  if (!/^[0-9a-f]{128}$/i.test(sig) || !Buffer.isBuffer(rawBody) || rawBody.length === 0) {
    return { status: 401, body: { error: 'invalid_signature' } };
  }

  let webhookMode: PaystackMode | null = null;
  if (keyState.testSecretKey && verifyHmacSha512(rawBody, sig, keyState.testSecretKey)) {
    webhookMode = 'test';
  } else if (keyState.liveEnabled && keyState.liveSecretKey && verifyHmacSha512(rawBody, sig, keyState.liveSecretKey)) {
    webhookMode = 'live';
  }

  if (!webhookMode) {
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
  const eventDomain = String(data?.domain || '').toLowerCase();
  if (!data || eventDomain !== webhookMode) {
    return { status: 200, body: { received: true, ignored: 'domain_mode_mismatch' } };
  }

  const supaCfg = getSupabaseEnvConfig();
  const dbRepo = options.repoOverride || (supaCfg.configured ? createSupabaseRepository(supaCfg) : null);
  if (!dbRepo) {
    return { status: 503, body: { error: 'storage_unconfigured', message: 'Payment ledger unavailable.' } };
  }

  const identifier = String(data.request_code || data.reference || '');
  const eventKey = `${webhookMode}:${eventName}:${String(data.id || '')}:${identifier}`;

  if (eventName === 'paymentrequest.success') {
    // Strictly isolated legacy PRQ webhook: ONLY matches an existing DB invoice with explicit paystack_request_code and zero checkout attempts
    const prqCode = String(data.request_code || '').trim();
    if (!PRQ_CODE_RE.test(prqCode)) {
      return { status: 200, body: { received: true, ignored: 'invalid_legacy_prq', mode: webhookMode, event: eventName } };
    }
    const normalized = normalizePaystackPaymentRequest(data, prqCode, webhookMode);
    if (normalized.ok && (data.paid === true || String(data.status || '').toLowerCase() === 'success')) {
      const dbInv = await dbRepo.getInvoiceByLookup(prqCode);
      if (!dbInv || dbInv.paystack_request_code !== prqCode || !dbInv.owner_approved) {
        return { status: 200, body: { received: true, ignored: 'legacy_prq_not_bound', mode: webhookMode, event: eventName } };
      }
      const attempts = await dbRepo.listPaymentAttemptsByInvoiceId(dbInv.id);
      if (attempts.length > 0) {
        return { status: 200, body: { received: true, ignored: 'legacy_path_disabled_for_checkout_invoice', mode: webhookMode, event: eventName } };
      }
      if (dbInv.mode !== webhookMode) {
        return { status: 200, body: { received: true, ignored: 'mode_mismatch', mode: webhookMode, event: eventName } };
      }
      const inv = normalized.invoice;
      if (dbInv.currency !== 'NGN' || dbInv.amount_due_kobo !== inv.amountDueKobo) {
        return { status: 200, body: { received: true, ignored: 'amount_or_currency_mismatch', mode: webhookMode, event: eventName } };
      }

      const txRef = String(data.offline_reference || data.reference || prqCode);
      const receiptNumber = generateReceiptNumber(dbInv.invoice_number, txRef);
      const verifiedAt = data.paid_at || new Date().toISOString();
      const settled = await dbRepo.settlePaystackInvoice({
        eventKey,
        invoiceId: dbInv.id,
        providerReference: txRef,
        requestCode: prqCode,
        amountKobo: dbInv.amount_due_kobo,
        mode: webhookMode,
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
          mode: webhookMode,
        },
      });

      if (!settled.ok) {
        return {
          status: 200,
          body: {
            received: true,
            ignored: settled.error || 'settlement_conflict',
            duplicateCharge: Boolean(settled.duplicateCharge),
            mode: webhookMode,
            event: eventName,
          },
        };
      }

      const [items, client, receipt] = await Promise.all([
        dbRepo.listInvoiceItems(dbInv.id),
        dbRepo.getClientById(dbInv.client_id),
        dbRepo.getReceiptByInvoiceId(dbInv.id),
      ]);
      const scoped = issueScopedInvoiceToken(dbInv.invoice_number);
      await deliverReceiptEmailWithOutbox(dbRepo, {
        invoice: dbInv,
        items,
        client,
        receipt,
        receiptNumber: receipt?.receipt_number || settled.receiptNumber || receiptNumber,
        transactionRef: txRef,
        verifiedAt,
        verificationSource: 'paystack_webhook_paymentrequest_success',
        scopedToken: dbInv.access_token_hash ? scoped.token : null,
        requestOrigin: options.requestOrigin,
        actorEmail: 'paystack-webhook',
        transporterOverride: options.transporterOverride,
        smtpConfigOverride: options.smtpConfigOverride,
      });

      return {
        status: 200,
        body: { received: true, deduplicated: Boolean(settled.deduplicated), mode: webhookMode, event: eventName },
      };
    }
  } else if (eventName === 'charge.success' && String(data.status || '').toLowerCase() === 'success') {
    const meta = (data.metadata && typeof data.metadata === 'object' ? data.metadata : {}) as Record<string, unknown>;
    const txRef = String(data.reference || '').trim();
    const verifiedAt = data.paid_at || new Date().toISOString();

    if (!txRef) {
      return { status: 200, body: { received: true, ignored: 'missing_reference', mode: webhookMode, event: eventName } };
    }

    // Require stored checkout attempt binding; reject metadata-only fallback
    const attempt = await dbRepo.getPaymentAttemptByReference(txRef);
    if (!attempt) {
      return {
        status: 200,
        body: { received: true, ignored: 'unregistered_attempt_reference', mode: webhookMode, event: eventName },
      };
    }

    const dbInv = await dbRepo.getInvoiceById(attempt.invoice_id);
    if (!dbInv || !dbInv.owner_approved || ['draft', 'void', 'refunded', 'mismatch'].includes(dbInv.status)) {
      return {
        status: 200,
        body: { received: true, ignored: 'invoice_not_payable', mode: webhookMode, event: eventName },
      };
    }

    if (attempt.mode !== webhookMode || dbInv.mode !== webhookMode) {
      return { status: 200, body: { received: true, ignored: 'mode_mismatch', mode: webhookMode, event: eventName } };
    }

    const metaInvId = typeof meta.invoiceId === 'string' ? meta.invoiceId.trim() : '';
    const metaInvNum = typeof meta.invoiceNumber === 'string' ? meta.invoiceNumber.trim().toUpperCase() : '';
    const metaMode = typeof meta.mode === 'string' ? meta.mode.trim().toLowerCase() : '';
    if (
      (metaInvId && metaInvId !== dbInv.id) ||
      (metaInvNum && metaInvNum !== dbInv.invoice_number) ||
      (metaMode && metaMode !== webhookMode)
    ) {
      return {
        status: 200,
        body: { received: true, ignored: 'invoice_binding_mismatch', mode: webhookMode, event: eventName },
      };
    }

    if (
      dbInv.currency !== 'NGN' ||
      attempt.currency !== 'NGN' ||
      String(data.currency || '').toUpperCase() !== 'NGN' ||
      Number(data.amount) !== attempt.amount_kobo ||
      Number(data.amount) !== dbInv.amount_due_kobo
    ) {
      return { status: 200, body: { received: true, ignored: 'amount_or_currency_mismatch', mode: webhookMode, event: eventName } };
    }

    const receiptNumber = generateReceiptNumber(dbInv.invoice_number, txRef);
    const settled = await dbRepo.settlePaystackInvoice({
      eventKey,
      invoiceId: dbInv.id,
      providerReference: txRef,
      requestCode: dbInv.paystack_request_code,
      amountKobo: dbInv.amount_due_kobo,
      mode: webhookMode,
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
        mode: webhookMode,
      },
    });

    if (!settled.ok) {
      return {
        status: 200,
        body: {
          received: true,
          ignored: settled.error || 'settlement_conflict',
          duplicateCharge: Boolean(settled.duplicateCharge),
          mode: webhookMode,
          event: eventName,
        },
      };
    }

    const [items, client, receipt] = await Promise.all([
      dbRepo.listInvoiceItems(dbInv.id),
      dbRepo.getClientById(dbInv.client_id),
      dbRepo.getReceiptByInvoiceId(dbInv.id),
    ]);
    const scoped = issueScopedInvoiceToken(dbInv.invoice_number);
    await deliverReceiptEmailWithOutbox(dbRepo, {
      invoice: dbInv,
      items,
      client,
      receipt,
      receiptNumber: receipt?.receipt_number || settled.receiptNumber || receiptNumber,
      transactionRef: txRef,
      verifiedAt,
      verificationSource: 'paystack_webhook_charge_success',
      scopedToken: dbInv.access_token_hash ? scoped.token : null,
      requestOrigin: options.requestOrigin,
      actorEmail: 'paystack-webhook',
      transporterOverride: options.transporterOverride,
      smtpConfigOverride: options.smtpConfigOverride,
    });

    if (settled.deduplicated) {
      return { status: 200, body: { received: true, deduplicated: true, mode: webhookMode, event: eventName } };
    }
  }

  return { status: 200, body: { received: true, deduplicated: false, mode: webhookMode, event: eventName } };
}

export function _resetPaystackTestMemoryForVerification(): void {
  liveTestInvoicesByKey.clear();
  settledReceiptByInvoice.clear();
  processedWebhookEvents.clear();
  rateStore.clear();
}
