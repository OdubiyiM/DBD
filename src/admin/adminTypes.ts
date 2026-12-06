export type AdminSection =
  | 'overview'
  | 'inquiries'
  | 'projects'
  | 'invoices'
  | 'payments'
  | 'activity'
  | 'settings';

export type DateRangeKey = '7d' | '30d' | '90d' | 'all';

export interface AuthReadinessStatus {
  supabaseConfigured: boolean;
  ownerAuthConfigured: boolean;
  paystackMode: 'test' | 'live';
  paystackTestConfigured: boolean;
  paystackLiveConfigured?: boolean;
  paystackLiveEnabled: boolean;
  geminiConfigured: boolean;
}

export interface InquiryNotificationSummary {
  status: 'sending' | 'sent' | 'failed';
  ambiguousDelivery: boolean;
  attempts: number;
  lastError: string | null;
  sentAt: string | null;
}

export interface BillingOutboxSummary {
  status: 'sending' | 'sent' | 'failed';
  ambiguousDelivery: boolean;
  recipientEmail: string;
  lastError: string | null;
  sentAt: string | null;
  attempts: number;
}

export interface AdminInquiry {
  id: string;
  reference: string;
  source: 'website_form' | 'owner_manual' | 'whatsapp_note' | 'other';
  status: 'new' | 'contacted' | 'qualified' | 'converted' | 'closed';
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
  convertedProject?: AdminProject | null;
  convertedClient?: AdminClient | null;
  notification?: InquiryNotificationSummary | null;
}

export interface AdminClient {
  id: string;
  business_name: string;
  contact_name: string;
  email: string | null;
  phone: string | null;
  notes: string;
}

export interface AdminProject {
  id: string;
  reference: string;
  inquiry_id: string | null;
  client_id: string;
  title: string;
  stage: 'agreed' | 'in_progress' | 'review' | 'completed' | 'on_hold' | 'cancelled';
  approved_quote_kobo: number;
  currency: 'NGN';
  scope_summary: string;
  next_action: string;
  due_date: string | null;
  mode: 'test' | 'live';
  created_at: string;
  updated_at: string;
  client?: AdminClient | null;
  invoiceCount?: number;
}

export interface AdminInvoiceItem {
  id: string;
  invoice_id: string;
  sort_order: number;
  name: string;
  description: string;
  quantity: number;
  unit_amount_kobo: number;
  line_total_kobo: number;
}

export interface AdminReceipt {
  id: string;
  receipt_number: string;
  invoice_id: string;
  payment_id: string;
  mode: 'test' | 'live';
  issued_at: string;
  snapshot: Record<string, unknown>;
}

export interface AdminInvoice {
  id: string;
  invoice_number: string;
  project_id: string | null;
  client_id: string;
  quote_ref: string;
  payment_stage: 'deposit' | 'balance' | 'full' | 'other';
  stage_label: string;
  currency: 'NGN';
  amount_due_kobo: number;
  amount_paid_kobo: number;
  balance_kobo: number;
  status: 'draft' | 'issued' | 'paid' | 'void' | 'failed' | 'abandoned' | 'overdue' | 'refunded' | 'mismatch';
  owner_approved: boolean;
  frozen_at: string | null;
  issued_at: string | null;
  due_date: string | null;
  paystack_request_code: string | null;
  hosted_invoice_url: string | null;
  mode: 'test' | 'live';
  note: string;
  created_at: string;
  clientName?: string;
  receiptNumber?: string | null;
  items?: AdminInvoiceItem[];
  client?: AdminClient | null;
  project?: AdminProject | null;
  receipt?: AdminReceipt | null;
  emailOutbox?: {
    invoice: BillingOutboxSummary | null;
    receipt: BillingOutboxSummary | null;
  };
}

export interface AdminPayment {
  id: string;
  invoice_id: string;
  provider: string;
  provider_reference: string;
  request_code: string | null;
  status: 'pending' | 'succeeded' | 'failed' | 'cancelled' | 'refunded' | 'mismatch';
  amount_kobo: number;
  refunded_kobo: number;
  currency: 'NGN';
  mode: 'test' | 'live';
  verification_source: string;
  gateway_response: string;
  verified_at: string | null;
  created_at: string;
  invoiceNumber?: string;
  clientName?: string;
  receipt?: AdminReceipt | null;
}

export interface AdminActivity {
  id: string;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_id: string;
  summary: string;
  created_at: string;
}

export interface OverviewPayload {
  range: DateRangeKey;
  kpis: {
    newInquiries: number;
    activeProjects: number;
    paymentsReceivedKobo: number;
    outstandingInvoicesKobo: number;
  };
  pipeline: Array<{ status: AdminInquiry['status']; count: number }>;
  collection: {
    totalIssuedDueKobo: number;
    totalIssuedPaidKobo: number;
    outstandingInvoicesKobo: number;
    progressPercent: number;
  };
  reconciliation: {
    totalVerifiedPaymentsKobo: number;
    totalRefundedKobo: number;
    netPaymentsReceivedKobo: number;
    totalIssuedPaidKobo: number;
    invoiceBalanceDiscrepancies: number;
    ledgerBalanced: boolean;
  };
  recentInvoices: AdminInvoice[];
  recentActivity: AdminActivity[];
  integrations: {
    supabaseConfigured: boolean;
    ownerAuthConfigured: boolean;
    allowlistCount: number;
    paystackMode: 'test' | 'live';
    paystackTestConfigured: boolean;
    paystackLiveConfigured?: boolean;
    paystackLiveEnabled: boolean;
    smtpConfigured?: boolean;
    geminiConfigured: boolean;
  };
}

export function formatNgnFromKobo(kobo: number): string {
  const naira = (Number(kobo) || 0) / 100;
  return `₦${naira.toLocaleString('en-NG', {
    minimumFractionDigits: kobo % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatLagosDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('en-NG', {
      timeZone: 'Africa/Lagos',
      dateStyle: 'medium',
      ...(withTime ? { timeStyle: 'short' } : {}),
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}
