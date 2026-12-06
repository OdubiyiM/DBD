import { useEffect, useState, type FormEvent } from 'react';
import { Copy, ExternalLink, Mail, MessageCircle, Plus, Printer, Trash2 } from 'lucide-react';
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
  onOpenNewModal,
  onCloseNewModal,
  onCreateInvoice,
  onInvoiceAction,
  lastCreatedToken,
  onExportCsv,
}: {
  invoices: AdminInvoice[];
  clients: AdminClient[];
  projects: AdminProject[];
  preselectedProject: AdminProject | null;
  showNewModal: boolean;
  onOpenNewModal: () => void;
  onCloseNewModal: () => void;
  onCreateInvoice: (payload: {
    clientId: string;
    newClient?: { businessName: string; contactName: string; email: string; phone: string };
    projectId: string;
    quoteRef: string;
    paymentStage: AdminInvoice['payment_stage'];
    stageLabel: string;
    dueDate: string;
    paystackRequestCode: string;
    hostedInvoiceUrl: string;
    note: string;
    issueImmediately: boolean;
    lineItems: Array<{ name: string; description: string; quantity: number; unitAmountKobo: number }>;
  }) => Promise<void>;
  onInvoiceAction: (
    id: string,
    action: 'issue' | 'void' | 'reissue' | 'attach_paystack' | 'issue_token',
    extra?: { paystackRequestCode?: string; hostedInvoiceUrl?: string },
  ) => Promise<string | null>;
  lastCreatedToken: { invoiceNumber: string; token: string } | null;
  onExportCsv: () => void;
}) {
  const [clientId, setClientId] = useState(preselectedProject?.client_id || clients[0]?.id || '');
  const [newClient, setNewClient] = useState({ businessName: '', contactName: '', email: '', phone: '' });
  const [share, setShare] = useState<{url:string; message:string; email:string; phone:string; number:string}|null>(null);
  const [formError,setFormError]=useState('');
  const [projectId, setProjectId] = useState(preselectedProject?.id || '');
  const [quoteRef, setQuoteRef] = useState(preselectedProject?.reference || '');
  const [paymentStage, setPaymentStage] = useState<AdminInvoice['payment_stage']>('full');
  const [stageLabel, setStageLabel] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [prqCode, setPrqCode] = useState('');
  const [hostedUrl, setHostedUrl] = useState('');
  const [note, setNote] = useState('');
  const [issueImmediately, setIssueImmediately] = useState(true);
  const [items, setItems] = useState<Array<{ name: string; description: string; quantity: number; unitNaira: string }>>([
    { name: 'Website design & build milestone', description: '', quantity: 1, unitNaira: '100000' },
  ]);
  const [previewInv, setPreviewInv] = useState<AdminInvoice | null>(null);
  const [attachTarget, setAttachTarget] = useState<AdminInvoice | null>(null);
  const [attachPrq, setAttachPrq] = useState('');
  const [attachUrl, setAttachUrl] = useState('');
  const [copiedNotice, setCopiedNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!showNewModal) return;
    setClientId(preselectedProject?.client_id || 'new');
    setProjectId(preselectedProject?.id || '');
    setQuoteRef(preselectedProject?.reference || '');
    setNewClient({businessName:'',contactName:'',email:'',phone:''});
    setFormError('');
  }, [showNewModal, preselectedProject]);
  const computedTotalKobo = items.reduce((sum, it) => {
    const qty = Math.max(1, Math.trunc(Number(it.quantity) || 1));
    const unitKobo = Math.max(0, Math.round((Number(it.unitNaira) || 0) * 100));
    return sum + qty * unitKobo;
  }, 0);

  async function submitNewInvoice(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const effectiveClientId = clientId || 'new';
    if (effectiveClientId === "new" && !newClient.email.trim() && !newClient.phone.trim()) {setFormError("Enter an email or WhatsApp number."); return;}
    setFormError('');
    setBusy(true);
    try {
      await onCreateInvoice({
        clientId: effectiveClientId === "new" ? "" : effectiveClientId,
        newClient: effectiveClientId === "new" || !effectiveClientId ? newClient : undefined,
        projectId,
        quoteRef,
        paymentStage,
        stageLabel,
        dueDate,
        paystackRequestCode: prqCode,
        hostedInvoiceUrl: hostedUrl,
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
    } catch(err) {setFormError(err instanceof Error ? err.message : 'Unable to create invoice.');}
    finally {
      setBusy(false);
    }
  }

  async function copyScopedCustomerLink(inv: AdminInvoice) {
    try {
      const tok = lastCreatedToken?.invoiceNumber === inv.invoice_number ? lastCreatedToken.token : await onInvoiceAction(inv.id, 'issue_token');
      if (!tok) throw Error('Unable to prepare invoice link.');
      const url = window.location.origin + '/#' + new URLSearchParams({invoice:inv.invoice_number,token:tok});
      const client = inv.client || clients.find(c=>c.id===inv.client_id);
      const message = [
        `Hello ${client?.contact_name || client?.business_name || 'there'},`,
        '',
        'Thank you for choosing Dara Digital Build. Your website development invoice is ready.',
        '',
        `Invoice: ${inv.invoice_number}`,
        `Amount: ${formatNgnFromKobo(inv.amount_due_kobo)}`,
        `Due: ${inv.due_date ? formatLagosDate(inv.due_date) : 'Upon receipt'}`,
        '',
        'View or download your invoice:',
        url,
        '',
        'This is a test invoice; no real payment is due.',
        '',
        'Kind regards,',
        'Dara Digital Build',
      ].join('\n');
      let phone = (client?.phone || '').replace(/[^0-9]/g,'');
      if (phone.startsWith('0') && phone.length===11) phone='234'+phone.slice(1);
      setCopiedNotice('');
      setShare({url,message,email:client?.email||'',phone,number:inv.invoice_number});
    } catch(err) {setCopiedNotice(err instanceof Error ? err.message : 'Unable to prepare invoice link.');}
  }

  return (
    <div className="dbd-admin-stack">
      <section className="dbd-admin-panel">
        <div className="dbd-admin-panel-head">
          <div>
            <h2>Invoices</h2>
            <p>
              Create, preview and share professional website project invoices. Test payments only for now.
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
          <div className="dbd-admin-alert-ok" role="status">
            {copiedNotice ||
              `Invoice ${lastCreatedToken!.invoiceNumber} created. Select Share to send the private invoice link.`}
            {lastCreatedToken && invoices.find(i=>i.invoice_number===lastCreatedToken.invoiceNumber && i.status!=='draft' && i.status!=='void') && <button type="button" className="btn btn-blue" onClick={()=>void copyScopedCustomerLink(invoices.find(i=>i.invoice_number===lastCreatedToken.invoiceNumber)!)}>Share invoice</button>}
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
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <strong>{inv.invoice_number}</strong>
                      <small>{inv.quote_ref}</small>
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
                    </td>
                    <td>
                      <div className="dbd-admin-table-actions">
                        <button type="button" className="dbd-admin-link-btn" onClick={() => setPreviewInv(inv)}>
                          View
                        </button>
                        {inv.status === 'draft' && (
                          <button type="button" className="dbd-admin-link-btn" onClick={() => onInvoiceAction(inv.id, 'issue')}>
                            Issue
                          </button>
                        )}
                        {inv.status !== 'paid' && inv.status !== 'void' && (
                          <>
                            <button
                              type="button"
                              className="dbd-admin-link-btn"
                              onClick={() => {
                                setAttachTarget(inv);
                                setAttachPrq(inv.paystack_request_code || '');
                                setAttachUrl(inv.hosted_invoice_url || '');
                              }}
                            >
                              Connect payment
                            </button>
                            <button type="button" className="dbd-admin-link-btn" onClick={() => onInvoiceAction(inv.id, 'void')}>
                              Void
                            </button>
                            <button type="button" className="dbd-admin-link-btn" onClick={() => onInvoiceAction(inv.id, 'reissue')}>
                              Duplicate
                            </button>
                          </>
                        )}
                        {inv.status !== 'draft' && inv.status !== 'void' && <button type="button" className="dbd-admin-link-btn" onClick={() => copyScopedCustomerLink(inv)}>
                          <MessageCircle size={12} aria-hidden="true" /> Share
                        </button>}
                      </div>
                    </td>
                  </tr>
                ))}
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
                <h3>Create an invoice</h3>
                <p>Choose a client, add your services and set the price. Sandbox billing only.</p>
              </div>
              <button type="button" className="dbd-admin-close" onClick={onCloseNewModal}>
                Close
              </button>
            </div>
              <form className="dbd-admin-form-grid" onSubmit={submitNewInvoice}>
                <div className="dbd-admin-two-col">
                  <label>
                    Client
                    <select value={clientId || "new"} onChange={(e) => {setClientId(e.target.value);setProjectId("");}}>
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
                      {projects.filter(p=>p.client_id===(clientId || clients[0]?.id)).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.reference} — {p.title}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {(clientId === 'new' || !clientId) && <div className="dbd-admin-two-col">
                  <label>Business name<input required value={newClient.businessName} onChange={e=>setNewClient({...newClient,businessName:e.target.value})}/></label>
                  <label>Contact name<input required value={newClient.contactName} onChange={e=>setNewClient({...newClient,contactName:e.target.value})}/></label>
                  <label>Email<input type="email" value={newClient.email} onChange={e=>setNewClient({...newClient,email:e.target.value})}/></label>
                  <label>WhatsApp number<input type="tel" value={newClient.phone} onChange={e=>setNewClient({...newClient,phone:e.target.value})}/></label>
                </div>}
                <div className="dbd-admin-two-col">
                  <label>
                    Payment type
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
                  <div className="dbd-admin-item-row dbd-admin-item-labels"><span>Service</span><span>Qty</span><span>Price (₦)</span></div>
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
                  <span>Issue now (uncheck to save a draft)</span>
                </label>

                {formError && <p className="field-error" role="alert">{formError}</p>}
                <div className="dbd-invoice-sticky-actions"><button type="submit" className="btn btn-blue" disabled={busy || computedTotalKobo <= 0}>
                  {busy?'Saving…':issueImmediately ? 'Create invoice' : 'Save invoice draft'}
                </button></div>
              </form>
          </div>
        </div>
      )}

      {share && <div className="dbd-admin-modal-backdrop" role="dialog" aria-modal="true" aria-label="Share invoice"><div className="dbd-admin-modal">
        <div className="dbd-admin-panel-head"><h3>Share {share.number}</h3><button className="dbd-admin-close" onClick={()=>setShare(null)}>Close</button></div>
        <p>Choose where to open a draft message. Review the recipient and send it yourself.</p>
        <label className="dbd-admin-share-message">Invoice message
          <textarea aria-label="Invoice message" readOnly rows={10} value={share.message} onFocus={e=>e.currentTarget.select()}/>
        </label>
        <div className="dbd-admin-btn-row">
          <a className="btn btn-blue" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${share.phone}?text=${encodeURIComponent(share.message)}`}><MessageCircle size={16}/> WhatsApp</a>
          <a className="btn btn-outline-dark" target="_blank" rel="noopener noreferrer"
            href={`https://mail.google.com/mail/?view=cm&fs=1&tf=1&to=${encodeURIComponent(share.email)}&su=${encodeURIComponent('DBD Invoice '+share.number)}&body=${encodeURIComponent(share.message)}`}
            onClick={()=>{void navigator.clipboard?.writeText(share.message).then(()=>setCopiedNotice('Full message copied. If Gmail opens with an empty body, paste it before sending.')).catch(()=>setCopiedNotice('Select and copy the full message above if Gmail does not fill it in.'));}}>
            <Mail size={16}/> Open Gmail &amp; copy message
          </a>
          <button type="button" className="btn btn-outline-dark" onClick={async()=>{try{await navigator.clipboard.writeText(share.message);setCopiedNotice('Full invoice message copied. Paste it into the email body.');}catch{setCopiedNotice('Select and copy the full message above.');}}}><Copy size={16}/> Copy full message</button>
          <button type="button" className="btn btn-outline-dark" onClick={async()=>{try{await navigator.clipboard.writeText(share.url);setCopiedNotice('Invoice link copied.');}catch{setCopiedNotice('Copy the link from the message above.');}}}><Copy size={16}/> Copy link</button>
        </div>
        <p className="dbd-admin-empty">If Gmail opens an empty draft, paste the copied message into its body. To attach a PDF, save the invoice from its preview and attach the saved file in Gmail. Nothing is sent automatically.</p>
        {copiedNotice&&<p role="status">{copiedNotice}</p>}
      </div></div>}
      {attachTarget && (
        <div className="dbd-admin-modal-backdrop" role="dialog" aria-modal="true" aria-label="Attach Paystack link">
          <div className="dbd-admin-modal">
            <div className="dbd-admin-panel-head">
              <h3>Link Paystack Test Request — {attachTarget.invoice_number}</h3>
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
                  setBusy(true); setFormError('');
                  try { await onInvoiceAction(attachTarget.id, 'attach_paystack', {
                    paystackRequestCode: attachPrq,
                    hostedInvoiceUrl: attachUrl,
                  });
                  setAttachTarget(null); } catch(err) {setFormError(err instanceof Error ? err.message : 'Could not connect payment.');} finally {setBusy(false);}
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
                <button type="button" className="btn btn-outline-dark" onClick={() => window.print()}>
                  <Printer size={15} /> Print / PDF
                </button>
                <button type="button" className="dbd-admin-close" onClick={() => setPreviewInv(null)}>
                  Close
                </button>
              </div>
            </div>
            <div className="dbd-print-sheet">
              <div className="dbd-print-watermark">TEST MODE ONLY — NOT A LIVE CHARGE OR TAX DOCUMENT</div>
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
                </div>
                <div>
                  <h4>Stage &amp; Quote</h4>
                  <p>{previewInv.stage_label}</p>
                  <p>Quote: {previewInv.quote_ref}</p>
                </div>
                <div>
                  <h4>Gateway Ref</h4>
                  <p>{previewInv.paystack_request_code || 'Unlinked draft'}</p>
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
