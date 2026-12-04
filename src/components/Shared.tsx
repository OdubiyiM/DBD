import { useEffect, useId, useRef, type ReactNode, type CSSProperties } from 'react';
import { X } from 'lucide-react';
import { FAQ_ITEMS, PROCESS_STEPS, site, waLink } from '../siteConfig';

export function ContactLink({
  children,
  className,
  style,
  onUnavailable,
  message = 'Hello DBD, I would like to discuss a website project.',
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  onUnavailable: () => void;
  message?: string;
}) {
  const href = waLink(message);
  if (href) {
    return (
      <a
        href={href}
        className={className}
        style={style}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </a>
    );
  }
  if (site.email) {
    return (
      <a
        href={`mailto:${site.email}?subject=${encodeURIComponent('DBD website inquiry')}`}
        className={className}
        style={style}
        onClick={(e) => e.stopPropagation()}
      >
        Email DBD
      </a>
    );
  }
  return (
    <button
      type="button"
      className={className}
      style={style}
      onClick={(e) => {
        e.stopPropagation();
        onUnavailable();
      }}
    >
      Prepare inquiry
    </button>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    const previous = document.activeElement as HTMLElement | null;
    if (el && !el.open) el.showModal();
    return () => {
      if (el?.open) el.close();
      previous?.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="dbd-dialog"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog-content">
        <div className="dialog-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function FAQ() {
  return (
    <section id="faq" className="faq-section">
      <div className="wrap">
        <span className="eyebrow">How we work</span>
        <h2>From idea to launch</h2>
        <div className="process-grid">
          {PROCESS_STEPS.map((x, i) => (
            <div key={x}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <strong>{x}</strong>
            </div>
          ))}
        </div>
        <h2>Frequently asked questions</h2>
        <div className="faq-list">
          {FAQ_ITEMS.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
