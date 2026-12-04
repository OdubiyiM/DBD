import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Lock,
  MessageCircle,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { site, waLink } from '../siteConfig';
import { Modal } from './Shared';
import {
  InvoiceDocumentView,
  formatNairaFromKobo,
  type InvoiceRecord,
} from './InvoiceDocumentView';

interface InvoiceApiResponse {
  mode?: 'test';
  liveEnabled?: false;
  testConfigured?: boolean;
  liveKeyRejected?: boolean;
  durableStorageConfigured?: boolean;
  ownerAuthConfigured?: boolean;
  publicCreateEndpointDisabled?: boolean;
  ownerWorkflow?: string;
  persistenceNotice?: string;
  invoice?: InvoiceRecord | null;
  verified?: boolean;
  receiptReady?: boolean;
  alreadyVerified?: boolean;
  status?: InvoiceRecord['status'];
  message?: string;
  error?: string;
}

function isSafePaystackHostedUrl(rawUrl: string | null): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'paystack.com' || parsed.hostname.endsWith('.paystack.com'))
    );
  } catch {
    return false;
  }
}

export function PaystackCheckoutDialog({
  initialCallbackRef,
  initialRequestCode,
  onRequestQuoteFirst,
  onClose,
}: {
  initialCallbackRef?: string;
  initialRequestCode?: string;
  onRequestQuoteFirst: () => void;
  onClose: () => void;
}) {
  const [refInput, setRefInput] = useState(initialRequestCode || 'DBD-INV-TEST-001');
  const [invoice, setInvoice] = useState<InvoiceRecord | null>(null);
  const [docView, setDocView] = useState<'invoice' | 'receipt' | null>(null);

  const [testConfigured, setTestConfigured] = useState<boolean | null>(null);
  const [liveKeyRejected, setLiveKeyRejected] = useState(false);
  const [persistenceNotice, setPersistenceNotice] = useState(
    'Test mode demo only: no durable database or owner auth is configured yet, so public invoice creation is disabled and session state resets on restart.',
  );

  const [lookupLoading, setLookupLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [verifyState, setVerifyState] = useState<{
    loading: boolean;
    reference?: string;
    requestCode?: string;
    result?: InvoiceApiResponse;
    error?: string;
  } | null>(
    initialCallbackRef || initialRequestCode
      ? {
          loading: true,
          reference: initialCallbackRef,
          requestCode: initialRequestCode,
        }
      : null,
  );

  function syncMeta(data: InvoiceApiResponse) {
    if (typeof data.testConfigured === 'boolean') setTestConfigured(data.testConfigured);
    if (typeof data.liveKeyRejected === 'boolean') setLiveKeyRejected(data.liveKeyRejected);
    if (data.persistenceNotice) setPersistenceNotice(data.persistenceNotice);
  }

  async function lookupInvoice(targetRef: string) {
    const trimmed = targetRef.trim();
    const displayVal = trimmed.startsWith('PRQ_') ? trimmed : trimmed.toUpperCase();
    setRefInput(displayVal);
    setDocView(null);
    setErrorMsg('');
    setStatusMsg('');
    setLookupLoading(true);
    try {
      const res = await fetch(`/api/paystack/invoice?ref=${encodeURIComponent(displayVal)}`);
      const data = (await res.json().catch(() => ({}))) as InvoiceApiResponse;
      syncMeta(data);

      if (!res.ok || !data.invoice) {
        setInvoice(null);
        if (displayVal) setErrorMsg(data.message || 'Approved invoice record not found.');
        return;
      }

      setInvoice(data.invoice);
    } catch {
      setErrorMsg('Unable to look up invoice record right now. Please try again.');
    } finally {
      setLookupLoading(false);
    }
  }

  async function verifyInvoicePayment(params: {
    requestCode?: string;
    reference?: string;
    invoiceNumber?: string;
  }) {
    setDocView(null);
    setErrorMsg('');
    setStatusMsg('');
    setVerifyState({
      loading: true,
      requestCode: params.requestCode,
      reference: params.reference,
    });
    try {
      const res = await fetch('/api/paystack/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = (await res.json().catch(() => ({}))) as InvoiceApiResponse;
      syncMeta(data);

      if (!res.ok && !data.status) {
        setVerifyState({
          loading: false,
          requestCode: params.requestCode,
          reference: params.reference,
          error: data.message || 'Unable to verify invoice payment on the server.',
        });
        return;
      }

      if (data.invoice) setInvoice(data.invoice);
      setVerifyState({
        loading: false,
        requestCode: params.requestCode,
        reference: params.reference,
        result: data,
      });
    } catch {
      setVerifyState({
        loading: false,
        requestCode: params.requestCode,
        reference: params.reference,
        error: 'Network error reaching verification endpoint. Click Retry Verification.',
      });
    }
  }

  useEffect(() => {
    if (initialCallbackRef || initialRequestCode) {
      verifyInvoicePayment({
        requestCode: initialRequestCode,
        reference: initialCallbackRef,
      });
    } else {
      lookupInvoice('DBD-INV-TEST-001');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCallbackRef, initialRequestCode]);

  const canPrintReceipt = Boolean(
    invoice && invoice.receiptReady && invoice.status === 'paid' && invoice.receiptNumber,
  );

  const supportMessage = invoice
    ? `Hello DBD, I am checking approved invoice ${invoice.invoiceNumber}${invoice.requestCode ? ` (${invoice.requestCode})` : ''}.`
    : verifyState?.reference || verifyState?.requestCode
      ? `Hello DBD, I need help verifying Paystack test payment (${verifyState.requestCode || verifyState.reference}).`
      : 'Hello DBD, I would like help with an approved project invoice.';

  const hostedSafeUrl =
    invoice && isSafePaystackHostedUrl(invoice.hostedInvoiceUrl) ? invoice.hostedInvoiceUrl! : null;

  return (
    <Modal title="Pay an Approved Invoice (Test Mode)" onClose={onClose}>
      <div className="paystack-modal-body">
        {docView && invoice ? (
          <InvoiceDocumentView
            invoice={invoice}
            mode={docView}
            onBack={() => setDocView(null)}
          />
        ) : (
          <>
            <div className="paystack-sandbox-banner no-print" role="note">
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                <strong>INVOICE-FIRST · TEST MODE SANDBOX ONLY · NO REAL CHARGES</strong>
                <p>
                  Invoices are issued only after the owner approves customer, line items, amount in kobo,
                  due date, payment stage, and quote (separate invoices for deposit and balance when applicable).
                  No public invoice creation endpoint is exposed; owner workflow uses{' '}
                  <strong>Paystack Dashboard Invoices (Test Mode)</strong>. {persistenceNotice}
                </p>
              </div>
            </div>

            {liveKeyRejected && (
              <p role="alert" className="field-error no-print">
                Live Paystack keys are rejected on this server. Only Paystack test keys (sk_test_...) are permitted.
              </p>
            )}

            {testConfigured === false && !liveKeyRejected && (
              <div className="paystack-config-note no-print" role="status">
                <strong>Paystack Test Secret Key Not Set (Live PRQ Lookup Disabled)</strong>
                <p>
                  Server variable <code>PAYSTACK_SECRET_KEY</code> (<code>sk_test_...</code>) is not configured
                  yet. You can preview the clearly labeled offline demo invoices below, while live Paystack{' '}
                  <code>PRQ_...</code> lookup and transaction verification stay fail-closed.
                </p>
              </div>
            )}

            {verifyState ? (
              <div className="paystack-verify-panel">
                {verifyState.loading && (
                  <div className="paystack-status-card is-pending" role="status">
                    <Clock size={22} aria-hidden="true" />
                    <div>
                      <strong>Verifying Paystack invoice payment on server…</strong>
                      <p>
                        Checking{' '}
                        <code>{verifyState.requestCode || verifyState.reference || 'invoice record'}</code>{' '}
                        with Paystack Test API. Receipts are never issued from URL parameters alone.
                      </p>
                    </div>
                  </div>
                )}

                {!verifyState.loading && verifyState.error && (
                  <div className="paystack-status-card is-failed" role="alert">
                    <XCircle size={22} aria-hidden="true" />
                    <div>
                      <strong>Server verification incomplete — No Receipt Issued</strong>
                      <p>{verifyState.error}</p>
                    </div>
                  </div>
                )}

                {!verifyState.loading && verifyState.result && (
                  <>
                    {verifyState.result.verified &&
                      verifyState.result.receiptReady &&
                      verifyState.result.invoice?.receiptNumber && (
                        <div className="paystack-status-card is-success" role="status">
                          <CheckCircle2 size={24} aria-hidden="true" />
                          <div>
                            <strong>
                              Test Invoice Payment Verified{' '}
                              {verifyState.result.alreadyVerified ? '(Deduplicated)' : ''} — No Real Charge
                            </strong>
                            <p>{verifyState.result.message}</p>
                          </div>
                        </div>
                      )}

                    {verifyState.result.status === 'pending' && (
                      <div className="paystack-status-card is-pending" role="status">
                        <Clock size={22} aria-hidden="true" />
                        <div>
                          <strong>Invoice awaiting payment confirmation</strong>
                          <p>{verifyState.result.message}</p>
                        </div>
                      </div>
                    )}

                    {verifyState.result.status === 'abandoned' && (
                      <div className="paystack-status-card is-cancelled" role="status">
                        <AlertTriangle size={22} aria-hidden="true" />
                        <div>
                          <strong>Checkout cancelled — No Receipt Issued</strong>
                          <p>{verifyState.result.message}</p>
                        </div>
                      </div>
                    )}

                    {verifyState.result.status === 'failed' && (
                      <div className="paystack-status-card is-failed" role="alert">
                        <XCircle size={22} aria-hidden="true" />
                        <div>
                          <strong>Test payment failed — No Receipt Issued</strong>
                          <p>{verifyState.result.message}</p>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {invoice && canPrintReceipt && (
                  <dl className="paystack-receipt-grid">
                    <div>
                      <dt>Verified Receipt No</dt>
                      <dd>
                        <code>{invoice.receiptNumber}</code>
                      </dd>
                    </div>
                    <div>
                      <dt>Invoice No</dt>
                      <dd>{invoice.invoiceNumber}</dd>
                    </div>
                    <div>
                      <dt>Transaction Ref</dt>
                      <dd>
                        <code>{invoice.transactionRef}</code>
                      </dd>
                    </div>
                    <div>
                      <dt>Amount Paid (Test)</dt>
                      <dd>
                        {formatNairaFromKobo(invoice.amountPaidKobo)} ({invoice.currency})
                      </dd>
                    </div>
                  </dl>
                )}

                <div className="paystack-actions-row">
                  {verifyState.error || verifyState.result?.status === 'pending' ? (
                    <button
                      type="button"
                      className="btn btn-blue"
                      onClick={() =>
                        verifyInvoicePayment({
                          requestCode: verifyState.requestCode || invoice?.requestCode || undefined,
                          reference: verifyState.reference,
                          invoiceNumber: invoice?.invoiceNumber,
                        })
                      }
                    >
                      <RefreshCw size={16} aria-hidden="true" /> Retry Verification
                    </button>
                  ) : null}

                  {canPrintReceipt && (
                    <button
                      type="button"
                      className="btn btn-blue"
                      onClick={() => setDocView('receipt')}
                    >
                      <Printer size={16} aria-hidden="true" /> View &amp; Print Test Receipt (PDF)
                    </button>
                  )}

                  {invoice && (
                    <button
                      type="button"
                      className="btn btn-outline-dark"
                      onClick={() => setDocView('invoice')}
                    >
                      <FileText size={16} aria-hidden="true" /> View Invoice
                    </button>
                  )}

                  {canPrintReceipt && invoice?.receiptNumber && (
                    <button
                      type="button"
                      className="btn btn-outline-dark"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(
                            `${invoice.receiptNumber} (${invoice.transactionRef || invoice.invoiceNumber})`,
                          );
                          setStatusMsg('Verified test receipt reference copied.');
                        } catch {
                          setStatusMsg('Clipboard unavailable. Copy the receipt number shown above.');
                        }
                      }}
                    >
                      <Copy size={16} aria-hidden="true" /> Copy Receipt Ref
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn-outline-dark"
                    onClick={() => {
                      const backRef = invoice?.requestCode || invoice?.invoiceNumber || 'DBD-INV-TEST-001';
                      setVerifyState(null);
                      lookupInvoice(backRef);
                    }}
                  >
                    Back to Invoice Lookup
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="paystack-samples no-print">
                  <span className="paystack-samples-label">
                    Demo invoices (separate deposit / balance / paid receipt) or enter Paystack PRQ_…:
                  </span>
                  <div className="paystack-sample-chips">
                    <button
                      type="button"
                      className={`demo-chip ${invoice?.invoiceNumber === 'DBD-INV-TEST-001' ? 'is-active' : ''}`}
                      onClick={() => lookupInvoice('DBD-INV-TEST-001')}
                    >
                      DBD-INV-TEST-001 (Deposit ₦75k · Unpaid)
                    </button>
                    <button
                      type="button"
                      className={`demo-chip ${invoice?.invoiceNumber === 'DBD-INV-TEST-002' ? 'is-active' : ''}`}
                      onClick={() => lookupInvoice('DBD-INV-TEST-002')}
                    >
                      DBD-INV-TEST-002 (Balance ₦75k · Unpaid)
                    </button>
                    <button
                      type="button"
                      className={`demo-chip ${invoice?.invoiceNumber === 'DBD-INV-TEST-003' ? 'is-active' : ''}`}
                      onClick={() => lookupInvoice('DBD-INV-TEST-003')}
                    >
                      DBD-INV-TEST-003 (Verified Receipt · ₦60k Paid)
                    </button>
                  </div>
                </div>

                <form
                  className="paystack-lookup-form no-print"
                  onSubmit={(e) => {
                    e.preventDefault();
                    lookupInvoice(refInput);
                  }}
                >
                  <label htmlFor="invoice-ref-input" className="skip">
                    Approved invoice number or Paystack payment request code
                  </label>
                  <input
                    id="invoice-ref-input"
                    value={refInput}
                    onChange={(e) => setRefInput(e.target.value)}
                    maxLength={48}
                    placeholder="Enter DBD-INV-TEST-001 or PRQ_..."
                  />
                  <button type="submit" className="btn btn-outline-dark" disabled={lookupLoading}>
                    <Search size={16} aria-hidden="true" /> {lookupLoading ? 'Loading…' : 'Look up'}
                  </button>
                </form>

                {errorMsg && (
                  <p role="alert" className="field-error no-print">
                    {errorMsg}
                  </p>
                )}

                {invoice && (
                  <div className="paystack-quote-card">
                    <div className="paystack-quote-top">
                      <div>
                        <span className="paystack-ref-tag">
                          {invoice.invoiceNumber} · Quote: {invoice.quoteRef}
                        </span>
                        <h3>{invoice.paymentStage}</h3>
                        <p className="dbd-inv-customer">
                          Customer: <strong>{invoice.customerName}</strong> ({invoice.customerEmailLabel}) · Due{' '}
                          <strong>{invoice.dueDate}</strong>
                        </p>
                      </div>
                      <span className={`paystack-demo-pill ${invoice.status === 'paid' ? 'is-paid' : ''}`}>
                        {invoice.status === 'paid'
                          ? 'Paid (Test Verified)'
                          : invoice.isSandboxDemo
                            ? 'Unpaid Demo'
                            : 'Paystack Test Invoice'}
                      </span>
                    </div>

                    <div className="dbd-inv-items-box">
                      {invoice.lineItems.map((item, idx) => (
                        <div key={`${item.name}-${idx}`} className="dbd-inv-item-row">
                          <div>
                            <strong>{item.name}</strong>
                            {item.description && <small>{item.description}</small>}
                          </div>
                          <span>
                            {item.quantity} × {formatNairaFromKobo(item.unitAmountKobo)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <dl className="paystack-quote-metrics">
                      <div>
                        <dt>Amount Due</dt>
                        <dd>{formatNairaFromKobo(invoice.amountDueKobo)}</dd>
                      </div>
                      <div>
                        <dt>Paid (Verified)</dt>
                        <dd>{formatNairaFromKobo(invoice.amountPaidKobo)}</dd>
                      </div>
                      <div>
                        <dt>Balance</dt>
                        <dd>{formatNairaFromKobo(invoice.balanceKobo)}</dd>
                      </div>
                    </dl>

                    {invoice.note && <p className="dbd-inv-note">{invoice.note}</p>}

                    <p className="paystack-lock-note">
                      <Lock size={14} aria-hidden="true" /> Invoice line items, currency (NGN), and amount in kobo are
                      owner-approved on the server and cannot be edited by the customer.
                    </p>

                    <div className="paystack-actions-row">
                      {invoice.status !== 'paid' && hostedSafeUrl && (
                        <a
                          href={hostedSafeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-blue"
                        >
                          Pay via Paystack Hosted Invoice ({formatNairaFromKobo(invoice.balanceKobo)}){' '}
                          <ExternalLink size={15} aria-hidden="true" />
                        </a>
                      )}

                      {invoice.status !== 'paid' && invoice.requestCode && !invoice.isSandboxDemo && (
                        <button
                          type="button"
                          className="btn btn-outline-dark"
                          onClick={() =>
                            verifyInvoicePayment({
                              requestCode: invoice.requestCode || undefined,
                              invoiceNumber: invoice.invoiceNumber,
                            })
                          }
                        >
                          <RefreshCw size={16} aria-hidden="true" /> Verify Payment Status
                        </button>
                      )}

                      <button
                        type="button"
                        className="btn btn-outline-dark"
                        onClick={() => setDocView('invoice')}
                      >
                        <Printer size={16} aria-hidden="true" /> View &amp; Print Invoice (PDF)
                      </button>

                      {canPrintReceipt && (
                        <button
                          type="button"
                          className="btn btn-blue"
                          onClick={() => setDocView('receipt')}
                        >
                          <ShieldCheck size={16} aria-hidden="true" /> View &amp; Print Verified Receipt (PDF)
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="paystack-footer-links no-print">
                  <button
                    type="button"
                    className="btn btn-outline-dark"
                    onClick={() => {
                      onClose();
                      onRequestQuoteFirst();
                    }}
                  >
                    Need a Quote First? Request a Quote
                  </button>
                  {site.whatsapp && (
                    <a
                      href={waLink(supportMessage)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline-dark"
                    >
                      <MessageCircle size={16} aria-hidden="true" /> WhatsApp Support
                    </a>
                  )}
                </div>
              </>
            )}

            {statusMsg && (
              <p role="status" className="order-status no-print">
                {statusMsg}
              </p>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
