import { useEffect, useRef, type ReactNode, type CSSProperties } from 'react';
import { X } from 'lucide-react';
import { site, waLink } from '../siteConfig';
export function ContactLink({children, className, style, onUnavailable}: {children: ReactNode; className?: string; style?: CSSProperties; onUnavailable: () => void}) {
  const href = waLink('Hello DBD, I would like to discuss a website project.');
  if (href) return <a href={href} className={className} style={style} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}>{children}</a>;
  if (site.email) return <a href={`mailto:${site.email}?subject=DBD%20website%20inquiry`} className={className} style={style} onClick={e=>e.stopPropagation()}>Email DBD</a>;
  return <button type="button" className={className} style={style} onClick={e=>{e.stopPropagation();onUnavailable();}}>Prepare inquiry</button>;
}
export function Modal({title, onClose, children}: {title:string; onClose:()=>void; children:ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=ref.current; const previous=document.activeElement as HTMLElement | null; if(el && !el.open) el.showModal(); return ()=>{if(el?.open) el.close(); previous?.focus();};},[]);
  return <dialog ref={ref} className="dbd-dialog" aria-label={title} onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}><div className="dialog-content"><div className="dialog-header"><h2>{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X/></button></div>{children}</div></dialog>;
}
export function FAQ(){return <section id="faq" className="faq-section"><div className="wrap"><span className="eyebrow">How we work</span><h2>From idea to launch</h2><div className="process-grid">{['Choose a plan or request a quote','Agree scope and deposit','Design and review','Final payment and launch'].map((x,i)=><div key={x}><span>{String(i+1).padStart(2,'0')}</span><strong>{x}</strong></div>)}</div><h2>Frequently asked questions</h2><div className="faq-list">{[['Are domain and hosting included?','Domain, hosting and paid integrations are confirmed in your individual quote.'],['How long will my project take?','The schedule depends on your content, features and feedback. We agree a timeline before work starts.'],['Can you update my existing website?','Yes. Existing sites are reviewed and revamps are priced based on scope.'],['How do I pay?','Payment terms and any deposit are agreed after scope approval. This website does not collect payments.'],['Can you guarantee Google rankings?','No. Google Business Profile setup is subject to provider eligibility and verification. Rankings and sales are not guaranteed.']].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></div></section>}
