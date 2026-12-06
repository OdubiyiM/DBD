import { useState } from 'react';
import { Download, Printer, RotateCcw } from 'lucide-react';
import { site } from '../siteConfig';
import { downloadSafeHtmlDocument, escapeDocHtml } from '../components/InvoiceDocumentView';
import {
  formatLagosDate,
  formatNgnFromKobo,
  type AdminPayment,
  type AdminReceipt,
  type OverviewPayload,
} from './adminTypes';

export function AdminPayments({
  payments,
  receipts,
  reconciliation,
  isSandbox,
  onDownloadReceiptPdf,
  onRecordRefund,
  onExportCsv,
}: {
  payments: AdminPayment[];
  receipts: AdminReceipt[];
  reconciliation: OverviewPayload['reconciliation'] | null;
  isSandbox?: boolean;
  onDownloadReceiptPdf?: (invoiceId: string) => Promise<void>;
  onRecordRefund: (paymentId: string, refundKobo: number) => Promise<void>;
  onExportCsv: () => void;
}) {
  const [selectedReceipt, setSelectedReceipt] = useState<AdminReceipt | null>(null);
  const [refundTarget, setRefundTarget] = useState<AdminPayment | null>(null);
  const [refundNaira, setRefundNaira] = useState('');
  const [refundError, setRefundError] = useState('');
  const [busy, setBusy] = useState(false);

  function downloadSandboxReceiptHtml(rec: AdminReceipt) {
    const snap = rec.snapshot || {};
    const html = `
      <div class="watermark">TEST MODE RECEIPT — IMMUTABLE VERIFIED SNAPSHOT</div>
      <div class="head">
        <div>
          <strong style="font-size:18px">&lt;D&gt; Dara Digital Build</strong>
          <p style="margin:4px 0;font-size:13px;color:#475569">Payment Receipt Snapshot</p>
          <p style="margin:0;font-size:12px;color:#64748B">${escapeDocHtml(site.email)} · ${escapeDocHtml(site.whatsappDisplay)}</p>
        </div>
        <div style="text-align:right">
          <span class="badge paid">PAID (TEST)</span>
          <h3 style="margin:6px 0">${escapeDocHtml(rec.receipt_number)}</h3>
          <p style="margin:0;font-size:12px">Issued: ${escapeDocHtml(formatLagosDate(rec.issued_at, true))}</p>
        </div>
      </div>
      <div class="grid">
        <div><h4>Invoice Number</h4><p><strong>${escapeDocHtml(snap.invoiceNumber || '—')}</strong></p></div>
        <div><h4>Quote Ref</h4><p><strong>${escapeDocHtml(snap.quoteRef || '—')}</strong></p></div>
        <div><h4>Transaction Ref</h4><p><strong>${escapeDocHtml(snap.providerReference || '—')}</strong></p></div>
        <div><h4>Amount Paid</h4><p><strong>${escapeDocHtml(formatNgnFromKobo(Number(snap.amountDueKobo) || 0))}</strong></p></div>
      </div>
      <div class="foot">Immutable receipt snapshot recorded after server-side Paystack verification.</div>`;
    downloadSafeHtmlDocument(`${rec.receipt_number}.html`, `${rec.receipt_number} — Dara Digital Build`, html);
  }

  return (
    <div className="dbd-admin-stack">
      {reconciliation && (
        <section className="dbd-admin-panel">
          <div className="dbd-admin-panel-head">
            <div>
              <h2>Ledger reconciliation</h2>
              <p>Cross-checks net verified payments against invoice balances and immutable receipt snapshots.</p>
            </div>
            <span className={`dbd-admin-pill ${reconciliation.ledgerBalanced ? 'is-ok' : 'is-warn'}`}>
              {reconciliation.ledgerBalanced ? 'All ledger totals balanced' : 'Discrepancy detected'}
            </span>
          </div>
          <div className="dbd-admin-reconcile-grid">
            <div>
              <span>Verified payments</span>
              <strong className="dbd-admin-tabular">{formatNgnFromKobo(reconciliation.totalVerifiedPaymentsKobo)}</strong>
            </div>
            <div>
              <span>Recorded refunds</span>
              <strong className="dbd-admin-tabular">{formatNgnFromKobo(reconciliation.totalRefundedKobo)}</strong>
            </div>
            <div>
              <span>Net received</span>
              <strong className="dbd-admin-tabular">{formatNgnFromKobo(reconciliation.netPaymentsReceivedKobo)}</strong>
            </div>
            <div>
              <span>Invoice discrepancies</span>
              <strong className="dbd-admin-tabular">{reconciliation.invoiceBalanceDiscrepancies}</strong>
            </div>
          </div>
        </section>
      )}

      <section className="dbd-admin-panel">
        <div className="dbd-admin-panel-head">
          <div>
            <h2>Payments &amp; immutable receipts</h2>
            <p>Each verified payment issues one permanent snapshot receipt; refunds are recorded as explicit compensating adjustments.</p>
          </div>
          <button type="button" className="btn btn-outline-dark" onClick={onExportCsv}>
            Export CSV
          </button>
        </div>

        {payments.length === 0 ? (
          <p className="dbd-admin-empty">No verified payments recorded yet.</p>
        ) : (
          <div className="dbd-admin-table-wrap">
            <table className="dbd-admin-table">
              <thead>
                <tr>
                  <th>Transaction Ref</th>
                  <th>Invoice / Client</th>
                  <th>Amount</th>
                  <th>Refunded</th>
                  <th>Status</th>
                  <th>Verified</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => {
                  const rec = p.receipt || receipts.find((r) => r.payment_id === p.id) || null;
                  const maxRefundKobo = Math.max(0, p.amount_kobo - p.refunded_kobo);
                  return (
                    <tr key={p.id}>
                      <td>
                        <strong>{p.provider_reference}</strong>
                        <small>
                          {p.mode.toUpperCase()} · {p.request_code || p.provider}
                        </small>
                      </td>
                      <td>
                        <strong>{p.invoiceNumber || 'Invoice'}</strong>
                        <small>{p.clientName || ''}</small>
                      </td>
                      <td className="dbd-admin-tabular">{formatNgnFromKobo(p.amount_kobo)}</td>
                      <td className="dbd-admin-tabular">{formatNgnFromKobo(p.refunded_kobo)}</td>
                      <td>
                        <span className={`dbd-admin-status is-${p.status}`}>{p.status}</span>
                      </td>
                      <td>{formatLagosDate(p.verified_at || p.created_at, true)}</td>
                      <td>
                        <div className="dbd-admin-table-actions">
                          {rec && (
                            <>
                              <button type="button" className="dbd-admin-link-btn" onClick={() => setSelectedReceipt(rec)}>
                                Receipt
                              </button>
                              {!isSandbox && onDownloadReceiptPdf && (
                                <button
                                  type="button"
                                  className="dbd-admin-link-btn"
                                  disabled={busy}
                                  onClick={async () => {
                                    setBusy(true);
                                    try {
                                      await onDownloadReceiptPdf(rec.invoice_id);
                                    } finally {
                                      setBusy(false);
                                    }
                                  }}
                                >
                                  <Download size={12} aria-hidden="true" /> PDF
                                </button>
                              )}
                            </>
                          )}
                          {maxRefundKobo > 0 && p.status === 'succeeded' && (
                            <button
                              type="button"
                              className="dbd-admin-link-btn"
                              onClick={() => {
                                setRefundTarget(p);
                                setRefundNaira(String(Math.round(maxRefundKobo / 100)));
                              }}
                            >
                              <RotateCcw size={12} aria-hidden="true" /> Record refund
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

      {selectedReceipt && (
        <div className="dbd-admin-modal-backdrop" role="dialog" aria-modal="true" aria-label={`Receipt ${selectedReceipt.receipt_number}`}>
          <div className="dbd-admin-modal">
            <div className="dbd-admin-panel-head no-print">
              <h3>Immutable Branded Receipt — {selectedReceipt.receipt_number}</h3>
              <div className="dbd-admin-btn-row">
                {!isSandbox && onDownloadReceiptPdf ? (
                  <button
                    type="button"
                    className="btn btn-blue"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await onDownloadReceiptPdf(selectedReceipt.invoice_id);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Download size={15} /> Download Receipt PDF
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-outline-dark"
                    onClick={() => downloadSandboxReceiptHtml(selectedReceipt)}
                  >
                    <Download size={15} /> Download (.html)
                  </button>
                )}
                <button type="button" className="btn btn-outline-dark" onClick={() => window.print()}>
                  <Printer size={15} /> Print
                </button>
                <button type="button" className="dbd-admin-close" onClick={() => setSelectedReceipt(null)}>
                  Close
                </button>
              </div>
            </div>
            <div className="dbd-print-sheet">
              {selectedReceipt.mode !== 'live' && (
                <div className="dbd-print-watermark">TEST MODE RECEIPT — IMMUTABLE VERIFIED SNAPSHOT</div>
              )}
              <div className="dbd-print-header">
                <div>
                  <div className="dbd-print-mark">&lt;D&gt; Dara Digital Build</div>
                  <p className="dbd-print-sub">Payment Receipt Snapshot</p>
                </div>
                <div className="dbd-print-title-block">
                  <span className="dbd-doc-badge is-paid">
                    {selectedReceipt.mode === 'live' ? 'PAID' : 'PAID (TEST)'}
                  </span>
                  <h3>{selectedReceipt.receipt_number}</h3>
                  <p className="dbd-print-meta-line">Issued: {formatLagosDate(selectedReceipt.issued_at, true)}</p>
                </div>
              </div>
              <dl className="paystack-receipt-grid">
                <div>
                  <dt>Invoice Number</dt>
                  <dd>{String(selectedReceipt.snapshot?.invoiceNumber || '—')}</dd>
                </div>
                <div>
                  <dt>Quote Ref</dt>
                  <dd>{String(selectedReceipt.snapshot?.quoteRef || '—')}</dd>
                </div>
                <div>
                  <dt>Transaction Ref</dt>
                  <dd>{String(selectedReceipt.snapshot?.providerReference || '—')}</dd>
                </div>
                <div>
                  <dt>Amount Paid</dt>
                  <dd>{formatNgnFromKobo(Number(selectedReceipt.snapshot?.amountDueKobo) || 0)}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}

      {refundTarget && (
        <div className="dbd-admin-modal-backdrop" role="dialog" aria-modal="true" aria-label="Record explicit refund">
          <div className="dbd-admin-modal">
            <div className="dbd-admin-panel-head">
              <h3>
                Record {refundTarget.mode === 'live' ? 'Live' : 'Test'} Refund — {refundTarget.provider_reference}
              </h3>
              <button type="button" className="dbd-admin-close" onClick={() => setRefundTarget(null)}>
                Close
              </button>
            </div>
            <div className="dbd-admin-form-grid">
              <label>
                Refund amount (₦ NGN — max {formatNgnFromKobo(refundTarget.amount_kobo - refundTarget.refunded_kobo)})
                <input
                  type="number"
                  min={1}
                  max={Math.round((refundTarget.amount_kobo - refundTarget.refunded_kobo) / 100)}
                  value={refundNaira}
                  onChange={(e) => {
                    setRefundError('');
                    setRefundNaira(e.target.value);
                  }}
                />
              </label>
              {refundError && (
                <p role="alert" className="field-error">
                  {refundError}
                </p>
              )}
              <button
                type="button"
                className="btn btn-blue"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setRefundError('');
                  try {
                    await onRecordRefund(refundTarget.id, Math.round((Number(refundNaira) || 0) * 100));
                    setRefundTarget(null);
                  } catch (err) {
                    setRefundError(err instanceof Error ? err.message : 'Unable to record refund.');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Confirm refund adjustment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
