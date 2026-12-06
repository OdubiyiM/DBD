import { useEffect, useState, type FormEvent } from 'react';
import { Copy, Download, ExternalLink, Mail, MessageCircle, Plus, Printer, RefreshCw, Trash2 } from 'lucide-react';
import {
  formatLagosDate,
  formatNgnFromKobo,
  type AdminClient,
  type AdminInvoice,
  type AdminProject,
} from './adminTypes';

export function AdminInvoices({
  invoices,
  clients,
  projects,
  preselectedProject,
  showNewModal,
  paystackMode = 'test',
  paystackLiveEnabled = false,
  paystackLiveConfigured = false,
  isSandbox = false,
  onOpenNewModal,
  onCloseNewModal,
  onCreateInvoice,
  onInvoiceAction,
  onDownloadPdf,
  onRetryEmail,
  lastCreatedToken,
  onExportCsv,
}: {
  invoices: AdminInvoice[];
  clients: AdminClient[];
  projects: AdminProject[];
  preselectedProject: AdminProject | null;
  showNewModal: boolean;
  paystackMode?: 'test' | 'live';
  paystackLiveEnabled?: boolean;
  paystackLiveConfigured?: boolean;
  isSandbox?: boolean;
  onOpenNewModal: () => void;
  onCloseNewModal: () => void;
  onCreateInvoice: (payload: {
    clientId: string;
    clientEmail?: string;
    newClient?: { businessName: string; contactName: string; email: string; phone: string };
    projectId: string;
    quoteRef: string;
    paymentStage: AdminInvoice['payment_stage'];
    stageLabel: string;
    dueDate: string;
    mode: 'test' | 'live';
    note: string;
    issueImmediately: boolean;
    lineItems: Array<{ name: string; description: string; quantity: number; unitAmountKobo: number }>;
  }) => Promise<void>;
  onInvoiceAction: (
    id: string,
    action: 'issue' | 'void' | 'reissue' | 'attach_paystack' | 'issue_token',
    extra?: { paystackRequestCode?: string; hostedInvoiceUrl?: string },
  ) => Promise<string | null>;
  onDownloadPdf?: (invoiceId: string, doc: 'invoice' | 'receipt') => Promise<void>;
  onRetryEmail?: (
    invoiceId: string,
    emailType: 'invoice' | 'receipt',
    options?: { clientEmail?: string; confirmNotInInbox?: boolean },
  ) => Promise<void>;
  lastCreatedToken: { invoiceNumber: string; token: string } | null;
  onExportCsv: () => void;
}) {
  const canUseLive = Boolean(paystackLiveEnabled && paystackLiveConfigured);
  const defaultMode: 'test' | 'live' = canUseLive && paystackMode === 'live' ? 'live' : 'test';

  const [clientId, setClientId] = useState(preselectedProject?.client_id || clients[0]?.id || 'new');
  const [clientEmailEdit, setClientEmailEdit] = useState('');
  const [newClient, setNewClient] = useState({ businessName: '', contactName: '', email: '', phone: '' });
  const [share, setShare] = useState<{
    invoiceId: string;
    url: string;
    message: string;
    email: string;
    phone: string;
    number: string;
  } | null>(null);
  const [formError, setFormError] = useState('');
  const [projectId, setProjectId] = useState(preselectedProject?.id || '');
  const [quoteRef, setQuoteRef] = useState(preselectedProject?.reference || '');
  const [paymentStage, setPaymentStage] = useState<AdminInvoice['payment_stage']>('full');
  const [stageLabel, setStageLabel] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [invoiceMode, setInvoiceMode] = useState<'test' | 'live'>(defaultMode);
  const [note, setNote] = useState('');
  const [issueImmediately, setIssueImmediately] = useState(true);
  const [items, setItems] = useState<Array<{ name: string; description: string; quantity: number; unitNaira: string }>>([
    { name: 'Website design & build milestone', description: '', quantity: 1, unitNaira: '100000' },
  ]);
  const [previewInv, setPreviewInv] = useState<AdminInvoice | null>(null);
  const [attachTarget, setAttachTarget] = useState<AdminInvoice | null>(null);
  const [attachPrq, setAttachPrq] = useState('');
  const [attachUrl, setAttachUrl] = useState('');
  const [retryModal, setRetryModal] = useState<{
    invoice: AdminInvoice;
    emailType: 'invoice' | 'receipt';
    emailDraft: string;
    confirmNotInInbox: boolean;
    needsConfirm: boolean;
  } | null>(null);
  const [retryError, setRetryError] = useState('');
  const [copiedNotice, setCopiedNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!showNewModal) return;
    const preClientId = preselectedProject?.client_id || (clients.length > 0 ? clients[0].id : 'new');
    setClientId(preClientId);
    const matchedClient =
      preselectedProject?.client || clients.find((c) => c.id === preClientId) || null;
    setClientEmailEdit(matchedClient?.email || '');
    setProjectId(preselectedProject?.id || '');
    setQuoteRef(preselectedProject?.reference || '');
    setDueDate(preselectedProject?.due_date || '');
    setInvoiceMode(
      canUseLive && (preselectedProject?.mode === 'live' || paystackMode === 'live') ? 'live' : 'test',
    );
    setStageLabel('');
    setPaymentStage('full');
    setNote('');
    setNewClient({ businessName: '', contactName: '', email: '', phone: '' });
    if (preselectedProject) {
      const amountNaira = Math.max(100, Math.round((preselectedProject.approved_quote_kobo || 10_000_000) / 100));
      setItems([
        {
          name: preselectedProject.title || 'Website build milestone',
          description: (preselectedProject.scope_summary || '').slice(0, 260),
          quantity: 1,
          unitNaira: String(amountNaira),
        },
      ]);
    } else {
      setItems([{ name: 'Website design & build milestone', description: '', quantity: 1, unitNaira: '100000' }]);
    }
    setFormError('');
  }, [showNewModal, preselectedProject, clients, canUseLive, paystackMode]);

  const selectedClientRecord = clients.find((c) => c.id === clientId) || null;
  const effectiveCustomerEmail =
    clientId === 'new' || !clientId ? newClient.email.trim() : clientEmailEdit.trim();

  const computedTotalKobo = items.reduce((sum, it) => {
    const qty = Math.max(1, Math.trunc(Number(it.quantity) || 1));
    const unitKobo = Math.max(0, Math.round((Number(it.unitNaira) || 0) * 100));
    return sum + qty * unitKobo;
  }, 0);

  async function submitNewInvoice(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const effectiveClientId = clientId || 'new';
    if (effectiveClientId === 'new' && !newClient.email.trim() && !newClient.phone.trim()) {
      setFormError('Enter an email address or WhatsApp number for the new client.');
      return;
    }
    setFormError('');
    setBusy(true);
    try {
      await onCreateInvoice({
        clientId: effectiveClientId === 'new' ? '' : effectiveClientId,
        clientEmail: effectiveClientId !== 'new' && clientEmailEdit.trim() ? clientEmailEdit.trim() : undefined,
        newClient: effectiveClientId === 'new' ? newClient : undefined,
        projectId,
        quoteRef,
        paymentStage,
        stageLabel,
        dueDate,
        mode: canUseLive ? invoiceMode : 'test',
        note,
        issueImmediately,
        lineItems: items.map((it) => ({
          name: it.name.trim(),
          description: it.description.trim(),
          quantity: Math.max(1, Math.trunc(Number(it.quantity) || 1)),
          unitAmountKobo: Math.max(0, Math.round((Number(it.unitNaira) || 0) * 100)),
        })),
      });
      onCloseNewModal();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create invoice.');
    } finally {
      setBusy(false);
    }
  }

  async function openShareModal(inv: AdminInvoice) {
    try {
      const tok =
        lastCreatedToken?.invoiceNumber === inv.invoice_number
          ? lastCreatedToken.token
          : await onInvoiceAction(inv.id, 'issue_token');
      if (!tok) throw new Error('Unable to prepare invoice link.');
      const url = window.location.origin + '/#' + new URLSearchParams({ invoice: inv.invoice_number, token: tok });
      const client = inv.client || clients.find((c) => c.id === inv.client_id);
      const lines = [
        `Hello ${client?.contact_name || client?.business_name || 'there'},`,
        '',
        'Thank you for choosing Dara Digital Build. Your website project invoice is ready.',
        '',
        `Invoice: ${inv.invoice_number}`,
        `Amount: ${formatNgnFromKobo(inv.amount_due_kobo)}`,
        `Due: ${inv.due_date ? formatLagosDate(inv.due_date) : 'Upon receipt'}`,
        '',
        'View, download PDF, or pay securely online:',
        url,
      ];
      if (inv.mode === 'test') {
        lines.push('', 'Note: This is a Test Mode invoice; no real payment will be charged.');
      }
      lines.push('', 'Kind regards,', 'Dara Digital Build');
      const message = lines.join('\n');
      let phone = (client?.phone || '').replace(/[^0-9]/g, '');
      if (phone.startsWith('0') && phone.length === 11) phone = '234' + phone.slice(1);
      setCopiedNotice('');
      setShare({
        invoiceId: inv.id,
        url,
        message,
        email: client?.email || '',
        phone,
        number: inv.invoice_number,
      });
    } catch (err) {
      setCopiedNotice(err instanceof Error ? err.message : 'Unable to prepare invoice link.');
    }
  }

  function triggerEmailRetry(inv: AdminInvoice, emailType: 'invoice' | 'receipt') {
    if (!onRetryEmail) return;
    const summary = emailType === 'receipt' ? inv.emailOutbox?.receipt : inv.emailOutbox?.invoice;
    const client = inv.client || clients.find((c) => c.id === inv.client_id);
    const hasEmail = Boolean(client?.email);
    const needsConfirm = Boolean(summary?.ambiguousDelivery || summary?.status === 'sending');
    if (hasEmail && !needsConfirm && summary?.status !== 'failed') {
      void (async () => {
        setBusy(true);
        try {
          await onRetryEmail(inv.id, emailType, {});
        } finally {
          setBusy(false);
        }
      })();
      return;
    }
    setRetryError('');
    setRetryModal({
      invoice: inv,
      emailType,
      emailDraft: client?.email || '',
      confirmNotInInbox: false,
      needsConfirm,
    });
  }

  return (
    <div className="dbd-admin-stack">
      <section className="dbd-admin-panel">
        <div className="dbd-admin-panel-head">
          <div>
            <h2>Invoices</h2>
            <p>
              Approve itemized NGN milestones, email branded invoice &amp; receipt PDFs automatically, and share secure Paystack payment links.
            </p>
          </div>
          <div className="dbd-admin-btn-row">
            <button type="button" className="btn btn-outline-dark" onClick={onExportCsv}>
              Export CSV
            </button>
            <button type="button" className="btn btn-blue" onClick={onOpenNewModal}>
              <Plus size={15} aria-hidden="true" /> New invoice
            </button>
          </div>
        </div>

        {(copiedNotice || lastCreatedToken) && (
          <div className="dbd-admin-alert-ok" role="status" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <span>
              {copiedNotice ||
                `Invoice ${lastCreatedToken!.invoiceNumber} issued. Private customer link and PDF are ready.`}
            </span>
            {lastCreatedToken &&
              invoices.find((i) => i.invoice_number === lastCreatedToken.invoiceNumber && i.status !== 'draft' && i.status !== 'void') && (
                <button
                  type="button"
                  className="btn btn-blue"
                  onClick={() => void openShareModal(invoices.find((i) => i.invoice_number === lastCreatedToken.invoiceNumber)!)}
                >
                  Share invoice link
                </button>
              )}
          </div>
        )}

        {invoices.length === 0 ? (
          <p className="dbd-admin-empty">No invoices created yet.</p>
        ) : (
          <div className="dbd-admin-table-wrap">
            <table className="dbd-admin-table">
              <thead>
                <tr>
                  <th>Invoice / Quote</th>
                  <th>Client &amp; Stage</th>
                  <th>Amount Due</th>
                  <th>Paid / Balance</th>
                  <th>Status &amp; Email</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => {
                  const invOutbox = inv.emailOutbox?.invoice;
                  const recOutbox = inv.emailOutbox?.receipt;
                  const hasEmail = Boolean(inv.client?.email);
                  return (
                    <tr key={inv.id}>
                      <td>
                        <strong>{inv.invoice_number}</strong>
                        <small>
                          {inv.quote_ref} · {inv.mode.toUpperCase()}
                        </small>
                      </td>
                      <td>
                        <strong>{inv.clientName || inv.client?.business_name || 'Client'}</strong>
                        <small>{inv.stage_label}</small>
                      </td>
                      <td className="dbd-admin-tabular">{formatNgnFromKobo(inv.amount_due_kobo)}</td>
                      <td className="dbd-admin-tabular">
                        {formatNgnFromKobo(inv.amount_paid_kobo)} / {formatNgnFromKobo(inv.balance_kobo)}
                      </td>
                      <td>
                        <span className={`dbd-admin-status is-${inv.status}`}>{inv.status}</span>
                        {inv.status !== 'draft' && inv.status !== 'void' && (
                          <small>
                            Inv email:{' '}
                            {invOutbox?.status === 'sent'
                              ? 'Sent'
                              : invOutbox?.status === 'failed'
                                ? 'Failed'
                                : invOutbox?.status === 'sending'
                                  ? 'Check inbox'
                                  : hasEmail
                                    ? 'Not sent'
                                    : 'No client email'}
                          </small>
                        )}
                        {inv.status === 'paid' && inv.receipt && (
                          <small>
                            Rcpt email:{' '}
                            {recOutbox?.status === 'sent'
                              ? 'Sent'
                              : recOutbox?.status === 'failed'
                                ? 'Failed'
                                : recOutbox?.status === 'sending'
                                  ? 'Check inbox'
                                  : hasEmail
                                    ? 'Pending'
                                    : 'No client email'}
                          </small>
                        )}
                      </td>
                      <td>
                        <div className="dbd-admin-table-actions">
                          <button type="button" className="dbd-admin-link-btn" onClick={() => setPreviewInv(inv)}>
                            View
                          </button>
                          {!isSandbox && onDownloadPdf && (
                            <button
                              type="button"
                              className="dbd-admin-link-btn"
                              disabled={busy}
                              onClick={async () => {
                                setBusy(true);
                                try {
                                  await onDownloadPdf(inv.id, 'invoice');
                                } finally {
                                  setBusy(false);
                                }
                              }}
                            >
                              <Download size={12} aria-hidden="true" /> PDF
                            </button>
                          )}
                          {!isSandbox && onDownloadPdf && inv.status === 'paid' && inv.receipt && (
                            <button
                              type="button"
                              className="dbd-admin-link-btn"
                              disabled={busy}
                              onClick={async () => {
                                setBusy(true);
                                try {
                                  await onDownloadPdf(inv.id, 'receipt');
                                } finally {
                                  setBusy(false);
                                }
                              }}
                            >
                              <Download size={12} aria-hidden="true" /> Receipt PDF
                            </button>
                          )}
                          {inv.status === 'draft' && (
                            <button type="button" className="dbd-admin-link-btn" onClick={() => onInvoiceAction(inv.id, 'issue')}>
                              Issue &amp; send
                            </button>
                          )}
                          {!isSandbox && onRetryEmail && inv.status !== 'draft' && inv.status !== 'void' && invOutbox?.status !== 'sent' && (
                            <button
                              type="button"
                              className="dbd-admin-link-btn"
                              disabled={busy}
                              onClick={() => triggerEmailRetry(inv, 'invoice')}
                            >
                              <RefreshCw size={12} aria-hidden="true" /> {invOutbox ? 'Retry email' : 'Email PDF'}
                            </button>
                          )}
                          {!isSandbox && onRetryEmail && inv.status === 'paid' && inv.receipt && recOutbox?.status !== 'sent' && (
                            <button
                              type="button"
                              className="dbd-admin-link-btn"
                              disabled={busy}
                              onClick={() => triggerEmailRetry(inv, 'receipt')}
                            >
                              <Mail size={12} aria-hidden="true" /> Email receipt
                            </button>
                          )}
                          {inv.status !== 'paid' && inv.status !== 'void' && (
                            <>
                              <button type="button" className="dbd-admin-link-btn" onClick={() => onInvoiceAction(inv.id, 'void')}>
                                Void
                              </button>
                              <button type="button" className="dbd-admin-link-btn" onClick={() => onInvoiceAction(inv.id, 'reissue')}>
                                Duplicate
                              </button>
                            </>
                          )}
                          {inv.status !== 'draft' && inv.status !== 'void' && (
                            <button type="button" className="dbd-admin-link-btn" onClick={() => void openShareModal(inv)}>
                              <MessageCircle size={12} aria-hidden="true" /> Share
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showNewModal && (
        <div className="dbd-admin-modal-backdrop" role="dialog" aria-modal="true" aria-label="Create owner invoice">
          <div className="dbd-admin-modal is-wide">
            <div className="dbd-admin-panel-head">
              <div>
                <h3>Create &amp; send invoice</h3>
                <p>
                  {canUseLive
                    ? 'Configure client, itemized deliverables in NGN, and billing mode.'
                    : 'Choose client, review itemized scope in NGN, and issue your invoice.'}
                </p>
              </div>
              <button type="button" className="dbd-admin-close" onClick={onCloseNewModal}>
                Close
              </button>
            </div>
            <form className="dbd-admin-form-grid" onSubmit={submitNewInvoice}>
              <div className="dbd-admin-two-col">
                <label>
                  Client
                  <select
                    value={clientId || 'new'}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setClientId(nextId);
                      setProjectId('');
                      const cli = clients.find((c) => c.id === nextId);
                      setClientEmailEdit(cli?.email || '');
                    }}
                  >
                    <option value="new">+ Add a new client</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.business_name} ({c.contact_name})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Linked project (optional)
                  <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                    <option value="">None</option>
                    {projects
                      .filter((p) => p.client_id === clientId)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.reference} — {p.title}
                        </option>
                      ))}
                  </select>
                </label>
              </div>

              {clientId !== 'new' && selectedClientRecord && (
                <label>
                  Client email (for PDF invoice, receipt &amp; Paystack checkout)
                  <input
                    type="email"
                    placeholder="client@business.com"
                    value={clientEmailEdit}
                    onChange={(e) => setClientEmailEdit(e.target.value)}
                  />
                </label>
              )}

              {(clientId === 'new' || !clientId) && (
                <div className="dbd-admin-two-col">
                  <label>
                    Business name
                    <input
                      required
                      value={newClient.businessName}
                      onChange={(e) => setNewClient({ ...newClient, businessName: e.target.value })}
                    />
                  </label>
                  <label>
                    Contact name
                    <input
                      required
                      value={newClient.contactName}
                      onChange={(e) => setNewClient({ ...newClient, contactName: e.target.value })}
                    />
                  </label>
                  <label>
                    Email
                    <input
                      type="email"
                      value={newClient.email}
                      onChange={(e) => setNewClient({ ...newClient, email: e.target.value })}
                    />
                  </label>
                  <label>
                    WhatsApp number
                    <input
                      type="tel"
                      value={newClient.phone}
                      onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })}
                    />
                  </label>
                </div>
              )}

              <div className="dbd-admin-two-col">
                <label>
                  Payment stage
                  <select
                    value={paymentStage}
                    onChange={(e) => setPaymentStage(e.target.value as AdminInvoice['payment_stage'])}
                  >
                    <option value="deposit">Deposit</option>
                    <option value="balance">Balance</option>
                    <option value="full">Full payment</option>
                    <option value="other">Custom milestone</option>
                  </select>
                </label>
                <label>
                  Due date (optional)
                  <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                </label>
              </div>

              <div className="dbd-admin-two-col">
                <label>
                  Custom stage label (optional)
                  <input
                    placeholder="e.g. Milestone 1 — Design & Core Build"
                    value={stageLabel}
                    onChange={(e) => setStageLabel(e.target.value)}
                    maxLength={120}
                  />
                </label>
                <label>
                  Gateway mode
                  {canUseLive ? (
                    <select value={invoiceMode} onChange={(e) => setInvoiceMode(e.target.value as 'test' | 'live')}>
                      <option value="test">Test Mode (no real charge)</option>
                      <option value="live">Live Mode (real NGN payment)</option>
                    </select>
                  ) : (
                    <input readOnly value="Test Mode only (live payments currently off)" />
                  )}
                </label>
              </div>

              <div className="dbd-admin-items-builder">
                <div className="dbd-admin-panel-head">
                  <strong>Line items</strong>
                  <button
                    type="button"
                    className="dbd-admin-link-btn"
                    onClick={() =>
                      setItems((prev) => [...prev, { name: '', description: '', quantity: 1, unitNaira: '10000' }])
                    }
                  >
                    + Add item
                  </button>
                </div>
                <div className="dbd-admin-item-row dbd-admin-item-labels">
                  <span>Service</span>
                  <span>Qty</span>
                  <span>Price (₦)</span>
                </div>
                {items.map((it, idx) => (
                  <div key={idx} className="dbd-admin-item-row">
                    <input
                      aria-label={`Item ${idx + 1} name`}
                      placeholder="Deliverable name"
                      required
                      value={it.name}
                      onChange={(e) =>
                        setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r)))
                      }
                    />
                    <input
                      type="number"
                      min={1}
                      aria-label={`Item ${idx + 1} quantity`}
                      value={it.quantity}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, quantity: Number(e.target.value) } : r)),
                        )
                      }
                    />
                    <input
                      type="number"
                      min={100}
                      step="100"
                      aria-label={`Item ${idx + 1} amount in Naira`}
                      value={it.unitNaira}
                      onChange={(e) =>
                        setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, unitNaira: e.target.value } : r)))
                      }
                    />
                    {items.length > 1 && (
                      <button
                        type="button"
                        aria-label="Remove item"
                        className="dbd-admin-icon-btn"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
                <p className="dbd-admin-total-line">
                  Total due: <strong className="dbd-admin-tabular">{formatNgnFromKobo(computedTotalKobo)}</strong>
                </p>
              </div>

              <label>
                Note (optional)
                <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} />
              </label>

              <label className="dbd-admin-checkbox-row">
                <input
                  type="checkbox"
                  checked={issueImmediately}
                  onChange={(e) => setIssueImmediately(e.target.checked)}
                />
                <span>
                  {effectiveCustomerEmail
                    ? 'Issue invoice and email PDF to customer immediately (uncheck to save a draft)'
                    : 'Issue invoice now (uncheck to save a draft)'}
                </span>
              </label>

              {formError && (
                <p className="field-error" role="alert">
                  {formError}
                </p>
              )}
              <div className="dbd-invoice-sticky-actions">
                <button type="submit" className="btn btn-blue" disabled={busy || computedTotalKobo <= 0}>
                  {busy
                    ? 'Saving…'
                    : issueImmediately
                      ? effectiveCustomerEmail
                        ? 'Create & send invoice'
                        : 'Create & issue invoice'
                      : 'Save invoice draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {share && (
        <div className="dbd-admin-modal-backdrop" role="dialog" aria-modal="true" aria-label="Share invoice">
          <div className="dbd-admin-modal">
            <div className="dbd-admin-panel-head">
              <h3>Share {share.number}</h3>
              <button className="dbd-admin-close" onClick={() => setShare(null)}>
                Close
              </button>
            </div>
            <p>Send the customer’s private invoice portal link via WhatsApp, Gmail, or copy it directly.</p>
            <label className="dbd-admin-share-message">
              Invoice message
              <textarea
                aria-label="Invoice message"
                readOnly
                rows={10}
                value={share.message}
                onFocus={(e) => e.currentTarget.select()}
              />
            </label>
            <div className="dbd-admin-btn-row">
              <a
                className="btn btn-blue"
                target="_blank"
                rel="noopener noreferrer"
                href={`https://wa.me/${share.phone}?text=${encodeURIComponent(share.message)}`}
              >
                <MessageCircle size={16} /> WhatsApp
              </a>
              <a
                className="btn btn-outline-dark"
                target="_blank"
                rel="noopener noreferrer"
                href={`https://mail.google.com/mail/?view=cm&fs=1&tf=1&to=${encodeURIComponent(share.email)}&su=${encodeURIComponent('DBD Invoice ' + share.number)}&body=${encodeURIComponent(share.message)}`}
                onClick={() => {
                  void navigator.clipboard
                    ?.writeText(share.message)
                    .then(() =>
                      setCopiedNotice('Full message copied. If Gmail opens with an empty body, paste it before sending.'),
                    )
                    .catch(() =>
                      setCopiedNotice('Select and copy the full message above if Gmail does not fill it in.'),
                    );
                }}
              >
                <Mail size={16} /> Open Gmail draft
              </a>
              {!isSandbox && onDownloadPdf && (
                <button
                  type="button"
                  className="btn btn-outline-dark"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onDownloadPdf(share.invoiceId, 'invoice');
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <Download size={16} /> Download PDF
                </button>
              )}
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(share.url);
                    setCopiedNotice('Invoice link copied.');
                  } catch {
                    setCopiedNotice('Copy the link from the message above.');
                  }
                }}
              >
                <Copy size={16} /> Copy link
              </button>
            </div>
            {copiedNotice && <p role="status">{copiedNotice}</p>}
          </div>
        </div>
      )}

      {retryModal && onRetryEmail && (
        <div className="dbd-admin-modal-backdrop" role="dialog" aria-modal="true" aria-label="Retry customer billing email">
          <div className="dbd-admin-modal">
            <div className="dbd-admin-panel-head">
              <div>
                <h3>
                  {retryModal.emailType === 'receipt' ? 'Email Receipt PDF' : 'Email Invoice PDF'} —{' '}
                  {retryModal.invoice.invoice_number}
                </h3>
                <p>{retryModal.invoice.clientName || retryModal.invoice.client?.business_name || 'Client'}</p>
              </div>
              <button type="button" className="dbd-admin-close" onClick={() => setRetryModal(null)}>
                Close
              </button>
            </div>
            <div className="dbd-admin-form-grid">
              <label>
                Customer email address
                <input
                  type="email"
                  required
                  placeholder="client@business.com"
                  value={retryModal.emailDraft}
                  onChange={(e) => {
                    setRetryModal({ ...retryModal, emailDraft: e.target.value });
                    setRetryError('');
                  }}
                />
              </label>
              {retryModal.needsConfirm && (
                <label className="dbd-admin-checkbox-row">
                  <input
                    type="checkbox"
                    checked={retryModal.confirmNotInInbox}
                    onChange={(e) => {
                      setRetryModal({ ...retryModal, confirmNotInInbox: e.target.checked });
                      setRetryError('');
                    }}
                  />
                  <span>Customer confirmed the previous email was not received in inbox/spam.</span>
                </label>
              )}
              {retryError && (
                <p className="field-error" role="alert">
                  {retryError}
                </p>
              )}
              <button
                type="button"
                className="btn btn-blue"
                disabled={busy || !retryModal.emailDraft.trim() || (retryModal.needsConfirm && !retryModal.confirmNotInInbox)}
                onClick={async () => {
                  setBusy(true);
                  setRetryError('');
                  try {
                    await onRetryEmail(retryModal.invoice.id, retryModal.emailType, {
                      clientEmail: retryModal.emailDraft.trim(),
                      confirmNotInInbox: retryModal.confirmNotInInbox,
                    });
                    setRetryModal(null);
                  } catch (err) {
                    setRetryError(err instanceof Error ? err.message : 'Unable to send customer email.');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Mail size={15} /> {busy ? 'Sending…' : 'Send PDF email now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {attachTarget && (
        <div className="dbd-admin-modal-backdrop" role="dialog" aria-modal="true" aria-label="Attach Paystack link">
          <div className="dbd-admin-modal">
            <div className="dbd-admin-panel-head">
              <h3>Link Paystack Request — {attachTarget.invoice_number}</h3>
              <button type="button" className="dbd-admin-close" onClick={() => setAttachTarget(null)}>
                Close
              </button>
            </div>
            <div className="dbd-admin-form-grid">
              <label>
                Paystack Payment Request code (PRQ_...)
                <input value={attachPrq} onChange={(e) => setAttachPrq(e.target.value)} placeholder="PRQ_..." />
              </label>
              <label>
                Payment link (copy from Paystack)
                <input
                  type="url"
                  value={attachUrl}
                  onChange={(e) => setAttachUrl(e.target.value)}
                  placeholder="https://paystack.com/..."
                />
              </label>
              <button
                type="button"
                className="btn btn-blue"
                disabled={!attachPrq.trim() || !attachUrl.trim() || busy}
                onClick={async () => {
                  setBusy(true);
                  setFormError('');
                  try {
                    await onInvoiceAction(attachTarget.id, 'attach_paystack', {
                      paystackRequestCode: attachPrq,
                      hostedInvoiceUrl: attachUrl,
                    });
                    setAttachTarget(null);
                  } catch (err) {
                    setFormError(err instanceof Error ? err.message : 'Could not connect payment.');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Save payment link
              </button>
              {formError && <p role="alert">{formError}</p>}
            </div>
          </div>
        </div>
      )}

      {previewInv && (
        <div className="dbd-admin-modal-backdrop" role="dialog" aria-modal="true" aria-label={`Invoice ${previewInv.invoice_number}`}>
          <div className="dbd-admin-modal is-wide">
            <div className="dbd-admin-panel-head no-print">
              <h3>Branded Invoice Preview — {previewInv.invoice_number}</h3>
              <div className="dbd-admin-btn-row">
                {!isSandbox && onDownloadPdf && (
                  <button
                    type="button"
                    className="btn btn-blue"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await onDownloadPdf(previewInv.id, 'invoice');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Download size={15} /> Download Invoice PDF
                  </button>
                )}
                {!isSandbox && onDownloadPdf && previewInv.status === 'paid' && previewInv.receipt && (
                  <button
                    type="button"
                    className="btn btn-blue"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await onDownloadPdf(previewInv.id, 'receipt');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Download size={15} /> Download Receipt PDF
                  </button>
                )}
                <button type="button" className="btn btn-outline-dark" onClick={() => window.print()}>
                  <Printer size={15} /> Print
                </button>
                <button type="button" className="dbd-admin-close" onClick={() => setPreviewInv(null)}>
                  Close
                </button>
              </div>
            </div>
            <div className="dbd-print-sheet">
              {previewInv.mode !== 'live' && (
                <div className="dbd-print-watermark">TEST MODE ONLY — NOT A LIVE CHARGE OR TAX DOCUMENT</div>
              )}
              <div className="dbd-print-header">
                <div>
                  <div className="dbd-print-mark">&lt;D&gt; Dara Digital Build</div>
                  <p className="dbd-print-sub">Build. Transform. Grow.</p>
                  <p className="dbd-print-meta-line">odubiyidarasimi.work@gmail.com · 0806 398 8299</p>
                </div>
                <div className="dbd-print-title-block">
                  <span className={`dbd-doc-badge ${previewInv.status === 'paid' ? 'is-paid' : 'is-invoice'}`}>
                    {previewInv.status.toUpperCase()}
                  </span>
                  <h3>{previewInv.invoice_number}</h3>
                  <p className="dbd-print-meta-line">Issued: {formatLagosDate(previewInv.issued_at || previewInv.created_at)}</p>
                  <p className="dbd-print-meta-line">Due: {previewInv.due_date ? formatLagosDate(previewInv.due_date) : 'Upon receipt'}</p>
                </div>
              </div>
              <div className="dbd-print-parties">
                <div>
                  <h4>Billed To</h4>
                  <p>{previewInv.clientName || previewInv.client?.business_name}</p>
                  {previewInv.client?.email && <p>{previewInv.client.email}</p>}
                </div>
                <div>
                  <h4>Stage &amp; Quote</h4>
                  <p>{previewInv.stage_label}</p>
                  <p>Quote: {previewInv.quote_ref}</p>
                </div>
                <div>
                  <h4>Payment &amp; Mode</h4>
                  <p>Mode: {previewInv.mode.toUpperCase()}</p>
                  <p>{previewInv.paystack_request_code || 'Direct Paystack Checkout'}</p>
                  {previewInv.hosted_invoice_url && (
                    <a href={previewInv.hosted_invoice_url} target="_blank" rel="noopener noreferrer" className="dbd-admin-link-btn">
                      Open Paystack <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </div>
              {previewInv.items && previewInv.items.length > 0 && (
                <div className="dbd-print-table-wrap">
                  <table className="dbd-print-table">
                    <thead>
                      <tr>
                        <th>Deliverable</th>
                        <th>Qty</th>
                        <th>Unit</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewInv.items.map((it) => (
                        <tr key={it.id}>
                          <td>{it.name}</td>
                          <td>{it.quantity}</td>
                          <td>{formatNgnFromKobo(it.unit_amount_kobo)}</td>
                          <td>{formatNgnFromKobo(it.line_total_kobo)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="dbd-print-totals">
                <div>
                  <span>Amount Due</span>
                  <strong>{formatNgnFromKobo(previewInv.amount_due_kobo)}</strong>
                </div>
                <div>
                  <span>Paid</span>
                  <strong>{formatNgnFromKobo(previewInv.amount_paid_kobo)}</strong>
                </div>
                <div className="dbd-print-balance">
                  <span>Balance</span>
                  <strong>{formatNgnFromKobo(previewInv.balance_kobo)}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
