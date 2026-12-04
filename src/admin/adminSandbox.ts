import type {
  AdminActivity,
  AdminClient,
  AdminInquiry,
  AdminInvoice,
  AdminPayment,
  AdminProject,
  AdminReceipt,
  DateRangeKey,
  OverviewPayload,
} from './adminTypes';

export interface SandboxState {
  inquiries: AdminInquiry[];
  clients: AdminClient[];
  projects: AdminProject[];
  invoices: AdminInvoice[];
  payments: AdminPayment[];
  receipts: AdminReceipt[];
  activity: AdminActivity[];
}

export function createInitialSandboxState(): SandboxState {
  const clients: AdminClient[] = [
    {
      id: 'sb-cli-1',
      business_name: 'Demo Studio Ventures (Sample)',
      contact_name: 'Tunde Adeyemi',
      email: 'demo-client@example.com',
      phone: '0800 000 0101',
      notes: 'Sample sandbox client record — not a real customer.',
    },
    {
      id: 'sb-cli-2',
      business_name: 'Sample Lagos Bakery (Sandbox)',
      contact_name: 'Amaka Okafor',
      email: 'bakery-sample@example.com',
      phone: '0800 000 0202',
      notes: 'Sample sandbox client record — not a real customer.',
    },
  ];

  const inquiries: AdminInquiry[] = [
    {
      id: 'sb-inq-1',
      reference: 'DBD-INQ-SAMPLE-01',
      source: 'website_form',
      status: 'new',
      business_name: 'Lekki Glow Aesthetics (Sample)',
      contact_name: 'Zainab Bello',
      contact_info: '0800 111 2233',
      plan_id: 'Business',
      existing_url: null,
      target_date: '2026-12-20',
      desired_features: ['WhatsApp booking or order button', 'Google Business Profile setup'],
      brief: 'Sample sandbox inquiry for a skincare clinic website with appointment request links.',
      owner_notes: '',
      converted_client_id: null,
      converted_project_id: null,
      created_at: '2026-12-03T10:15:00.000Z',
      updated_at: '2026-12-03T10:15:00.000Z',
    },
    {
      id: 'sb-inq-2',
      reference: 'DBD-INQ-SAMPLE-02',
      source: 'whatsapp_note',
      status: 'qualified',
      business_name: 'Abeokuta Logistics Hub (Sample)',
      contact_name: 'Kolawole Balogun',
      contact_info: 'kola-sample@example.com',
      plan_id: 'Pro',
      existing_url: null,
      target_date: '2026-12-28',
      desired_features: ['Product or service showcase gallery'],
      brief: 'Sample quote request for regional fleet & delivery inquiry portal.',
      owner_notes: 'Scope discussion scheduled.',
      converted_client_id: null,
      converted_project_id: null,
      created_at: '2026-12-02T14:20:00.000Z',
      updated_at: '2026-12-02T15:00:00.000Z',
    },
    {
      id: 'sb-inq-3',
      reference: 'DBD-INQ-SAMPLE-03',
      source: 'website_form',
      status: 'converted',
      business_name: 'Demo Studio Ventures (Sample)',
      contact_name: 'Tunde Adeyemi',
      contact_info: 'demo-client@example.com',
      plan_id: 'Business',
      existing_url: null,
      target_date: '2026-12-18',
      desired_features: ['Mobile-friendly redesign / festive update'],
      brief: 'Sample business website + Google Business Profile alignment.',
      owner_notes: 'Converted in sample sandbox.',
      converted_client_id: 'sb-cli-1',
      converted_project_id: 'sb-prj-1',
      created_at: '2026-11-29T09:00:00.000Z',
      updated_at: '2026-12-01T11:30:00.000Z',
    },
  ];

  const projects: AdminProject[] = [
    {
      id: 'sb-prj-1',
      reference: 'DBD-PRJ-SAMPLE-01',
      inquiry_id: 'sb-inq-3',
      client_id: 'sb-cli-1',
      title: 'Demo Studio Ventures — Business Website',
      stage: 'in_progress',
      approved_quote_kobo: 15_000_000,
      currency: 'NGN',
      scope_summary: '4-page business website + WhatsApp quote routing + GBP verification help.',
      next_action: 'Deliver responsive mobile review build',
      due_date: '2026-12-18',
      mode: 'test',
      created_at: '2026-12-01T11:30:00.000Z',
      updated_at: '2026-12-03T09:00:00.000Z',
      client: clients[0],
      invoiceCount: 2,
    },
    {
      id: 'sb-prj-2',
      reference: 'DBD-PRJ-SAMPLE-02',
      inquiry_id: null,
      client_id: 'sb-cli-2',
      title: 'Sample Lagos Bakery — Festive Revamp',
      stage: 'review',
      approved_quote_kobo: 6_000_000,
      currency: 'NGN',
      scope_summary: 'Holiday catalog refresh & speed optimization.',
      next_action: 'Final launch sign-off',
      due_date: '2026-12-12',
      mode: 'test',
      created_at: '2026-11-28T08:00:00.000Z',
      updated_at: '2026-12-03T14:30:00.000Z',
      client: clients[1],
      invoiceCount: 1,
    },
  ];

  const receipts: AdminReceipt[] = [
    {
      id: 'sb-rct-1',
      receipt_number: 'DBD-RCT-TEST-003',
      invoice_id: 'sb-inv-2',
      payment_id: 'sb-pay-1',
      mode: 'test',
      issued_at: '2026-12-03T14:30:00.000Z',
      snapshot: {
        receiptNumber: 'DBD-RCT-TEST-003',
        invoiceNumber: 'DBD-INV-TEST-003',
        quoteRef: 'DBD-Q-TEST-102',
        providerReference: 'PSK-TEST-DEMO-003',
        amountDueKobo: 6_000_000,
        mode: 'test',
      },
    },
  ];

  const payments: AdminPayment[] = [
    {
      id: 'sb-pay-1',
      invoice_id: 'sb-inv-2',
      provider: 'paystack',
      provider_reference: 'PSK-TEST-DEMO-003',
      request_code: 'PRQ_DEMO_TEST_003',
      status: 'succeeded',
      amount_kobo: 6_000_000,
      refunded_kobo: 0,
      currency: 'NGN',
      mode: 'test',
      verification_source: 'sandbox_demo_record',
      gateway_response: 'Successful (Sample Sandbox)',
      verified_at: '2026-12-03T14:30:00.000Z',
      created_at: '2026-12-03T14:30:00.000Z',
      invoiceNumber: 'DBD-INV-TEST-003',
      clientName: 'Sample Lagos Bakery (Sandbox)',
      receipt: receipts[0],
    },
  ];

  const invoices: AdminInvoice[] = [
    {
      id: 'sb-inv-1',
      invoice_number: 'DBD-INV-TEST-001',
      project_id: 'sb-prj-1',
      client_id: 'sb-cli-1',
      quote_ref: 'DBD-Q-TEST-101',
      payment_stage: 'deposit',
      stage_label: 'Milestone 1 Agreed Invoice (Sample)',
      currency: 'NGN',
      amount_due_kobo: 7_500_000,
      amount_paid_kobo: 0,
      balance_kobo: 7_500_000,
      status: 'issued',
      owner_approved: true,
      frozen_at: '2026-12-01T12:00:00.000Z',
      issued_at: '2026-12-01T12:00:00.000Z',
      due_date: '2026-12-18',
      paystack_request_code: null,
      hosted_invoice_url: null,
      mode: 'test',
      note: 'Isolated sandbox sample invoice — not a real charge.',
      created_at: '2026-12-01T12:00:00.000Z',
      clientName: 'Demo Studio Ventures (Sample)',
      client: clients[0],
      project: projects[0],
      items: [
        {
          id: 'sb-item-1',
          invoice_id: 'sb-inv-1',
          sort_order: 0,
          name: 'Website Discovery & Core Build (Milestone 1)',
          description: 'Agreed sample milestone.',
          quantity: 1,
          unit_amount_kobo: 7_500_000,
          line_total_kobo: 7_500_000,
        },
      ],
    },
    {
      id: 'sb-inv-2',
      invoice_number: 'DBD-INV-TEST-003',
      project_id: 'sb-prj-2',
      client_id: 'sb-cli-2',
      quote_ref: 'DBD-Q-TEST-102',
      payment_stage: 'full',
      stage_label: 'Full-Scope Agreed Invoice (Sample)',
      currency: 'NGN',
      amount_due_kobo: 6_000_000,
      amount_paid_kobo: 6_000_000,
      balance_kobo: 0,
      status: 'paid',
      owner_approved: true,
      frozen_at: '2026-12-01T09:00:00.000Z',
      issued_at: '2026-12-01T09:00:00.000Z',
      due_date: '2026-12-10',
      paystack_request_code: 'PRQ_DEMO_TEST_003',
      hosted_invoice_url: null,
      mode: 'test',
      note: 'Pre-verified sample sandbox receipt record.',
      created_at: '2026-12-01T09:00:00.000Z',
      clientName: 'Sample Lagos Bakery (Sandbox)',
      receiptNumber: 'DBD-RCT-TEST-003',
      client: clients[1],
      project: projects[1],
      receipt: receipts[0],
      items: [
        {
          id: 'sb-item-2',
          invoice_id: 'sb-inv-2',
          sort_order: 0,
          name: 'Festive Showcase Website Revamp',
          description: 'Layout refresh and speed work.',
          quantity: 1,
          unit_amount_kobo: 6_000_000,
          line_total_kobo: 6_000_000,
        },
      ],
    },
  ];

  const activity: AdminActivity[] = [
    {
      id: 'sb-act-1',
      actor_email: 'sandbox-preview',
      action: 'payment.verified',
      entity_type: 'receipt',
      entity_id: 'DBD-RCT-TEST-003',
      summary: 'Sample test receipt DBD-RCT-TEST-003 verified (Sandbox only)',
      created_at: '2026-12-03T14:30:00.000Z',
    },
    {
      id: 'sb-act-2',
      actor_email: 'sandbox-preview',
      action: 'inquiry.created',
      entity_type: 'inquiry',
      entity_id: 'DBD-INQ-SAMPLE-01',
      summary: 'Sample inquiry DBD-INQ-SAMPLE-01 from Lekki Glow Aesthetics (Sample)',
      created_at: '2026-12-03T10:15:00.000Z',
    },
  ];

  return { inquiries, clients, projects, invoices, payments, receipts, activity };
}

