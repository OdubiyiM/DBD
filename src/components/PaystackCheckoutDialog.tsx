import { useCallback, useEffect, useRef, useState } from 'react';
import { CreditCard, Download, FileText, MessageCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { waLink } from '../siteConfig';
import { Modal } from './Shared';
import { InvoiceDocumentView, formatNairaFromKobo, type InvoiceRecord } from './InvoiceDocumentView';

export function PaystackCheckoutDialog({
  initialCallbackRef,
  invoiceNumber,
  invoiceToken,
  onClose,
  onRequestQuoteFirst,
}: {
  initialCallbackRef?: string;
  initialRequestCode?: string;
  invoiceNumber?: string;
  invoiceToken?: string;
  onRequestQuoteFirst: () => void;
  onClose: () => void;
}) {
  const [invoice, setInvoice] = useState<InvoiceRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [payBusy, setPayBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [document, setDocument] = useState<'invoice' | 'receipt' | null>(null);
  const autoVerifiedRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    if (!invoiceNumber || !invoiceToken) return null;
    setBusy(true);
    setNotice('');
    try {
      const res = await fetch(
        '/api/paystack/invoice?' + new URLSearchParams({ ref: invoiceNumber, token: invoiceToken }),
        { cache: 'no-store', referrerPolicy: 'no-referrer' },
      );
      const data = await res.json();
      if (!res.ok || !data.invoice) {
        throw new Error(data?.message || 'This invoice link is unavailable. Please ask DBD for an updated link.');
      }
      const inv = data.invoice as InvoiceRecord;
      setInvoice(inv);
      return inv;
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'We could not open this invoice. Please ask DBD for an updated link.');
      return null;
    } finally {
      setBusy(false);
    }
  }, [invoiceNumber, invoiceToken]);

  const verify = useCallback(
    async (explicitRef?: string) => {
      if (!invoiceNumber || !invoiceToken) return;
      const referenceToUse = explicitRef || initialCallbackRef || invoice?.transactionRef || undefined;
      const requestCodeToUse = invoice?.requestCode || undefined;
      if (!referenceToUse && !requestCodeToUse) {
        setNotice('Start payment first or wait for payment confirmation.');
        return;
      }

      setBusy(true);
      setNotice('');
      try {
        const verification = await fetch('/api/paystack/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reference: referenceToUse,
            requestCode: requestCodeToUse,
            invoiceNumber,
            token: invoiceToken,
          }),
        });
        const vData = (await verification.json().catch(() => null)) as {
          verified?: boolean;
          message?: string;
          invoice?: InvoiceRecord;
        } | null;

        if (vData?.invoice) {
          setInvoice(vData.invoice);
        } else {
          await load();
        }

        if (!verification.ok) {
          setNotice(vData?.message || 'Payment could not be confirmed yet. Contact DBD if you have already paid.');
        } else if (!vData?.verified) {
          setNotice(vData?.message || 'Payment is not confirmed yet. Please try again shortly.');
        }
      } catch {
        setNotice('We could not check your payment right now. Please try again.');
      } finally {
        setBusy(false);
      }
    },
    [invoiceNumber, invoiceToken, initialCallbackRef, invoice?.transactionRef, invoice?.requestCode, load],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const inv = await load();
      if (!active || !inv) return;
      if (
        initialCallbackRef &&
        inv.status !== 'paid' &&
        !inv.isSandboxDemo &&
        autoVerifiedRef.current !== initialCallbackRef
      ) {
        autoVerifiedRef.current = initialCallbackRef;
        await verify(initialCallbackRef);
      }
    })();
    return () => {
      active = false;
    };
  }, [load, initialCallbackRef, verify]);

  async function handlePayWithPaystack() {
    if (!invoiceNumber || !invoiceToken || payBusy) return;
    setPayBusy(true);
    setNotice('');
    try {
      const res = await fetch('/api/paystack/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceNumber, token: invoiceToken }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        authorizationUrl?: string;
        message?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.authorizationUrl) {
        setNotice(data?.message || 'Unable to start Paystack checkout right now. Please contact DBD.');
        return;
      }
      const parsed = new URL(data.authorizationUrl);
      if (parsed.protocol === 'https:' && ['paystack.com', 'checkout.paystack.com'].includes(parsed.hostname)) {
        window.location.assign(parsed.href);
      } else {
        setNotice('Received an unexpected payment URL. Please contact Dara Digital Build.');
      }
    } catch {
      setNotice('Network error starting Paystack checkout. Please try again.');
    } finally {
      setPayBusy(false);
    }
  }

  const paid = invoice?.status === 'paid' && invoice.receiptReady && !!invoice.receiptNumber;
  const safeLegacyUrl = (() => {
    try {
      const u = new URL(invoice?.hostedInvoiceUrl || '');
      return u.protocol === 'https:' && ['paystack.com', 'checkout.paystack.com'].includes(u.hostname) ? u.href : null;
    } catch {
      return null;
    }
  })();

  const pdfInvoiceUrl =
    invoice && invoiceNumber && invoiceToken && !invoice.isSandboxDemo
      ? '/api/paystack/invoice?' + new URLSearchParams({ ref: invoiceNumber, token: invoiceToken, format: 'pdf', doc: 'invoice' })
      : null;
  const pdfReceiptUrl =
    paid && invoiceNumber && invoiceToken && !invoice?.isSandboxDemo
      ? '/api/paystack/invoice?' + new URLSearchParams({ ref: invoiceNumber, token: invoiceToken, format: 'pdf', doc: 'receipt' })
      : null;

  const isLive = invoice?.mode === 'live' && !invoice?.isSandboxDemo;

  return (
    <Modal title="Your DBD invoice" onClose={onClose}>
      <div className="paystack-modal-body">
        {document && invoice ? (
          <InvoiceDocumentView
            invoice={invoice}
            mode={document}
            pdfDownloadUrl={document === 'receipt' ? pdfReceiptUrl : pdfInvoiceUrl}
            onBack={() => setDocument(null)}
          />
        ) : (
          <>
            {isLive ? (
              <div className="paystack-sandbox-banner" style={{ background: '#F0F9FF', borderColor: '#7DD3FC', color: '#0C4A6E' }}>
                <ShieldCheck size={20} />
                <div>
                  <strong>Verified invoice checkout</strong>
                  <p>Card and bank transfers are processed securely by Paystack.</p>
                </div>
              </div>
            ) : (
              <div className="paystack-sandbox-banner">
                <ShieldCheck size={20} />
                <div>
                  <strong>Test invoice preview</strong>
                  <p>This invoice is in Paystack Test Mode. No real payment will be charged.</p>
                </div>
              </div>
            )}

            {(busy || payBusy) && <p role="status">{payBusy ? 'Opening secure Paystack checkout…' : 'Checking your invoice…'}</p>}
            {notice && (
              <p className="field-error" role="alert">
                {notice}
              </p>
            )}

            {invoice ? (
              <div className="paystack-quote-card">
                <div className="paystack-quote-top">
                  <div>
                    <span className="paystack-ref-tag">{invoice.invoiceNumber}</span>
                    <h3>{invoice.customerName}</h3>
                    <p>
                      {invoice.paymentStage} · Due {invoice.dueDate}
                    </p>
                  </div>
                  <span className={'paystack-demo-pill' + (paid ? ' is-paid' : '')}>
                    {paid ? 'Paid' : invoice.status === 'void' ? 'Cancelled' : 'Awaiting payment'}
                  </span>
                </div>

                <div className="dbd-inv-items-box">
                  {invoice.lineItems.map((item, i) => (
                    <div className="dbd-inv-item-row" key={i}>
                      <div>
                        <strong>{item.name}</strong>
                        {item.description && <small>{item.description}</small>}
                      </div>
                      <span>{formatNairaFromKobo(item.lineTotalKobo)}</span>
                    </div>
                  ))}
                </div>

                <dl className="paystack-quote-metrics">
                  <div>
                    <dt>Total</dt>
                    <dd>{formatNairaFromKobo(invoice.amountDueKobo)}</dd>
                  </div>
                  <div>
                    <dt>Paid</dt>
                    <dd>{formatNairaFromKobo(invoice.amountPaidKobo)}</dd>
                  </div>
                  <div>
                    <dt>Balance</dt>
                    <dd>{formatNairaFromKobo(invoice.balanceKobo)}</dd>
                  </div>
                </dl>

                <div className="paystack-actions-row">
                  {!paid && invoice.status === 'pending' && invoice.paystackReady && !invoice.isSandboxDemo && (
                    <button
                      type="button"
                      className="btn btn-blue"
                      disabled={busy || payBusy}
                      onClick={handlePayWithPaystack}
                    >
                      <CreditCard size={16} /> {isLive ? 'Pay with Paystack' : 'Pay test invoice with Paystack'}
                    </button>
                  )}

                  {!paid && invoice.status === 'pending' && !invoice.paystackReady && safeLegacyUrl && (
                    <a className="btn btn-blue" href={safeLegacyUrl} target="_blank" rel="noopener noreferrer">
                      <CreditCard size={16} /> Open Paystack checkout
                    </a>
                  )}

                  {!paid && invoice.status === 'pending' && !invoice.paystackReady && !safeLegacyUrl && (
                    <p style={{ margin: 0, fontSize: 13.5, color: '#475569' }}>
                      Online payments are not yet active for this invoice. Please contact Dara Digital Build.
                    </p>
                  )}

                  {!paid &&
                    invoice.status === 'pending' &&
                    (invoice.transactionRef || invoice.requestCode || initialCallbackRef) && (
                      <button
                        type="button"
                        className="btn btn-outline-dark"
                        disabled={busy || payBusy}
                        onClick={() => void verify()}
                      >
                        <RefreshCw size={16} /> Check payment status
                      </button>
                    )}

                  <button type="button" className="btn btn-outline-dark" onClick={() => setDocument('invoice')}>
                    <FileText size={16} /> View invoice
                  </button>

                  {pdfInvoiceUrl && (
                    <a className="btn btn-outline-dark" href={pdfInvoiceUrl} download>
                      <Download size={16} /> Download Invoice PDF
                    </a>
                  )}

                  {paid && (
                    <button type="button" className="btn btn-blue" onClick={() => setDocument('receipt')}>
                      <ShieldCheck size={16} /> View receipt
                    </button>
                  )}

                  {pdfReceiptUrl && (
                    <a className="btn btn-blue" href={pdfReceiptUrl} download>
                      <Download size={16} /> Download Receipt PDF
                    </a>
                  )}
                </div>
              </div>
            ) : (
              !busy && <p>Open the private invoice link sent to you by DBD on WhatsApp or email.</p>
            )}

            <div className="paystack-footer-links">
              <a
                className="btn btn-outline-dark"
                href={waLink('Hello DBD, I need help with my website project invoice.')}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle size={16} /> Contact DBD
              </a>
              {!invoice && (
                <button
                  type="button"
                  className="btn btn-outline-dark"
                  onClick={() => {
                    onClose();
                    onRequestQuoteFirst();
                  }}
                >
                  Request a quote
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
