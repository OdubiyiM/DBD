import { useState, type CSSProperties } from 'react';
import { ArrowUpRight, Monitor, Smartphone, Plus, Minus, Calendar, MapPin, ShoppingBag } from 'lucide-react';
import { projects, type Project } from '../siteConfig';
import { Modal } from './Shared';

function Preview({ p }: { p: Project }) {
  return (
    <div
      className={`project-preview concept-${p.id}`}
      style={{ '--project-color': p.color } as CSSProperties}
      aria-hidden="true"
    >
      <div className="preview-browser">
        <i />
        <i />
        <i />
        <span>{p.mockBrand}</span>
      </div>
      <div className="preview-main">
        <div>
          <small>DESIGN CONCEPT</small>
          <b>{p.headline}</b>
          <span className="preview-pill">Explore ↗</span>
        </div>
        <div className="preview-art">
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="preview-bottom">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

const BEAUTY_SERVICES = [
  { name: 'Silk Press & Trim', duration: '75 mins', price: 18000 },
  { name: 'Classic Gel Manicure', duration: '45 mins', price: 12000 },
  { name: 'Soft Glam Makeup', duration: '60 mins', price: 35000 },
];
const BEAUTY_SLOTS = ['Fri · 2:00 PM', 'Sat · 11:00 AM', 'Sat · 3:30 PM'];

const MENU_ITEMS = [
  { id: 'jollof', name: 'Smoky Jollof & Grilled Chicken', cat: 'Mains', price: 6500 },
  { id: 'suya', name: 'Beef Suya Platter', cat: 'Grills', price: 8000 },
  { id: 'pepper', name: 'Catfish Pepper Soup', cat: 'Mains', price: 5500 },
  { id: 'zobo', name: 'Spiced Zobo Cooler', cat: 'Drinks', price: 1500 },
];

const PROPERTIES = [
  { id: 'lekki', title: '2-Bed Serviced Apartment', area: 'Lekki Phase 1', type: 'Apartment', price: '₦6.5M / yr' },
  { id: 'ikeja', title: '4-Bed Semi-Detached Duplex', area: 'Ikeja GRA', type: 'Duplex', price: '₦180M' },
  { id: 'yaba', title: 'Corner Retail Space', area: 'Yaba Main Road', type: 'Commercial', price: '₦4.2M / yr' },
];

const RETAIL_ITEMS = [
  { id: 'serum', name: 'Glow Vitamin C Serum', cat: 'Skincare', price: 14500, variants: ['30ml', '50ml'] },
  { id: 'tote', name: 'Structured Canvas Tote', cat: 'Accessories', price: 16000, variants: ['Sand', 'Navy'] },
  { id: 'gift', name: 'Festive Care Gift Box', cat: 'Gift Sets', price: 28000, variants: ['Standard', 'Deluxe'] },
];

function InteractiveDemo({ p }: { p: Project }) {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');

  // Beauty demo state
  const [beautySvc, setBeautySvc] = useState(BEAUTY_SERVICES[0].name);
  const [beautySlot, setBeautySlot] = useState(BEAUTY_SLOTS[0]);

  // Restaurant demo state
  const [menuCat, setMenuCat] = useState<string>('All');
  const [tray, setTray] = useState<Record<string, number>>({ jollof: 1 });

  // Real estate demo state
  const [propType, setPropType] = useState<string>('All');
  const [selectedProp, setSelectedProp] = useState<string>('lekki');

  // Retail demo state
  const [retailCat, setRetailCat] = useState<string>('All');
  const [retailVariant, setRetailVariant] = useState<Record<string, string>>({
    serum: '30ml',
    tote: 'Sand',
    gift: 'Standard',
  });
  const [bagCount, setBagCount] = useState<number>(1);

  const filteredMenu = menuCat === 'All' ? MENU_ITEMS : MENU_ITEMS.filter((m) => m.cat === menuCat);
  const trayTotal = MENU_ITEMS.reduce((sum, item) => sum + (tray[item.id] || 0) * item.price, 0);
  const trayQty = Object.values(tray).reduce((sum, n) => sum + n, 0);

  const filteredProps = propType === 'All' ? PROPERTIES : PROPERTIES.filter((x) => x.type === propType);
  const activeProp = filteredProps.find((x) => x.id === selectedProp) || filteredProps[0] || PROPERTIES[0];

  const filteredRetail = retailCat === 'All' ? RETAIL_ITEMS : RETAIL_ITEMS.filter((x) => x.cat === retailCat);

  return (
    <div className="demo-stage" style={{ '--project-color': p.color } as CSSProperties}>
      <div className="demo-banner">
        <strong>Concept project · Interactive demo</strong>
        <span>Simulated preview only — not a live client site or real booking.</span>
      </div>

      <div className="demo-toolbar">
        <span className="demo-brand">{p.mockBrand}</span>
        <div className="demo-viewport-switch" role="group" aria-label="Preview viewport">
          <button
            type="button"
            className={viewport === 'desktop' ? 'is-active' : ''}
            aria-pressed={viewport === 'desktop'}
            onClick={() => setViewport('desktop')}
          >
            <Monitor size={14} /> Desktop
          </button>
          <button
            type="button"
            className={viewport === 'mobile' ? 'is-active' : ''}
            aria-pressed={viewport === 'mobile'}
            onClick={() => setViewport('mobile')}
          >
            <Smartphone size={14} /> Mobile
          </button>
        </div>
      </div>

      <div className={`demo-frame ${viewport === 'mobile' ? 'is-mobile' : ''}`}>
        {p.id === 'beauty' && (
          <div className="demo-body">
            <p className="demo-kicker">Step 1 · Select a treatment</p>
            <div className="demo-list">
              {BEAUTY_SERVICES.map((svc) => (
                <button
                  key={svc.name}
                  type="button"
                  className={`demo-row ${beautySvc === svc.name ? 'is-picked' : ''}`}
                  aria-pressed={beautySvc === svc.name}
                  onClick={() => setBeautySvc(svc.name)}
                >
                  <div>
                    <strong>{svc.name}</strong>
                    <small>{svc.duration}</small>
                  </div>
                  <span>₦{svc.price.toLocaleString('en-NG')}</span>
                </button>
              ))}
            </div>
            <p className="demo-kicker">Step 2 · Pick a sample time</p>
            <div className="demo-tabs">
              {BEAUTY_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  className={beautySlot === slot ? 'is-active' : ''}
                  aria-pressed={beautySlot === slot}
                  onClick={() => setBeautySlot(slot)}
                >
                  <Calendar size={13} /> {slot}
                </button>
              ))}
            </div>
            <div className="demo-summary">
              <strong>Simulated booking preview:</strong> {beautySvc} · {beautySlot}. A live build sends this cleanly to your WhatsApp or booking inbox.
            </div>
          </div>
        )}

        {p.id === 'restaurant' && (
          <div className="demo-body">
            <div className="demo-tabs">
              {['All', 'Mains', 'Grills', 'Drinks'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={menuCat === cat ? 'is-active' : ''}
                  aria-pressed={menuCat === cat}
                  onClick={() => setMenuCat(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="demo-list">
              {filteredMenu.map((item) => {
                const qty = tray[item.id] || 0;
                return (
                  <div key={item.id} className="demo-row static">
                    <div>
                      <strong>{item.name}</strong>
                      <small>₦{item.price.toLocaleString('en-NG')}</small>
                    </div>
                    <div className="demo-qty">
                      <button
                        type="button"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => setTray((prev) => ({ ...prev, [item.id]: Math.max(0, (prev[item.id] || 0) - 1) }))}
                      >
                        <Minus size={14} />
                      </button>
                      <span>{qty}</span>
                      <button
                        type="button"
                        aria-label={`Add ${item.name}`}
                        onClick={() => setTray((prev) => ({ ...prev, [item.id]: (prev[item.id] || 0) + 1 }))}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="demo-summary">
              <strong>Simulated order tray:</strong> {trayQty} {trayQty === 1 ? 'dish' : 'dishes'} · Total ₦{trayTotal.toLocaleString('en-NG')}. Customers review items and send the order via WhatsApp.
            </div>
          </div>
        )}

        {p.id === 'realestate' && (
          <div className="demo-body">
            <div className="demo-tabs">
              {['All', 'Apartment', 'Duplex', 'Commercial'].map((t) => (
                <button
                  key={t}
                  type="button"
                  className={propType === t ? 'is-active' : ''}
                  aria-pressed={propType === t}
                  onClick={() => setPropType(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="demo-list">
              {filteredProps.map((prop) => (
                <button
                  key={prop.id}
                  type="button"
                  className={`demo-row ${activeProp.id === prop.id ? 'is-picked' : ''}`}
                  aria-pressed={activeProp.id === prop.id}
                  onClick={() => setSelectedProp(prop.id)}
                >
                  <div>
                    <strong>{prop.title}</strong>
                    <small>
                      <MapPin size={12} /> {prop.area} · {prop.type}
                    </small>
                  </div>
                  <span>{prop.price}</span>
                </button>
              ))}
            </div>
            <div className="demo-summary">
              <strong>Selected listing preview:</strong> {activeProp.title} in {activeProp.area} ({activeProp.price}). Includes viewing request CTA.
            </div>
          </div>
        )}

        {p.id === 'retail' && (
          <div className="demo-body">
            <div className="demo-tabs">
              {['All', 'Skincare', 'Accessories', 'Gift Sets'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={retailCat === cat ? 'is-active' : ''}
                  aria-pressed={retailCat === cat}
                  onClick={() => setRetailCat(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="demo-list">
              {filteredRetail.map((item) => (
                <div key={item.id} className="demo-row static">
                  <div>
                    <strong>{item.name}</strong>
                    <small>
                      ₦{item.price.toLocaleString('en-NG')} · Option:{' '}
                      {item.variants.map((v) => (
                        <button
                          key={v}
                          type="button"
                          className={`demo-chip ${retailVariant[item.id] === v ? 'is-active' : ''}`}
                          onClick={() => setRetailVariant((prev) => ({ ...prev, [item.id]: v }))}
                        >
                          {v}
                        </button>
                      ))}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="demo-add-btn"
                    onClick={() => setBagCount((c) => c + 1)}
                  >
                    <ShoppingBag size={14} /> Add
                  </button>
                </div>
              ))}
            </div>
            <div className="demo-summary">
              <strong>Simulated inquiry bag:</strong> {bagCount} {bagCount === 1 ? 'item' : 'items'} queued for seller inquiry (no checkout payment collected).
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function ProjectGrid({ onRequest }: { onRequest: (project?: Project) => void }) {
  const [selected, setSelected] = useState<Project | null>(null);

  return (
    <section id="projects" className="projects-section">
      <div className="wrap">
        <div className="section-heading">
          <span className="eyebrow">Portfolio</span>
          <h2>Ideas built for real businesses</h2>
          <p>Four interactive design concepts illustrating what DBD can create. These are not completed client projects.</p>
        </div>
        <div className="project-grid">
          {projects.map((p) => (
            <article className="project-card" data-reveal key={p.id}>
              <Preview p={p} />
              <div className="project-body">
                <div className="project-meta">
                  <span>{p.category}</span>
                  <span>Concept project</span>
                </div>
                <h3>{p.title}</h3>
                <p>{p.summary}</p>
                <button type="button" className="project-link" onClick={() => setSelected(p)}>
                  Try interactive concept <ArrowUpRight size={18} />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      {selected && (
        <Modal title={selected.title} onClose={() => setSelected(null)}>
          <InteractiveDemo p={selected} />
          <p className="concept-note" style={{ marginTop: 14 }}>
            Illustrative design concept — no live client website, metrics, or results claimed.
          </p>
          <p>{selected.summary}</p>
          <ul className="order-features" style={{ marginBottom: 18 }}>
            {selected.features.map((f) => (
              <li key={f}>• {f}</li>
            ))}
          </ul>
          <button
            type="button"
            className="btn btn-blue"
            style={{ width: '100%' }}
            onClick={() => {
              const chosen = selected;
              setSelected(null);
              onRequest(chosen);
            }}
          >
            Request a similar website
          </button>
        </Modal>
      )}
    </section>
  );
}
