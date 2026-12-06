import {
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  FolderKanban,
  Inbox,
  Plus,
  ShieldCheck,
  Sparkles,
  Database,
  AlertTriangle,
} from 'lucide-react';
import {
  formatLagosDate,
  formatNgnFromKobo,
  type AdminSection,
  type OverviewPayload,
} from './adminTypes';

const PIPELINE_LABELS: Record<string, string> = {
  new: 'New',
  contacted: 'Contacted',
  qualified: 'Qualified',
  converted: 'Converted',
  closed: 'Closed',
};

export function AdminOverview({
  data,
  onNavigate,
  onOpenNewInvoice,
}: {
  data: OverviewPayload;
  onNavigate: (sec: AdminSection) => void;
  onOpenNewInvoice: () => void;
}) {
  const maxPipeline = Math.max(1, ...data.pipeline.map((p) => p.count));

  return (
    <div className="dbd-admin-stack">
      {/* Midnight navy-to-blue Business Overview Banner */}
      <section className="dbd-admin-hero-banner" aria-label="Business overview">
        <div>
          <span className="dbd-admin-eyebrow">DBD Studio · Owner Workspace</span>
          <h2>Business overview</h2>
          <p>
            Manage your enquiries, website projects, invoices and payments in one place.
          </p>
        </div>
        <div className="dbd-admin-banner-actions">
          <button type="button" className="btn btn-white" onClick={onOpenNewInvoice}>
            <Plus size={16} aria-hidden="true" /> New invoice
          </button>
          <button type="button" className="btn btn-outline-w" onClick={() => onNavigate('inquiries')}>
            Review inquiries <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Four Clickable KPI Cards */}
      <section className="dbd-admin-kpi-grid" aria-label="Key metrics">
        <button type="button" className="dbd-admin-kpi-card" onClick={() => onNavigate('inquiries')}>
          <div className="dbd-admin-kpi-head">
            <span>New inquiries</span>
            <Inbox size={18} aria-hidden="true" />
          </div>
          <strong className="dbd-admin-tabular">{data.kpis.newInquiries}</strong>
          <small>Awaiting review or contact</small>
        </button>

        <button type="button" className="dbd-admin-kpi-card" onClick={() => onNavigate('projects')}>
          <div className="dbd-admin-kpi-head">
            <span>Active projects</span>
            <FolderKanban size={18} aria-hidden="true" />
          </div>
          <strong className="dbd-admin-tabular">{data.kpis.activeProjects}</strong>
          <small>Agreed, in progress &amp; review</small>
        </button>

        <button type="button" className="dbd-admin-kpi-card" onClick={() => onNavigate('payments')}>
          <div className="dbd-admin-kpi-head">
            <span>Payments received</span>
            <CheckCircle2 size={18} aria-hidden="true" />
          </div>
          <strong className="dbd-admin-tabular">{formatNgnFromKobo(data.kpis.paymentsReceivedKobo)}</strong>
          <small>Net verified in selected range</small>
        </button>

        <button type="button" className="dbd-admin-kpi-card" onClick={() => onNavigate('invoices')}>
          <div className="dbd-admin-kpi-head">
            <span>Outstanding invoices</span>
            <Clock size={18} aria-hidden="true" />
          </div>
          <strong className="dbd-admin-tabular">{formatNgnFromKobo(data.kpis.outstandingInvoicesKobo)}</strong>
          <small>Remaining balance as of now</small>
        </button>
      </section>

      {/* Two-Column Pipeline + Recent Activity */}
      <div className="dbd-admin-two-col">
        <section className="dbd-admin-panel" aria-label="Inquiry pipeline">
          <div className="dbd-admin-panel-head">
            <div>
              <h3>Inquiry pipeline</h3>
              <p>Lead distribution from first contact to project conversion</p>
            </div>
            <button type="button" className="dbd-admin-link-btn" onClick={() => onNavigate('inquiries')}>
              Manage all
            </button>
          </div>
          <div className="dbd-admin-bars">
            {data.pipeline.map((row) => {
              const pct = Math.round((row.count / maxPipeline) * 100);
              return (
                <div key={row.status} className="dbd-admin-bar-row">
                  <div className="dbd-admin-bar-meta">
                    <span>{PIPELINE_LABELS[row.status] || row.status}</span>
                    <strong className="dbd-admin-tabular">{row.count}</strong>
                  </div>
                  <div className="dbd-admin-bar-track">
                    <div
                      className={`dbd-admin-bar-fill is-${row.status}`}
                      style={{ width: `${Math.max(row.count > 0 ? 8 : 0, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="dbd-admin-panel" aria-label="Recent activity">
          <div className="dbd-admin-panel-head">
            <div>
              <h3>Recent activity</h3>
              <p>Audit trail in Africa/Lagos time</p>
            </div>
            <button type="button" className="dbd-admin-link-btn" onClick={() => onNavigate('activity')}>
              Full log
            </button>
          </div>
          {data.recentActivity.length === 0 ? (
            <p className="dbd-admin-empty">No recent workspace activity recorded yet.</p>
          ) : (
            <ul className="dbd-admin-activity-list">
              {data.recentActivity.map((act) => (
                <li key={act.id}>
                  <span className="dbd-admin-activity-dot" aria-hidden="true" />
                  <div>
                    <strong>{act.summary}</strong>
                    <small>
                      {act.actor_email} · {formatLagosDate(act.created_at, true)}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Invoice Collection Progress + Reconciliation */}
      <section className="dbd-admin-panel" aria-label="Invoice collection">
        <div className="dbd-admin-panel-head">
          <div>
            <h3>Invoice collection progress</h3>
            <p>
              Collected {formatNgnFromKobo(data.collection.totalIssuedPaidKobo)} of{' '}
              {formatNgnFromKobo(data.collection.totalIssuedDueKobo)} issued ({data.collection.progressPercent}%)
            </p>
          </div>
          <span className={`dbd-admin-pill ${data.reconciliation.ledgerBalanced ? 'is-ok' : 'is-warn'}`}>
            {data.reconciliation.ledgerBalanced ? 'Ledger reconciled' : 'Check ledger mismatch'}
          </span>
        </div>
        <div className="dbd-admin-progress-track" role="progressbar" aria-valuenow={data.collection.progressPercent} aria-valuemin={0} aria-valuemax={100}>
          <div className="dbd-admin-progress-fill" style={{ width: `${data.collection.progressPercent}%` }} />
        </div>
      </section>

      {/* Recent Invoices Table */}
      <section className="dbd-admin-panel" aria-label="Recent invoices">
        <div className="dbd-admin-panel-head">
          <div>
            <h3>Recent invoices</h3>
            <p>Owner-approved NGN milestones</p>
          </div>
          <button type="button" className="dbd-admin-link-btn" onClick={() => onNavigate('invoices')}>
            All invoices
          </button>
        </div>
        {data.recentInvoices.length === 0 ? (
          <p className="dbd-admin-empty">No invoices created yet. Click New invoice to draft one.</p>
        ) : (
          <div className="dbd-admin-table-wrap">
            <table className="dbd-admin-table">
              <thead>
                <tr>
                  <th>Invoice / Ref</th>
                  <th>Client</th>
                  <th>Amount</th>
                  <th>Paid</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {data.recentInvoices.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <strong>{inv.invoice_number}</strong>
                      <small>{inv.quote_ref}</small>
                    </td>
                    <td>{inv.clientName || inv.client?.business_name || 'Client'}</td>
                    <td className="dbd-admin-tabular">{formatNgnFromKobo(inv.amount_due_kobo)}</td>
                    <td className="dbd-admin-tabular">{formatNgnFromKobo(inv.amount_paid_kobo)}</td>
                    <td>
                      <span className={`dbd-admin-status is-${inv.status}`}>{inv.status}</span>
                    </td>
                    <td>
                      <button type="button" className="dbd-admin-link-btn" onClick={() => onNavigate('invoices')}>
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Bottom Integration Health Cards */}
      <section className="dbd-admin-health-grid" aria-label="Integration readiness">
        <div className="dbd-admin-health-card">
          <Database size={18} aria-hidden="true" />
          <div>
            <strong>Supabase Postgres</strong>
            <span>{data.integrations.supabaseConfigured ? 'Connected' : 'Not configured (Sandbox preview)'}</span>
          </div>
        </div>
        <div className="dbd-admin-health-card">
          <ShieldCheck size={18} aria-hidden="true" />
          <div>
            <strong>Owner Auth Allowlist</strong>
            <span>
              {data.integrations.ownerAuthConfigured
                ? `${data.integrations.allowlistCount} owner account(s)`
                : 'Allowlist required in server env'}
            </span>
          </div>
        </div>
        <div className="dbd-admin-health-card">
          <CreditCard size={18} aria-hidden="true" />
          <div>
            <strong>Paystack Gateway</strong>
            <span>
              {data.integrations.paystackMode === 'live' && data.integrations.paystackLiveEnabled
                ? 'Live Mode active (sk_live_)'
                : `Test Mode · ${data.integrations.paystackTestConfigured ? 'sk_test_ active' : 'sk_test_ unset'}`}
            </span>
          </div>
        </div>
        <div className="dbd-admin-health-card">
          {data.integrations.geminiConfigured ? (
            <Sparkles size={18} aria-hidden="true" />
          ) : (
            <AlertTriangle size={18} aria-hidden="true" />
          )}
          <div>
            <strong>Ask Dara Gemini AI</strong>
            <span>{data.integrations.geminiConfigured ? 'Configured (FAQ fallback active)' : 'FAQ fallback mode'}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
