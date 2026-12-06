import { ArrowLeft, Download, Printer, ShieldCheck } from 'lucide-react';
import { site } from '../siteConfig';

export interface InvoiceLineItem {
  name: string;
  description?: string;
  quantity: number;
  unitAmountKobo: number;
  lineTotalKobo: number;
}

export interface InvoiceRecord {
  invoiceNumber: string;
  requestCode: string | null;
  quoteRef: string;
  paymentStage: string;
  customerName: string;
  customerEmailLabel: string;
  currency: 'NGN';
  mode?: 'test' | 'live';
  paystackReady?: boolean;
  issuedAt: string;
  dueDate: string;
  lineItems: InvoiceLineItem[];
  amountDueKobo: number;
  amountPaidKobo: number;
  balanceKobo: number;
  status: 'pending' | 'paid' | 'failed' | 'abandoned' | 'overdue' | 'void';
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

export function formatNairaFromKobo(kobo: number): string {
  return `₦${Math.round(kobo / 100).toLocaleString('en-NG')}`;
}

export function escapeDocHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadSafeHtmlDocument(filename: string, title: string, bodyHtml: string): void {
  const doc = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeDocHtml(title)}</title>
<style>
  body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#F8FAFC;color:#101827;margin:0;padding:24px}
  .sheet{max-width:760px;margin:0 auto;background:#fff;border:1px solid #CBD5E1;border-radius:14px;padding:24px}
  .watermark{background:#FEF3C7;color:#92400E;border:1px solid #F59E0B;border-radius:8px;padding:8px 12px;font-size:12px;font-weight:800;text-align:center;margin-bottom:18px}
  .head{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;border-bottom:1px solid #E2E8F0;padding-bottom:14px}
  .badge{display:inline-block;padding:4px 10px;border-radius:6px;font-size:11px;font-weight:800;background:#E0F2FE;color:#075985}
  .badge.paid{background:#ECFDF5;color:#065F46}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px;margin:18px 0}
  .grid h4{margin:0 0 6px;font-size:11px;text-transform:uppercase;color:#64748B}
  .grid p{margin:3px 0;font-size:13.5px}
  table{width:100%;border-collapse:collapse;margin:16px 0;font-size:13.5px}
  th,td{border-bottom:1px solid #E2E8F0;padding:10px 8px;text-align:left}
  th{background:#F8FAFC;font-size:12px;color:#475569;text-transform:uppercase}
  .totals{display:grid;gap:6px;max-width:300px;margin-left:auto;margin-top:12px;font-size:14px}
  .totals div{display:flex;justify-content:space-between}
  .totals .bal{border-top:2px solid #101827;padding-top:6px;font-weight:800}
  .foot{margin-top:20px;padding-top:12px;border-top:1px solid #E2E8F0;font-size:12px;color:#475569}
</style>
</head>
<body><article class="sheet">${bodyHtml}</article></body>
</html>`;
  const blob = new Blob([doc], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.replace(/[^A-Za-z0-9_.-]/g, '_');
  a.click();
  URL.revokeObjectURL(url);
}

export function InvoiceDocumentView({
  invoice,
  mode,
  pdfDownloadUrl,
  onBack,
}: {
  invoice: InvoiceRecord;
  mode: 'invoice' | 'receipt';
  pdfDownloadUrl?: string | null;
  onBack: () => void;
}) {
  // Never render a Payment Receipt unless server verification explicitly confirmed paid + receiptReady
  const isReceipt = mode === 'receipt';
  if (isReceipt && (!invoice.receiptReady || invoice.status !== 'paid' || !invoice.receiptNumber)) {
    return null;
  }

  const isTestMode = invoice.isSandboxDemo || invoice.mode !== 'live';

  function handleHtmlFallbackDownload() {
    const docNum = isReceipt ? invoice.receiptNumber || invoice.invoiceNumber : invoice.invoiceNumber;
    const rowsHtml = invoice.lineItems
      .map(
        (it) =>
          `<tr><td><strong>${escapeDocHtml(it.name)}</strong>${
            it.description ? `<br/><small>${escapeDocHtml(it.description)}</small>` : ''
          }</td><td>${escapeDocHtml(it.quantity)}</td><td>${escapeDocHtml(
            formatNairaFromKobo(it.unitAmountKobo),
          )}</td><td>${escapeDocHtml(formatNairaFromKobo(it.lineTotalKobo))}</td></tr>`,
      )
      .join('');

    const html = `
      ${isTestMode ? '<div class="watermark">TEST MODE DOCUMENT — NO REAL FINANCIAL CHARGE</div>' : ''}
      <div class="head">
        <div>
          <strong style="font-size:18px">&lt;D&gt; Dara Digital Build</strong>
          <p style="margin:4px 0;font-size:13px;color:#475569">Build. Transform. Grow. · Nigeria · Remote services</p>
          <p style="margin:0;font-size:12px;color:#64748B">${escapeDocHtml(site.email)} · WhatsApp: ${escapeDocHtml(site.whatsappDisplay)}</p>
        </div>
        <div style="text-align:right">
          <span class="badge ${isReceipt ? 'paid' : ''}">${isReceipt ? (isTestMode ? 'VERIFIED TEST RECEIPT' : 'PAYMENT RECEIPT') : 'PROJECT INVOICE'}</span>
          <h3 style="margin:6px 0">${escapeDocHtml(docNum)}</h3>
          <p style="margin:0;font-size:12px">Status: <strong>${escapeDocHtml(
            invoice.status === 'paid' ? (isTestMode ? 'PAID (TEST)' : 'PAID') : invoice.status.toUpperCase(),
          )}</strong></p>
        </div>
      </div>
      <div class="grid">
        <div>
          <h4>Billed To</h4>
          <p><strong>${escapeDocHtml(invoice.customerName)}</strong></p>
          <p>${escapeDocHtml(invoice.customerEmailLabel)}</p>
        </div>
        <div>
          <h4>Invoice &amp; Stage</h4>
          <p><strong>Invoice:</strong> ${escapeDocHtml(invoice.invoiceNumber)}</p>
          ${isReceipt && invoice.receiptNumber ? `<p><strong>Receipt:</strong> ${escapeDocHtml(invoice.receiptNumber)}</p>` : ''}
          <p><strong>Quote Ref:</strong> ${escapeDocHtml(invoice.quoteRef)}</p>
          <p><strong>Stage:</strong> ${escapeDocHtml(invoice.paymentStage)}</p>
        </div>
        <div>
          <h4>Dates &amp; References</h4>
          <p><strong>Issued:</strong> ${escapeDocHtml(invoice.issuedAt)}</p>
          <p><strong>Due:</strong> ${escapeDocHtml(invoice.dueDate)}</p>
          ${invoice.requestCode ? `<p><strong>Paystack PRQ:</strong> ${escapeDocHtml(invoice.requestCode)}</p>` : ''}
          ${isReceipt && invoice.transactionRef ? `<p><strong>Transaction Ref:</strong> ${escapeDocHtml(invoice.transactionRef)}</p>` : ''}
          ${isReceipt && invoice.verifiedAt ? `<p><strong>Verified:</strong> ${escapeDocHtml(invoice.verifiedAt)}</p>` : ''}
        </div>
      </div>
      <table>
        <thead><tr><th>Item</th><th>Qty</th><th>Unit (${escapeDocHtml(invoice.currency)})</th><th>Total (${escapeDocHtml(invoice.currency)})</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="totals">
        <div><span>Amount Due</span><strong>${escapeDocHtml(formatNairaFromKobo(invoice.amountDueKobo))}</strong></div>
        <div><span>Paid</span><strong>${escapeDocHtml(formatNairaFromKobo(invoice.amountPaidKobo))}</strong></div>
        <div class="bal"><span>Balance</span><strong>${escapeDocHtml(formatNairaFromKobo(invoice.balanceKobo))}</strong></div>
      </div>
      <div class="foot">${
        isReceipt
          ? 'Receipt issued strictly from server-side Paystack verification.'
          : 'Invoices are issued individually per agreed milestone in NGN.'
      }</div>`;

    downloadSafeHtmlDocument(`${docNum}.html`, `${docNum} — Dara Digital Build`, html);
  }

  return (
    <div className="dbd-doc-wrapper">
      <div className="dbd-doc-toolbar no-print">
        <button type="button" className="btn btn-outline-dark" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to Invoice Details
        </button>
        <div className="dbd-admin-btn-row">
          {pdfDownloadUrl ? (
            <a className="btn btn-blue" href={pdfDownloadUrl} download>
              <Download size={16} aria-hidden="true" /> Download {isReceipt ? 'Receipt' : 'Invoice'} PDF
            </a>
          ) : (
            <button type="button" className="btn btn-outline-dark" onClick={handleHtmlFallbackDownload}>
              <Download size={16} aria-hidden="true" /> Download {isReceipt ? 'Receipt' : 'Invoice'} (.html)
            </button>
          )}
          <button type="button" className="btn btn-outline-dark" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" /> Print
          </button>
        </div>
      </div>

      <article className="dbd-print-sheet" aria-label={isReceipt ? 'Verified Payment Receipt' : 'Approved Project Invoice'}>
        {isTestMode && (
          <div className="dbd-print-watermark">
            TEST DOCUMENT — NO REAL PAYMENT
          </div>
        )}

        <header className="dbd-print-header">
          <div className="dbd-print-brand">
            <div className="dbd-print-mark">&lt;D&gt; Dara Digital Build</div>
            <p className="dbd-print-sub">Build. Transform. Grow. · Nigeria · Remote services</p>
            <p className="dbd-print-meta-line">
              {site.email} · WhatsApp: {site.whatsappDisplay}
            </p>
          </div>

          <div className="dbd-print-title-block">
            <span className={`dbd-doc-badge ${isReceipt ? 'is-paid' : 'is-invoice'}`}>
              {isReceipt ? (isTestMode ? 'VERIFIED TEST RECEIPT' : 'VERIFIED RECEIPT') : 'APPROVED PROJECT INVOICE'}
            </span>
            <h3>{isReceipt ? invoice.receiptNumber : invoice.invoiceNumber}</h3>
            <p className="dbd-print-meta-line">
              Status:{' '}
              <strong>
                {invoice.status === 'paid'
                  ? isTestMode
                    ? 'PAID (TEST VERIFIED)'
                    : 'PAID'
                  : invoice.status.toUpperCase()}
              </strong>
            </p>
          </div>
        </header>

        <section className="dbd-print-parties">
          <div>
            <h4>Billed To (Owner-Approved Customer)</h4>
            <p>
              <strong>{invoice.customerName}</strong>
            </p>
            <p>{invoice.customerEmailLabel}</p>
          </div>
          <div>
            <h4>Invoice &amp; Stage Details</h4>
            <p>
              <strong>Invoice No:</strong> {invoice.invoiceNumber}
            </p>
            {isReceipt && invoice.receiptNumber && (
              <p>
                <strong>Receipt No:</strong> {invoice.receiptNumber}
              </p>
            )}
            <p>
              <strong>Quote Ref:</strong> {invoice.quoteRef}
            </p>
            <p>
              <strong>Payment Stage:</strong> {invoice.paymentStage}
            </p>
          </div>
          <div>
            <h4>Dates &amp; References</h4>
            <p>
              <strong>Issued:</strong> {invoice.issuedAt}
            </p>
            <p>
              <strong>Due Date:</strong> {invoice.dueDate}
            </p>
            {invoice.requestCode && (
              <p>
                <strong>Payment reference:</strong> <code>{invoice.requestCode}</code>
              </p>
            )}
            {isReceipt && invoice.transactionRef && (
              <p>
                <strong>Transaction Ref:</strong> <code>{invoice.transactionRef}</code>
              </p>
            )}
            {isReceipt && invoice.verifiedAt && (
              <p>
                <strong>Verified At:</strong> {invoice.verifiedAt.slice(0, 19).replace('T', ' ')} UTC
              </p>
            )}
          </div>
        </section>

        <div className="dbd-print-table-wrap">
          <table className="dbd-print-table">
            <thead>
              <tr>
                <th>Item &amp; Scope Description</th>
                <th>Qty</th>
                <th>Unit ({invoice.currency})</th>
                <th>Line Total ({invoice.currency})</th>
              </tr>
            </thead>
            <tbody>
              {invoice.lineItems.map((item, idx) => (
                <tr key={`${item.name}-${idx}`}>
                  <td>
                    <strong>{item.name}</strong>
                    {item.description && <small>{item.description}</small>}
                  </td>
                  <td>{item.quantity}</td>
                  <td>{formatNairaFromKobo(item.unitAmountKobo)}</td>
                  <td>{formatNairaFromKobo(item.lineTotalKobo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="dbd-print-totals">
          <div>
            <span>Amount Due ({invoice.currency})</span>
            <strong>{formatNairaFromKobo(invoice.amountDueKobo)}</strong>
          </div>
          <div>
            <span>Amount Paid (Test Verified)</span>
            <strong>{formatNairaFromKobo(invoice.amountPaidKobo)}</strong>
          </div>
          <div className="dbd-print-balance">
            <span>Remaining Invoice Balance</span>
            <strong>{formatNairaFromKobo(invoice.balanceKobo)}</strong>
          </div>
        </div>

        <footer className="dbd-print-footer">
          <p>
            <ShieldCheck size={14} aria-hidden="true" />{' '}
            {isReceipt
              ? 'Test payment confirmed. No real charge occurred.'
              : 'Thank you for choosing Dara Digital Build. Please contact us for any questions about your invoice.'}
          </p>
        </footer>
      </article>
    </div>
  );
}
