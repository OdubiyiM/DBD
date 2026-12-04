import { ArrowLeft, Printer, ShieldCheck } from 'lucide-react';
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

export function InvoiceDocumentView({
  invoice,
  mode,
  onBack,
}: {
  invoice: InvoiceRecord;
  mode: 'invoice' | 'receipt';
  onBack: () => void;
}) {
  // Never render a Payment Receipt unless server verification explicitly confirmed paid + receiptReady
  const isReceipt = mode === 'receipt';
  if (isReceipt && (!invoice.receiptReady || invoice.status !== 'paid' || !invoice.receiptNumber)) {
    return null;
  }

  return (
    <div className="dbd-doc-wrapper">
      <div className="dbd-doc-toolbar no-print">
        <button type="button" className="btn btn-outline-dark" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to Invoice Details
        </button>
        <button type="button" className="btn btn-blue" onClick={() => window.print()}>
          <Printer size={16} aria-hidden="true" /> Print / Save {isReceipt ? 'Receipt' : 'Invoice'} PDF
        </button>
      </div>

      <article className="dbd-print-sheet" aria-label={isReceipt ? 'Verified Test Receipt' : 'Approved Test Invoice'}>
        <div className="dbd-print-watermark">
          TEST MODE SANDBOX — NOT A REAL FINANCIAL CHARGE OR TAX DOCUMENT
        </div>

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
              {isReceipt ? 'VERIFIED TEST RECEIPT' : 'APPROVED PROJECT INVOICE'}
            </span>
            <h3>{isReceipt ? invoice.receiptNumber : invoice.invoiceNumber}</h3>
            <p className="dbd-print-meta-line">
              Status:{' '}
              <strong>
                {invoice.status === 'paid'
                  ? 'PAID (TEST VERIFIED)'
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
                <strong>Paystack PRQ:</strong> <code>{invoice.requestCode}</code>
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
              ? 'Receipt issued strictly from server-side Paystack Test Mode verification (no real charge). No automatic email delivery is active.'
              : 'Invoices are issued individually per agreed milestone (deposit and balance invoices are separate). Payment amounts are locked server-side in kobo.'}
          </p>
        </footer>
      </article>
    </div>
  );
}
