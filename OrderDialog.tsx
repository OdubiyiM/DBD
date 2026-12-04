import { useState } from 'react';
import { Check, Copy, MessageCircle, Mail } from 'lucide-react';
import { PLANS, site, waLink, type Plan } from '../siteConfig';
import { Modal } from './Shared';
export function OrderDialog({plan,onClose}:{plan:Plan;onClose:()=>void}){
  const [chosen,setChosen]=useState(plan.id); const selected=PLANS.find(p=>p.id===chosen) || plan;
  const [draft,setDraft]=useState(''); const [status,setStatus]=useState('');
  return <Modal title="Prepare your order request" onClose={onClose}><form className="order-form" onChange={()=>{setDraft('');setStatus('');}} onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);setDraft([`Hello DBD, I would like a quote.`,`Plan: ${selected.id} (${selected.price==='Custom'?'custom quote':`from ₦${selected.price}`})`,`Business: ${String(data.get('business')).trim()}`,`Contact name: ${String(data.get('name')).trim()}`,`Contact: ${String(data.get('contact')).trim()}`,`Existing website: ${String(data.get('url')).trim() || 'None provided'}`,`Project brief: ${String(data.get('brief')).trim()}`].join('\n'));setStatus('Request prepared on this device. It has not been sent.');}}>
    <label>Plan<select value={chosen} onChange={e=>setChosen(e.target.value)}>{PLANS.map(p=><option key={p.id} value={p.id}>{p.id} — {p.price==='Custom'?'Custom quote':`₦${p.price}+`}</option>)}</select></label>
    <ul className="order-features">{selected.features.map(f=><li key={f}><Check size={16}/>{f}</li>)}</ul>
    <p className="concept-note">Starting estimate only; final price, hosting, integrations, delivery and payment terms are agreed in your quote.</p>
    <label>Business name<input name="business" required maxLength={100} pattern=".*\\S.*" autoComplete="organization"/></label>
    <label>Your name<input name="name" required maxLength={100} pattern=".*\\S.*" autoComplete="name"/></label>
    <label>Email or phone<input name="contact" required maxLength={120} pattern=".*\\S.*"/></label>
    <label>Existing website (optional)<input name="url" type="url" maxLength={250} placeholder="https://…"/></label>
    <label>Project brief<textarea name="brief" required maxLength={1200} rows={4} placeholder="What would you like your website to do?"/></label>
    <p className="concept-note">Your information stays in this form until you copy or send it. No payment or booking is confirmed here. Don't enter financial details.</p>
    <button className="btn btn-blue" type="submit">Prepare request</button></form>
    {draft&&<div className="order-result"><textarea aria-label="Prepared inquiry" readOnly value={draft} rows={7}/><button className="btn btn-outline-dark" onClick={async()=>{try{await navigator.clipboard.writeText(draft);setStatus('Copied. Nothing has been sent.');}catch{setStatus('Copy unavailable. Select and copy the message manually.');}}}><Copy size={17}/> Copy request</button>{site.whatsapp&&<a className="btn btn-blue" href={waLink(draft)} target="_blank" rel="noopener noreferrer"><MessageCircle size={17}/> Open WhatsApp to send</a>}{site.email&&<a className="btn btn-outline-dark" href={`mailto:${site.email}?subject=${encodeURIComponent('DBD project inquiry')}&body=${encodeURIComponent(draft)}`}><Mail size={17}/> Open email to send</a>}{!site.whatsapp&&!site.email&&<p>Contact details are not yet configured. You can copy the request, but it cannot be sent through this site yet.</p>}</div>}
    <p role="status" className="order-status">{status}</p>
  </Modal>
}
