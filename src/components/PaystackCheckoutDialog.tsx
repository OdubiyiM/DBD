import { useEffect, useState } from 'react';
import { CreditCard, FileText, MessageCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { waLink } from '../siteConfig';
import { Modal } from './Shared';
import { InvoiceDocumentView, formatNairaFromKobo, type InvoiceRecord } from './InvoiceDocumentView';

export function PaystackCheckoutDialog({ invoiceNumber, invoiceToken, onClose, onRequestQuoteFirst }: {
  initialCallbackRef?: string;
  initialRequestCode?: string;
  invoiceNumber?: string;
  invoiceToken?: string;
  onRequestQuoteFirst: () => void;
  onClose: () => void;
}) {
  const [invoice, setInvoice] = useState<InvoiceRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [document, setDocument] = useState<'invoice' | 'receipt' | null>(null);

  async function load() {
    if (!invoiceNumber || !invoiceToken) return;
    setBusy(true);
    setNotice('');
    try {
      const res = await fetch('/api/paystack/invoice?' + new URLSearchParams({ref:invoiceNumber,token:invoiceToken}), {cache:'no-store',referrerPolicy:'no-referrer'});
      const data = await res.json();
      if (!res.ok || !data.invoice) throw Error('This invoice link is unavailable. Please ask DBD for an updated link.');
      setInvoice(data.invoice);
      return data.invoice as InvoiceRecord;
    } catch {
      setNotice('We could not open this invoice. Please ask DBD for an updated link.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void load(); }, [invoiceNumber, invoiceToken]);

  async function verify() {
    if (!invoice?.requestCode || !invoiceNumber || !invoiceToken) return;
    setBusy(true); setNotice('');
    try {
      const verification = await fetch('/api/paystack/verify', {method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify({requestCode:invoice.requestCode,invoiceNumber,token:invoiceToken})});
      const refreshed = await load();
      if (!verification.ok) setNotice('Payment could not be confirmed. Please contact DBD if you have already paid.');
      else if (!refreshed?.receiptReady) setNotice('Payment is not confirmed yet. Please try again after paying.');
    } catch { setNotice('We could not check your payment. Please try again.'); }
    finally {setBusy(false);}
  }

  const paid = invoice?.status === 'paid' && invoice.receiptReady && !!invoice.receiptNumber;
  const safeUrl = (() => {
    try {
      const u = new URL(invoice?.hostedInvoiceUrl || '');
      return u.protocol === 'https:' && ['paystack.com','checkout.paystack.com'].includes(u.hostname) ? u.href : null;
    } catch { return null; }
  })();
  return <Modal title="Your DBD invoice" onClose={onClose}>
    <div className="paystack-modal-body">
      {document && invoice ? <InvoiceDocumentView invoice={invoice} mode={document} onBack={()=>setDocument(null)}/> : <>
        <div className="paystack-sandbox-banner"><ShieldCheck size={20}/><div><strong>Payment preview</strong><p>This is a test invoice. No real payment will be collected.</p></div></div>
        {busy && <p role="status">Checking your invoice…</p>}
        {notice && <p className="field-error" role="alert">{notice}</p>}
        {invoice ? <div className="paystack-quote-card">
          <div className="paystack-quote-top"><div><span className="paystack-ref-tag">{invoice.invoiceNumber}</span><h3>{invoice.customerName}</h3><p>{invoice.paymentStage} · Due {invoice.dueDate}</p></div><span className={'paystack-demo-pill'+(paid?' is-paid':'')}>{paid?'Paid':invoice.status==='void'?'Cancelled':'Awaiting payment'}</span></div>
          <div className="dbd-inv-items-box">{invoice.lineItems.map((item,i)=><div className="dbd-inv-item-row" key={i}><div><strong>{item.name}</strong>{item.description&&<small>{item.description}</small>}</div><span>{formatNairaFromKobo(item.lineTotalKobo)}</span></div>)}</div>
          <dl className="paystack-quote-metrics"><div><dt>Total</dt><dd>{formatNairaFromKobo(invoice.amountDueKobo)}</dd></div><div><dt>Paid</dt><dd>{formatNairaFromKobo(invoice.amountPaidKobo)}</dd></div><div><dt>Balance</dt><dd>{formatNairaFromKobo(invoice.balanceKobo)}</dd></div></dl>
          <div className="paystack-actions-row">
            {!paid && invoice.status==='pending' && safeUrl && <a className="btn btn-blue" href={safeUrl} target="_blank" rel="noopener noreferrer"><CreditCard size={16}/> Open test checkout</a>}
            {!paid && invoice.status==='pending' && !safeUrl && <p>Payment link not ready. Contact DBD for assistance.</p>}
            {!paid && invoice.requestCode && invoice.status==='pending' && <button className="btn btn-outline-dark" disabled={busy} onClick={verify}><RefreshCw size={16}/> Check payment status</button>}
            <button className="btn btn-outline-dark" onClick={()=>setDocument('invoice')}><FileText size={16}/> View invoice / PDF</button>
            {paid&&<button className="btn btn-blue" onClick={()=>setDocument('receipt')}><ShieldCheck size={16}/> View receipt / PDF</button>}
          </div>
        </div> : !busy && <p>Open the private invoice link sent to you by DBD on WhatsApp or email.</p>}
        <div className="paystack-footer-links">
          <a className="btn btn-outline-dark" href={waLink('Hello DBD, I need help with my website project invoice.')} target="_blank" rel="noopener noreferrer"><MessageCircle size={16}/> Contact DBD</a>
          {!invoice && <button className="btn btn-outline-dark" onClick={()=>{onClose();onRequestQuoteFirst();}}>Request a quote</button>}
        </div>
      </>}
    </div>
  </Modal>;
}
