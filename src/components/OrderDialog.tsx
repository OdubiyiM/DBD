import { useState, type FormEvent } from 'react';
import { Check, CheckCircle2, Clock3 } from 'lucide-react';
import { PLANS, type Plan } from '../siteConfig';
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
  const [business, setBusiness] = useState('');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [existingUrl, setExistingUrl] = useState('');
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [targetDate, setTargetDate] = useState('');
  const [brief, setBrief] = useState(initialBrief);
  const [honeypot, setHoneypot] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => makeIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);
  const [savedRef, setSavedRef] = useState('');
  const [notificationState, setNotificationState] = useState<'sent' | 'pending' | ''>('');
  const [error, setError] = useState('');

  function resetSubmissionForEdit() {
    if (savedRef) setSavedRef('');
    if (notificationState) setNotificationState('');
    if (error) setError('');
    setIdempotencyKey(makeIdempotencyKey());
  }

  function toggleFeature(feat: string) {
    resetSubmissionForEdit();
    setSelectedFeatures((prev) =>
      prev.includes(feat) ? prev.filter((f) => f !== feat) : [...prev, feat],
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;

    const cleanBusiness = business.trim();
    const cleanName = name.trim();
    const cleanContact = contact.trim();
    const cleanUrl = existingUrl.trim();
    const projectBrief = brief.trim();

    if (!cleanBusiness || !cleanName || !cleanContact || !projectBrief) {
      setError('Please complete business name, your name, email or phone, and your project brief.');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: cleanBusiness,
          contactName: cleanName,
          contactInfo: cleanContact,
          planId: selected.id,
          existingUrl: cleanUrl,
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
        notificationStatus?: 'sent' | 'pending' | 'failed';
        message?: string;
      } | null;

      if (res.ok && payload?.ok && payload.reference) {
        setSavedRef(payload.reference);
        setNotificationState(
          payload.notificationStatus === 'pending' || payload.notificationStatus === 'failed'
            ? 'pending'
            : 'sent',
        );
        return;
      }

      setSavedRef('');
      setNotificationState('');
      setError(
        payload?.message ||
          'Unable to submit your request right now. Your details are still filled in — please try again.',
      );
    } catch {
      setSavedRef('');
      setNotificationState('');
      setError(
        'Network error while submitting your request. Your details are still filled in — please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title="Submit your project request" onClose={onClose}>
      <form className="order-form" onSubmit={handleSubmit}>
        <label>
          Plan
          <select
            value={chosen}
            onChange={(e) => {
              setChosen(e.target.value);
              resetSubmissionForEdit();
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
          <input
            name="business"
            required
            maxLength={100}
            autoComplete="organization"
            value={business}
            onChange={(e) => {
              setBusiness(e.target.value);
              resetSubmissionForEdit();
            }}
          />
        </label>
        <label>
          Your name
          <input
            name="name"
            required
            maxLength={100}
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              resetSubmissionForEdit();
            }}
          />
        </label>
        <label>
          Email or phone
          <input
            name="contact"
            required
            maxLength={120}
            value={contact}
            onChange={(e) => {
              setContact(e.target.value);
              resetSubmissionForEdit();
            }}
          />
        </label>
        <label>
          Existing website (optional)
          <input
            name="url"
            type="url"
            maxLength={250}
            placeholder="https://..."
            value={existingUrl}
            onChange={(e) => {
              setExistingUrl(e.target.value);
              resetSubmissionForEdit();
            }}
          />
        </label>
        <label>
          Target launch date (optional)
          <input
            name="targetDate"
            type="date"
            value={targetDate}
            onChange={(e) => {
              setTargetDate(e.target.value);
              resetSubmissionForEdit();
            }}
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
            onChange={(e) => {
              setBrief(e.target.value);
              resetSubmissionForEdit();
            }}
            placeholder="What would you like your website to do?"
          />
        </label>

        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}

        <p className="concept-note">
          Your request is submitted directly to Dara Digital Build. Never enter card or bank details here.
        </p>

        <button className="btn btn-blue" type="submit" disabled={submitting}>
          {submitting ? 'Submitting request…' : 'Submit Request'}
        </button>
      </form>

      {savedRef && (
        <div
          role="status"
          style={{
            marginTop: 14,
            background: notificationState === 'pending' ? '#FFFBEB' : '#ECFDF5',
            border: notificationState === 'pending' ? '1px solid #FCD34D' : '1px solid #6EE7B7',
            color: notificationState === 'pending' ? '#92400E' : '#065F46',
            borderRadius: 12,
            padding: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            fontSize: 13.5,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
            {notificationState === 'pending' ? (
              <Clock3 size={18} aria-hidden="true" />
            ) : (
              <CheckCircle2 size={18} aria-hidden="true" />
            )}
            <span>Request received — Reference: {savedRef}</span>
          </div>
          <p style={{ margin: 0, lineHeight: 1.45 }}>
            {notificationState === 'pending'
              ? 'Your project request has been saved safely, and email notification delivery is pending on our side. No further action is needed from you.'
              : 'Your project request has been received and delivered to Dara Digital Build. We will review it and follow up shortly.'}
          </p>
        </div>
      )}
    </Modal>
  );
}
