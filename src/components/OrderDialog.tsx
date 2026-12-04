import { useState, type FormEvent } from 'react';
import { Check, Copy, MessageCircle, Mail, CheckCircle2 } from 'lucide-react';
import { PLANS, site, waLink, type Plan } from '../siteConfig';
import { Modal } from './Shared';

const OPTIONAL_FEATURES = [
  'Mobile-friendly redesign / festive update',
  'WhatsApp booking or order button',
  'Google Business Profile setup',
  'Product or service showcase gallery',
] as const;

function makeIdempotencyKey(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return 'inq_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function OrderDialog({
  plan,
  initialBrief = '',
  onClose,
}: {
  plan: Plan;
  initialBrief?: string;
  onClose: () => void;
}) {
  const [chosen, setChosen] = useState<string>(plan.id);
  const selected = PLANS.find((p) => p.id === chosen) || plan;
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [targetDate, setTargetDate] = useState('');
  const [brief, setBrief] = useState(initialBrief);
  const [honeypot, setHoneypot] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => makeIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);
  const [savedRef, setSavedRef] = useState('');
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState('');

  function toggleFeature(feat: string) {
    setDraft('');
    setSavedRef('');
    setStatus('');
    setIdempotencyKey(makeIdempotencyKey());
    setSelectedFeatures((prev) =>
      prev.includes(feat) ? prev.filter((f) => f !== feat) : [...prev, feat],
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    const data = new FormData(e.currentTarget);
    const business = String(data.get('business') ?? '').trim();
    const name = String(data.get('name') ?? '').trim();
    const contact = String(data.get('contact') ?? '').trim();
    const existingUrl = String(data.get('url') ?? '').trim();
    const projectBrief = brief.trim();

    if (!business || !name || !contact || !projectBrief) {
      setError('Please complete business name, your name, email or phone, and your project brief.');
      return;
    }

    setError('');
    setSubmitting(true);

    const lines = [
      'Hello DBD, I would like a quote.',
      `Plan: ${selected.id} (${selected.price === 'Custom' ? 'custom quote' : `from ₦${selected.price}`})`,
      `Business: ${business}`,
      `Contact name: ${name}`,
      `Contact: ${contact}`,
      `Existing website: ${existingUrl || 'None provided'}`,
      `Target launch date: ${targetDate || 'Flexible'}`,
      ...(selectedFeatures.length > 0 ? [`Desired features: ${selectedFeatures.join(', ')}`] : []),
      `Project brief: ${projectBrief}`,
    ];

    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: business,
          contactName: name,
          contactInfo: contact,
          planId: selected.id,
          existingUrl,
          targetDate,
          desiredFeatures: selectedFeatures,
          brief: projectBrief,
          websiteHp: honeypot,
          idempotencyKey,
        }),
      });
      const payload = (await res.json().catch(() => null)) as {
        ok?: boolean;
        reference?: string;
        message?: string;
      } | null;

      if (res.ok && payload?.ok && payload.reference) {
        setSavedRef(payload.reference);
        setDraft([`Inquiry Ref: ${payload.reference}`, ...lines].join('\n'));
        setStatus(
          payload.message ||
            `Inquiry saved with reference ${payload.reference}. You can also open WhatsApp or email below.`,
        );
        return;
      }

      setSavedRef('');
      setDraft(lines.join('\n'));
      setStatus(
        'Prepared on this device (direct server intake unavailable right now). Use WhatsApp, email, or copy below to send it to DBD.',
      );
    } catch {
      setSavedRef('');
      setDraft(lines.join('\n'));
      setStatus(
        'Prepared on this device (direct server intake unavailable right now). Use WhatsApp, email, or copy below to send it to DBD.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title="Prepare your order request" onClose={onClose}>
      <form
        className="order-form"
        onChange={() => {
          setDraft('');
          setSavedRef('');
          setStatus('');
          setIdempotencyKey(makeIdempotencyKey());
          if (error) setError('');
        }}
        onSubmit={handleSubmit}
      >
        <label>
          Plan
          <select
            value={chosen}
            onChange={(e) => {
              setChosen(e.target.value);
              setDraft('');
              setSavedRef('');
              setStatus('');
              setIdempotencyKey(makeIdempotencyKey());
            }}
          >
            {PLANS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} — {p.price === 'Custom' ? 'Custom quote' : `₦${p.price}+`}
              </option>
            ))}
          </select>
        </label>

        <ul className="order-features">
          {selected.features.map((f) => (
            <li key={f}>
              <Check size={16} />
              {f}
            </li>
          ))}
        </ul>
        <p className="concept-note">
          Starting estimate only; final price, domain, hosting, integrations, delivery and payment terms are agreed in your quote.
        </p>

        {/* Bot honeypot field */}
        <div style={{ position: 'absolute', left: '-9999px', opacity: 0, pointerEvents: 'none' }} aria-hidden="true">
          <label>
            Company website leave blank
            <input
              tabIndex={-1}
              autoComplete="off"
              name="websiteHp"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </label>
        </div>

        <label>
          Business name
          <input name="business" required maxLength={100} autoComplete="organization" />
        </label>
        <label>
          Your name
          <input name="name" required maxLength={100} autoComplete="name" />
        </label>
        <label>
          Email or phone
          <input name="contact" required maxLength={120} />
        </label>
        <label>
          Existing website (optional)
          <input name="url" type="url" maxLength={250} placeholder="https://..." />
        </label>
        <label>
          Target launch date (optional)
          <input
            name="targetDate"
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
          />
        </label>

        <fieldset className="order-fieldset">
          <legend>Desired features (optional)</legend>
          <div className="order-features-pick">
            {OPTIONAL_FEATURES.map((feat) => (
              <label key={feat} className="order-checkbox">
                <input
                  type="checkbox"
                  checked={selectedFeatures.includes(feat)}
                  onChange={() => toggleFeature(feat)}
                />
                <span>{feat}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label>
          Project brief
          <textarea
            name="brief"
            required
            maxLength={1200}
            rows={4}
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            placeholder="What would you like your website to do?"
          />
        </label>

        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}

        <p className="concept-note">
          Submit saves your inquiry when DBD storage is connected, or prepares your draft locally for WhatsApp/email handoff. Never enter card or bank details here.
        </p>

        <button className="btn btn-blue" type="submit" disabled={submitting}>
          {submitting ? 'Submitting inquiry…' : 'Submit / Prepare request'}
        </button>
      </form>

      {savedRef && (
        <div
          role="status"
          style={{
            marginTop: 14,
            background: '#ECFDF5',
            border: '1px solid #6EE7B7',
            color: '#065F46',
            borderRadius: 10,
            padding: '10px 12px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 13.5,
            fontWeight: 700,
          }}
        >
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>Saved Reference: {savedRef}</span>
        </div>
      )}

      {draft && (
        <div className="order-result">
          <textarea aria-label="Prepared inquiry" readOnly value={draft} rows={8} />
          {site.whatsapp && (
            <a className="btn btn-blue" href={waLink(draft)} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={17} /> Open WhatsApp to send
            </a>
          )}
          {site.email && (
            <a
              className="btn btn-outline-dark"
              href={`mailto:${site.email}?subject=${encodeURIComponent(`DBD ${selected.id} inquiry`)}&body=${encodeURIComponent(draft)}`}
            >
              <Mail size={17} /> Open email to send
            </a>
          )}
          <button
            type="button"
            className="btn btn-outline-dark"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(draft);
                setStatus('Copied to clipboard. Open WhatsApp or email to send when ready.');
              } catch {
                setStatus('Copy unavailable. Select and copy the prepared text manually.');
              }
            }}
          >
            <Copy size={17} /> Copy request
          </button>
        </div>
      )}

      <p role="status" className="order-status">
        {status}
      </p>
    </Modal>
  );
}