export function buildSandboxOverview(
  state: SandboxState,
  range: DateRangeKey,
  integrations: OverviewPayload['integrations'],
): OverviewPayload {
  const newInquiries = state.inquiries.filter((i) => i.status === 'new').length;
  const activeProjects = state.projects.filter(
    (p) => p.stage === 'agreed' || p.stage === 'in_progress' || p.stage === 'review',
  ).length;
  const netPayments = state.payments
    .filter((p) => p.status === 'succeeded' || p.status === 'refunded')
    .reduce((sum, p) => sum + Math.max(0, p.amount_kobo - p.refunded_kobo), 0);
  const issued = state.invoices.filter((i) => i.status !== 'void' && i.status !== 'draft');
  const outstanding = issued.reduce((s, i) => s + Math.max(0, i.balance_kobo), 0);
  const totalDue = issued.reduce((s, i) => s + i.amount_due_kobo, 0);
  const totalPaid = issued.reduce((s, i) => s + i.amount_paid_kobo, 0);
  const discrepancies = state.invoices.filter(
    (i) => i.amount_paid_kobo + i.balance_kobo !== i.amount_due_kobo,
  ).length;

  return {
    range,
    kpis: {
      newInquiries,
      activeProjects,
      paymentsReceivedKobo: netPayments,
      outstandingInvoicesKobo: outstanding,
    },
    pipeline: (['new', 'contacted', 'qualified', 'converted', 'closed'] as const).map((status) => ({
      status,
      count: state.inquiries.filter((i) => i.status === status).length,
    })),
    collection: {
      totalIssuedDueKobo: totalDue,
      totalIssuedPaidKobo: totalPaid,
      outstandingInvoicesKobo: outstanding,
      progressPercent: totalDue > 0 ? Math.min(100, Math.round((totalPaid / totalDue) * 100)) : 0,
    },
    reconciliation: {
      totalVerifiedPaymentsKobo: state.payments.reduce((s, p) => s + p.amount_kobo, 0),
      totalRefundedKobo: state.payments.reduce((s, p) => s + p.refunded_kobo, 0),
      netPaymentsReceivedKobo: netPayments,
      totalIssuedPaidKobo: totalPaid,
      invoiceBalanceDiscrepancies: discrepancies,
      ledgerBalanced: discrepancies === 0 && netPayments === totalPaid,
    },
    recentInvoices: state.invoices.slice(0, 6),
    recentActivity: state.activity.slice(0, 8),
    integrations,
  };
}
