import { useState, type FormEvent } from 'react';
import { ArrowRightLeft, Download, FilePlus2, Mail, Plus, RefreshCw, Search } from 'lucide-react';
import { formatLagosDate, formatNgnFromKobo, type AdminInquiry, type AdminProject } from './adminTypes';

const STATUS_OPTS: AdminInquiry['status'][] = ['new', 'contacted', 'qualified', 'converted', 'closed'];

function guessEmailFromContact(contactInfo: string): string {
  const trimmed = (contactInfo || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? trimmed : '';
}

export function AdminInquiries({
  inquiries,
  onCreateManual,
  onUpdateStatus,
  onConvert,
  onCreateInvoiceForConverted,
  onRetryNotification,
  onExportCsv,
}: {
  inquiries: AdminInquiry[];
  onCreateManual: (payload: {
    businessName: string;
    contactName: string;
    contactInfo: string;
    planId: string;
    source: AdminInquiry['source'];
    brief: string;
    ownerNotes: string;
  }) => Promise<void>;
  onUpdateStatus: (id: string, status: AdminInquiry['status'], ownerNotes: string) => Promise<void>;
  onConvert: (payload: {
    inquiryId: string;
    title: string;
    approvedQuoteKobo: number;
    stage: AdminProject['stage'];
    scopeSummary: string;
    nextAction: string;
    dueDate: string;
    clientEmail?: string;
    openInvoiceBuilder?: boolean;
  }) => Promise<void>;
  onCreateInvoiceForConverted?: (inquiry: AdminInquiry) => void;
  onRetryNotification?: (inquiryId: string, confirmNotInInbox?: boolean) => Promise<void>;
  onExportCsv: () => void;
}) {
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | AdminInquiry['status']>('all');
  const [selected, setSelected] = useState<AdminInquiry | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState<AdminInquiry['status']>('new');
  const [showAdd, setShowAdd] = useState(false);

  // Approve & Convert / Invoice flow
  const [convertTarget, setConvertTarget] = useState<AdminInquiry | null>(null);
  const [quoteNaira, setQuoteNaira] = useState('150000');
  const [convEmail, setConvEmail] = useState('');
  const [convScope, setConvScope] = useState('');
  const [convStage, setConvStage] = useState<AdminProject['stage']>('agreed');
  const [convNext, setConvNext] = useState('Confirm scope & issue invoice');
  const [convDue, setConvDue] = useState('');
  const [openInvoiceBuilder, setOpenInvoiceBuilder] = useState(true);

  // Retry inquiry notification modal (for ambiguous deliveries)
  const [retryTarget, setRetryTarget] = useState<AdminInquiry | null>(null);
  const [confirmNotInInbox, setConfirmNotInInbox] = useState(false);
  const [retryError, setRetryError] = useState('');

  const [busy, setBusy] = useState(false);

  const visible = inquiries.filter((inq) => {
    if (filterStatus !== 'all' && inq.status !== filterStatus) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${inq.reference} ${inq.business_name} ${inq.contact_name} ${inq.contact_info} ${inq.plan_id}`
      .toLowerCase()
      .includes(q);
  });

  function openDetail(inq: AdminInquiry) {
    setSelected(inq);
    setNotesDraft(inq.owner_notes || '');
    setStatusDraft(inq.status);
  }

  function openApproveModal(inq: AdminInquiry) {
    setConvertTarget(inq);
    setQuoteNaira(inq.plan_id === 'Pro' ? '250000' : inq.plan_id === 'Basic' ? '100000' : '150000');
    setConvEmail(guessEmailFromContact(inq.contact_info));
    setConvScope(inq.brief || '');
    setConvDue(inq.target_date || '');
    setConvStage('agreed');
    setConvNext('Confirm scope & issue invoice');
    setOpenInvoiceBuilder(true);
  }

  async function submitManual(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await onCreateManual({
        businessName: String(fd.get('businessName') || ''),
        contactName: String(fd.get('contactName') || ''),
        contactInfo: String(fd.get('contactInfo') || ''),
        planId: String(fd.get('planId') || 'Business'),
        source: String(fd.get('source') || 'owner_manual') as AdminInquiry['source'],
        brief: String(fd.get('brief') || ''),
        ownerNotes: String(fd.get('ownerNotes') || ''),
      });
      setShowAdd(false);
    } finally {
      setBusy(false);
    }
  }

  async function submitConversion(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!convertTarget) return;
    const nairaNum = Number(quoteNaira);
    const kobo = Number.isFinite(nairaNum) && nairaNum >= 0 ? Math.round(nairaNum * 100) : 0;
    setBusy(true);
    try {
      await onConvert({
        inquiryId: convertTarget.id,
        title: `${convertTarget.business_name} (${convertTarget.plan_id})`,
        approvedQuoteKobo: kobo,
        stage: convStage,
        scopeSummary: convScope.trim() || convertTarget.brief,
        nextAction: convNext,
        dueDate: convDue,
        clientEmail: convEmail.trim() || undefined,
        openInvoiceBuilder,
      });
      setConvertTarget(null);
      setSelected(null);
    } finally {
      setBusy(false);
    }
  }

  async function handleRetryClick(inq: AdminInquiry) {
    if (!onRetryNotification) return;
    const needsConfirm = Boolean(inq.notification?.ambiguousDelivery || inq.notification?.status === 'sending');
    if (needsConfirm) {
      setRetryTarget(inq);
      setConfirmNotInInbox(false);
      setRetryError('');
      return;
    }
    setBusy(true);
    try {
      await onRetryNotification(inq.id, false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dbd-admin-stack">
      <section className="dbd-admin-panel">
        <div className="dbd-admin-panel-head">
          <div>
            <h2>Inquiries</h2>
            <p>Review inbound website leads, approve agreed scope and pricing, and issue customer invoices.</p>
          </div>
          <div className="dbd-admin-btn-row">
            <button type="button" className="btn btn-outline-dark" onClick={onExportCsv}>
              <Download size={15} aria-hidden="true" /> Export CSV
            </button>
            <button type="button" className="btn btn-blue" onClick={() => setShowAdd(true)}>
              <Plus size={15} aria-hidden="true" /> Log inquiry
            </button>
          </div>
        </div>

        <div className="dbd-admin-filters">
          <label className="dbd-admin-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search reference, business, contact, plan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <div className="dbd-admin-tabs" role="tablist" aria-label="Inquiry status filter">
            {(['all', ...STATUS_OPTS] as const).map((st) => (
              <button
                key={st}
                type="button"
                className={filterStatus === st ? 'is-active' : ''}
                onClick={() => setFilterStatus(st)}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="dbd-admin-empty">No inquiries match the current filter.</p>
        ) : (
          <div className="dbd-admin-table-wrap">
            <table className="dbd-admin-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Business &amp; Contact</th>
                  <th>Plan / Source</th>
                  <th>Status</th>
                  <th>Received</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((inq) => (
                  <tr key={inq.id}>
                    <td>
                      <strong>{inq.reference}</strong>
                      {inq.notification && (
                        <small style={{ color: inq.notification.status === 'sent' ? '#047857' : '#B45309' }}>
                          Alert: {inq.notification.status === 'sent' ? 'Sent' : inq.notification.ambiguousDelivery ? 'Check inbox' : inq.notification.status}
                        </small>
                      )}
                    </td>
                    <td>
                      <strong>{inq.business_name}</strong>
                      <small>
                        {inq.contact_name} · {inq.contact_info}
                      </small>
                    </td>
                    <td>
                      <strong>{inq.plan_id}</strong>
                      <small>{inq.source.replace('_', ' ')}</small>
                    </td>
                    <td>
                      <span className={`dbd-admin-status is-${inq.status}`}>{inq.status}</span>
                    </td>
                    <td>{formatLagosDate(inq.created_at)}</td>
                    <td>
                      <div className="dbd-admin-table-actions">
                        <button type="button" className="dbd-admin-link-btn" onClick={() => openDetail(inq)}>
                          Inspect
                        </button>
                        {inq.status !== 'converted' ? (
                          <button
                            type="button"
                            className="dbd-admin-link-btn"
                            onClick={() => openApproveModal(inq)}
                          >
                            <ArrowRightLeft size={12} aria-hidden="true" /> Approve &amp; invoice
                          </button>
                        ) : (
                          inq.convertedProject &&
                          onCreateInvoiceForConverted && (
                            <button
                              type="button"
                              className="dbd-admin-link-btn"
                              onClick={() => onCreateInvoiceForConverted(inq)}
                            >
                              <FilePlus2 size={12} aria-hidden="true" /> Invoice
                            </button>
                          )
                        )}
                        {onRetryNotification && inq.notification && inq.notification.status !== 'sent' && (
                          <button
                            type="button"
                            className="dbd-admin-link-btn"
                            disabled={busy}
                            onClick={() => void handleRetryClick(inq)}
                          >
                            <RefreshCw size={12} aria-hidden="true" /> Retry alert
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selected && (
        <div className="dbd-admin-modal-backdrop" role="dialog" aria-modal="true" aria-label={`Inquiry ${selected.reference}`}>
          <div className="dbd-admin-modal">
            <div className="dbd-admin-panel-head">
              <div>
                <h3>{selected.business_name}</h3>
                <p>
                  {selected.reference} · {selected.contact_name} ({selected.contact_info})
                </p>
              </div>
              <button type="button" className="dbd-admin-close" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
            <div className="dbd-admin-detail-box">
              <p>
                <strong>Plan requested:</strong> {selected.plan_id} · <strong>Target date:</strong>{' '}
                {selected.target_date || 'Flexible'}
              </p>
              <p>
                <strong>Project brief:</strong> {selected.brief}
              </p>
              {selected.desired_features.length > 0 && (
                <p>
                  <strong>Features:</strong> {selected.desired_features.join(', ')}
                </p>
              )}
              {selected.notification && (
                <p>
                  <strong>Owner email alert:</strong>{' '}
                  {selected.notification.status === 'sent'
                    ? `Sent (${formatLagosDate(selected.notification.sentAt, true)})`
                    : selected.notification.ambiguousDelivery
                      ? 'Pending verification (check owner inbox before retrying)'
                      : `Pending / ${selected.notification.status}${selected.notification.lastError ? ` — ${selected.notification.lastError}` : ''}`}
                </p>
              )}
            </div>
            <div className="dbd-admin-form-grid">
              <label>
                Workflow status
                <select
                  value={statusDraft}
                  onChange={(e) => setStatusDraft(e.target.value as AdminInquiry['status'])}
                  disabled={selected.status === 'converted'}
                >
                  {STATUS_OPTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Owner internal notes
                <textarea rows={3} value={notesDraft} onChange={(e) => setNotesDraft(e.target.value)} />
              </label>
            </div>
            <div className="dbd-admin-btn-row" style={{ marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-blue"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onUpdateStatus(selected.id, statusDraft, notesDraft);
                    setSelected(null);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Save notes &amp; status
              </button>
              {selected.status !== 'converted' ? (
                <button
                  type="button"
                  className="btn btn-outline-dark"
                  onClick={() => openApproveModal(selected)}
                >
                  <ArrowRightLeft size={15} aria-hidden="true" /> Approve &amp; create invoice
                </button>
              ) : (
                selected.convertedProject &&
                onCreateInvoiceForConverted && (
                  <button
                    type="button"
                    className="btn btn-outline-dark"
                    onClick={() => {
                      const target = selected;
                      setSelected(null);
                      onCreateInvoiceForConverted(target);
                    }}
                  >
                    <FilePlus2 size={15} aria-hidden="true" /> Create invoice for project
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {showAdd && (
        <div className="dbd-admin-modal-backdrop" role="dialog" aria-modal="true" aria-label="Log manual inquiry">
          <div className="dbd-admin-modal">
            <div className="dbd-admin-panel-head">
              <h3>Log manual inquiry</h3>
              <button type="button" className="dbd-admin-close" onClick={() => setShowAdd(false)}>
                Close
              </button>
            </div>
            <form className="dbd-admin-form-grid" onSubmit={submitManual}>
              <label>
                Business name
                <input name="businessName" required maxLength={100} />
              </label>
              <label>
                Contact person
                <input name="contactName" required maxLength={100} />
              </label>
              <label>
                Phone / WhatsApp / Email
                <input name="contactInfo" required maxLength={120} />
              </label>
              <label>
                Plan estimate
                <select name="planId" defaultValue="Business">
                  <option value="Basic">Basic</option>
                  <option value="Business">Business</option>
                  <option value="Pro">Pro</option>
                  <option value="Revamp">Revamp</option>
                </select>
              </label>
              <label>
                Intake source
                <select name="source" defaultValue="whatsapp_note">
                  <option value="whatsapp_note">WhatsApp chat note</option>
                  <option value="owner_manual">Owner manual entry</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label>
                Project brief
                <textarea name="brief" rows={3} required maxLength={1200} />
              </label>
              <label>
                Owner notes
                <textarea name="ownerNotes" rows={2} maxLength={1200} />
              </label>
              <button type="submit" className="btn btn-blue" disabled={busy}>
                Save inquiry
              </button>
            </form>
          </div>
        </div>
      )}

      {convertTarget && (
        <div className="dbd-admin-modal-backdrop" role="dialog" aria-modal="true" aria-label="Approve inquiry and create project">
          <div className="dbd-admin-modal">
            <div className="dbd-admin-panel-head">
              <div>
                <h3>Approve Inquiry &amp; Quote</h3>
                <p>
                  {convertTarget.reference} · {convertTarget.business_name}
                </p>
              </div>
              <button type="button" className="dbd-admin-close" onClick={() => setConvertTarget(null)}>
                Close
              </button>
            </div>
            <form className="dbd-admin-form-grid" onSubmit={submitConversion}>
              <label>
                Client email (required for emailed PDF invoices &amp; receipts)
                <input
                  type="email"
                  placeholder="client@business.com"
                  value={convEmail}
                  onChange={(e) => setConvEmail(e.target.value)}
                />
                <small>Original contact: {convertTarget.contact_info}</small>
              </label>
              <label>
                Agreed project scope
                <textarea
                  rows={3}
                  required
                  maxLength={1500}
                  value={convScope}
                  onChange={(e) => setConvScope(e.target.value)}
                />
              </label>
              <div className="dbd-admin-two-col">
                <label>
                  Approved quote total (₦ NGN)
                  <input
                    type="number"
                    min={0}
                    step="100"
                    required
                    value={quoteNaira}
                    onChange={(e) => setQuoteNaira(e.target.value)}
                  />
                  <small>
                    {formatNgnFromKobo(Math.round((Number(quoteNaira) || 0) * 100))}
                  </small>
                </label>
                <label>
                  Initial project stage
                  <select value={convStage} onChange={(e) => setConvStage(e.target.value as AdminProject['stage'])}>
                    <option value="agreed">Agreed</option>
                    <option value="in_progress">In progress</option>
                    <option value="review">Review</option>
                    <option value="on_hold">On hold</option>
                  </select>
                </label>
              </div>
              <div className="dbd-admin-two-col">
                <label>
                  Next action
                  <input value={convNext} onChange={(e) => setConvNext(e.target.value)} maxLength={240} />
                </label>
                <label>
                  Target due date (optional)
                  <input type="date" value={convDue} onChange={(e) => setConvDue(e.target.value)} />
                </label>
              </div>
              <label className="dbd-admin-checkbox-row">
                <input
                  type="checkbox"
                  checked={openInvoiceBuilder}
                  onChange={(e) => setOpenInvoiceBuilder(e.target.checked)}
                />
                <span>Open itemized invoice builder immediately after approving</span>
              </label>
              <button type="submit" className="btn btn-blue" disabled={busy}>
                {busy ? 'Approving…' : openInvoiceBuilder ? 'Approve & continue to invoice' : 'Approve & save project'}
              </button>
            </form>
          </div>
        </div>
      )}

      {retryTarget && onRetryNotification && (
        <div className="dbd-admin-modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm notification email retry">
          <div className="dbd-admin-modal">
            <div className="dbd-admin-panel-head">
              <div>
                <h3>Check owner inbox before retrying</h3>
                <p>{retryTarget.reference} · {retryTarget.business_name}</p>
              </div>
              <button type="button" className="dbd-admin-close" onClick={() => setRetryTarget(null)}>
                Close
              </button>
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: '#334155' }}>
              The email server accepted or timed out during the previous send attempt. To avoid duplicate emails, confirm that this request notification is not already in the owner inbox.
            </p>
            <label className="dbd-admin-checkbox-row">
              <input
                type="checkbox"
                checked={confirmNotInInbox}
                onChange={(e) => {
                  setConfirmNotInInbox(e.target.checked);
                  setRetryError('');
                }}
              />
              <span>I checked the owner inbox/spam and confirmed {retryTarget.reference} did not arrive.</span>
            </label>
            {retryError && <p className="field-error" role="alert">{retryError}</p>}
            <button
              type="button"
              className="btn btn-blue"
              disabled={!confirmNotInInbox || busy}
              onClick={async () => {
                setBusy(true);
                setRetryError('');
                try {
                  await onRetryNotification(retryTarget.id, true);
                  setRetryTarget(null);
                } catch (err) {
                  setRetryError(err instanceof Error ? err.message : 'Unable to resend notification.');
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Mail size={15} /> {busy ? 'Sending…' : 'Send notification email'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
