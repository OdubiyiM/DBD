import { useState, type CSSProperties } from 'react';
import {
  ArrowUpRight,
  Monitor,
  Smartphone,
  Plus,
  Minus,
  Calendar,
  MapPin,
  ShoppingBag,
  ExternalLink,
  Code2,
  Globe,
  Heart,
  Sparkles,
  UtensilsCrossed,
  Building2,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { FEATURED_PROJECTS, projects, type Project } from '../siteConfig';
import hitechPreviewImg from '../assets/hitech-industrial.webp';
import gentlemansCutPreviewImg from '../assets/gentlemans-cut.webp';
import beautyConceptImg from '../assets/images/concept_beauty_salon_1796389114897.jpg';
import restaurantConceptImg from '../assets/images/concept_restaurant_dining_1796389114563.jpg';
import realestateConceptImg from '../assets/images/concept_realestate_villa_1796389114799.jpg';
import retailConceptImg from '../assets/images/concept_retail_fashion_1796389125568.jpg';
import { Modal } from './Shared';

const FEATURED_SCREENSHOTS: Record<string, string> = {
  'hitech-industrial': hitechPreviewImg,
  'gentlemans-cut': gentlemansCutPreviewImg,
};

const CONCEPT_IMAGES: Record<string, { src: string; alt: string }> = {
  beauty: {
    src: beautyConceptImg,
    alt: 'Editorial beauty and manicure studio desk with botanical serums',
  },
  restaurant: {
    src: restaurantConceptImg,
    alt: 'Smoky jollof rice bowl and grilled beef suya skewers on warm oak dining table',
  },
  realestate: {
    src: realestateConceptImg,
    alt: 'Contemporary Nigerian two-story duplex residence exterior at twilight',
  },
  retail: {
    src: retailConceptImg,
    alt: 'Curated structured handbag, fragrance bottle and earrings on soft linen',
  },
};

function ConceptBrowserPreview({ p, onOpen }: { p: Project; onOpen: () => void }) {
  const img = CONCEPT_IMAGES[p.id];

  return (
    <div
      className={`concept-showcase concept-${p.id}`}
      style={{ '--project-color': p.color } as CSSProperties}
    >
      <div className="concept-browser-frame">
        <div className="concept-browser-chrome" aria-hidden="true">
          <div className="concept-dots">
            <i />
            <i />
            <i />
          </div>
          <span className="concept-domain">{p.mockBrand}</span>
          <span className="concept-demo-tag">Concept UI</span>
        </div>

        {p.id === 'beauty' && (
          <div className="concept-canvas concept-canvas-beauty">
            <div className="concept-mini-nav">
              <strong className="concept-serif">STUDIO / BEAUTY</strong>
              <span>Nails · Spa · Hair · Brows</span>
            </div>
            <div className="concept-split">
              <div className="concept-split-copy">
                <small>ILLUSTRATIVE SALON CONCEPT</small>
                <b className="concept-serif">{p.headline}</b>
                <p>Warm service menu &amp; instant WhatsApp booking flow.</p>
                <button type="button" className="concept-action-pill" onClick={onOpen}>
                  Book treatment <ArrowUpRight size={12} aria-hidden="true" />
                </button>
              </div>
              <div className="concept-photo-wrap">
                <img src={img.src} alt={img.alt} loading="lazy" width={640} height={360} />
                <span className="concept-photo-float">Gel Manicure · ₦12k</span>
              </div>
            </div>
            <div className="concept-tile-strip" aria-hidden="true">
              <span>Nails</span>
              <span>Spa</span>
              <span>Hair</span>
              <span>Brows</span>
            </div>
          </div>
        )}

        {p.id === 'restaurant' && (
          <div className="concept-canvas concept-canvas-restaurant">
            <div className="concept-mini-nav">
              <strong>THE LOCAL TABLE</strong>
              <span>Open · Lagos Menu</span>
            </div>
            <div className="concept-split">
              <div className="concept-split-copy">
                <small>ILLUSTRATIVE BISTRO CONCEPT</small>
                <b className="concept-serif">{p.headline}</b>
                <p>Dish categories, NGN tray builder &amp; WhatsApp order dispatch.</p>
                <button type="button" className="concept-action-pill" onClick={onOpen}>
                  Explore menu <ArrowUpRight size={12} aria-hidden="true" />
                </button>
              </div>
              <div className="concept-photo-wrap">
                <img src={img.src} alt={img.alt} loading="lazy" width={640} height={360} />
                <span className="concept-photo-float">Smoky Jollof · ₦6,500</span>
              </div>
            </div>
            <div className="concept-tile-strip" aria-hidden="true">
              <span>Mains</span>
              <span>Beef Suya</span>
              <span>Pepper Soup</span>
              <span>Zobo</span>
            </div>
          </div>
        )}

        {p.id === 'realestate' && (
          <div className="concept-canvas concept-canvas-realestate">
            <div className="concept-mini-nav">
              <strong>PLACE / PROPERTY</strong>
              <span>Buy · Rent · Inspect</span>
            </div>
            <div className="concept-split">
              <div className="concept-split-copy">
                <small>ILLUSTRATIVE AGENCY CONCEPT</small>
                <b>{p.headline}</b>
                <p>Area filters, NGN property cards &amp; scheduled viewing requests.</p>
                <button type="button" className="concept-action-pill" onClick={onOpen}>
                  Filter listings <ArrowUpRight size={12} aria-hidden="true" />
                </button>
              </div>
              <div className="concept-photo-wrap">
                <img src={img.src} alt={img.alt} loading="lazy" width={640} height={360} />
                <span className="concept-photo-float">Ikeja GRA · ₦180M</span>
              </div>
            </div>
            <div className="concept-tile-strip" aria-hidden="true">
              <span>Lekki Phase 1</span>
              <span>Ikeja GRA</span>
              <span>Yaba</span>
              <span>Map View</span>
            </div>
          </div>
        )}

        {p.id === 'retail' && (
          <div className="concept-canvas concept-canvas-retail">
            <div className="concept-mini-nav">
              <strong>SELECT / GOODS</strong>
              <span>Catalog · Bag (1)</span>
            </div>
            <div className="concept-split">
              <div className="concept-split-copy">
                <small>ILLUSTRATIVE STORE CONCEPT</small>
                <b className="concept-serif">{p.headline}</b>
                <p>Clean product variants, wishlist saves &amp; seller checkout.</p>
                <button type="button" className="concept-action-pill" onClick={onOpen}>
                  Browse goods <ArrowUpRight size={12} aria-hidden="true" />
                </button>
              </div>
              <div className="concept-photo-wrap">
                <img src={img.src} alt={img.alt} loading="lazy" width={640} height={360} />
                <span className="concept-photo-float">Canvas Tote · ₦16k</span>
              </div>
            </div>
            <div className="concept-tile-strip" aria-hidden="true">
              <span>Skincare</span>
              <span>Accessories</span>
              <span>Gift Sets</span>
              <span>Variants</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const BEAUTY_SERVICES = [
  { name: 'Silk Press & Trim', category: 'Hair', duration: '75 mins', price: 18000 },
  { name: 'Classic Gel Manicure', category: 'Nails', duration: '45 mins', price: 12000 },
  { name: 'Botanical Glow Facial', category: 'Spa', duration: '60 mins', price: 24000 },
  { name: 'Soft Glam & Brows', category: 'Brows', duration: '55 mins', price: 35000 },
];
const BEAUTY_SLOTS = ['Fri · 2:00 PM', 'Sat · 11:00 AM', 'Sat · 3:30 PM'];

const MENU_ITEMS = [
  { id: 'jollof', name: 'Smoky Jollof & Grilled Chicken', cat: 'Mains', price: 6500 },
  { id: 'suya', name: 'Spiced Beef Suya Platter', cat: 'Grills', price: 8000 },
  { id: 'pepper', name: 'Catfish Pepper Soup', cat: 'Mains', price: 5500 },
  { id: 'zobo', name: 'Chilled Spiced Zobo', cat: 'Drinks', price: 1500 },
];

const PROPERTIES = [
  {
    id: 'lekki',
    title: '2-Bed Serviced Apartment',
    area: 'Lekki Phase 1',
    mode: 'Rent',
    type: 'Apartment',
    price: '₦6.5M / yr',
    specs: '24h Power · Pool · Security',
  },
  {
    id: 'ikeja',
    title: '4-Bed Semi-Detached Duplex',
    area: 'Ikeja GRA',
    mode: 'Buy',
    type: 'Duplex',
    price: '₦180M',
    specs: 'Fitted Kitchen · BQ · Parking',
  },
  {
    id: 'yaba',
    title: 'Corner Retail Showroom',
    area: 'Yaba Main Road',
    mode: 'Rent',
    type: 'Commercial',
    price: '₦4.2M / yr',
    specs: 'Street Frontage · 110 sqm',
  },
];

const RETAIL_ITEMS = [
  { id: 'serum', name: 'Glow Vitamin C Serum', cat: 'Skincare', price: 14500, variants: ['30ml', '50ml'] },
  { id: 'tote', name: 'Structured Everyday Tote', cat: 'Accessories', price: 16000, variants: ['Taupe', 'Navy'] },
  { id: 'gift', name: 'Botanical Care Gift Box', cat: 'Gift Sets', price: 28000, variants: ['Standard', 'Deluxe'] },
];

const CONCEPT_ICON: Record<string, JSX.Element> = {
  beauty: <Sparkles size={15} aria-hidden="true" />,
  restaurant: <UtensilsCrossed size={15} aria-hidden="true" />,
  realestate: <Building2 size={15} aria-hidden="true" />,
  retail: <ShoppingBag size={15} aria-hidden="true" />,
};

function InteractiveDemo({ p }: { p: Project }) {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const conceptPhoto = CONCEPT_IMAGES[p.id];

  // Beauty demo state
  const [beautySvc, setBeautySvc] = useState(BEAUTY_SERVICES[0].name);
  const [beautySlot, setBeautySlot] = useState(BEAUTY_SLOTS[0]);
  const [beautyConfirmed, setBeautyConfirmed] = useState(false);

  // Restaurant demo state
  const [menuCat, setMenuCat] = useState<string>('All');
  const [tray, setTray] = useState<Record<string, number>>({ jollof: 1 });
  const [orderSubmitted, setOrderSubmitted] = useState(false);

  // Real estate demo state
  const [propMode, setPropMode] = useState<'All' | 'Buy' | 'Rent'>('All');
  const [propType, setPropType] = useState<string>('All');
  const [selectedProp, setSelectedProp] = useState<string>('lekki');
  const [viewingRequested, setViewingRequested] = useState(false);

  // Retail demo state
  const [retailCat, setRetailCat] = useState<string>('All');
  const [retailVariant, setRetailVariant] = useState<Record<string, string>>({
    serum: '30ml',
    tote: 'Taupe',
    gift: 'Standard',
  });
  const [wishlist, setWishlist] = useState<Record<string, boolean>>({ tote: true });
  const [retailBag, setRetailBag] = useState<Record<string, number>>({ tote: 1 });
  const [retailCheckoutOk, setRetailCheckoutOk] = useState(false);

  const filteredMenu = menuCat === 'All' ? MENU_ITEMS : MENU_ITEMS.filter((m) => m.cat === menuCat);
  const trayTotal = MENU_ITEMS.reduce((sum, item) => sum + (tray[item.id] || 0) * item.price, 0);
  const trayQty = Object.values(tray).reduce((sum, n) => sum + n, 0);

  const filteredProps = PROPERTIES.filter((x) => {
    const matchMode = propMode === 'All' || x.mode === propMode;
    const matchType = propType === 'All' || x.type === propType;
    return matchMode && matchType;
  });
  const activeProp = filteredProps.find((x) => x.id === selectedProp) || filteredProps[0] || PROPERTIES[0];

  const filteredRetail = retailCat === 'All' ? RETAIL_ITEMS : RETAIL_ITEMS.filter((x) => x.cat === retailCat);
  const retailCount = Object.values(retailBag).reduce((sum, n) => sum + n, 0);
  const retailTotal = RETAIL_ITEMS.reduce((sum, item) => sum + (retailBag[item.id] || 0) * item.price, 0);

  return (
    <div className="demo-stage" style={{ '--project-color': p.color } as CSSProperties}>
      <div className="demo-banner">
        <strong>Concept project · Interactive demo</strong>
        <span>Illustrative preview only — not a live client website, booking, or real payment.</span>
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
        <div className="demo-hero-strip">
          <img src={conceptPhoto.src} alt={conceptPhoto.alt} width={640} height={240} />
          <div className="demo-hero-overlay">
            <span>{p.category}</span>
            <strong>{p.headline}</strong>
          </div>
        </div>

        {p.id === 'beauty' && (
          <div className="demo-body">
            <p className="demo-kicker">Step 1 · Select treatment</p>
            <div className="demo-list">
              {BEAUTY_SERVICES.map((svc) => (
                <button
                  key={svc.name}
                  type="button"
                  className={`demo-row ${beautySvc === svc.name ? 'is-picked' : ''}`}
                  aria-pressed={beautySvc === svc.name}
                  onClick={() => {
                    setBeautySvc(svc.name);
                    setBeautyConfirmed(false);
                  }}
                >
                  <div>
                    <strong>{svc.name}</strong>
                    <small>
                      <Clock size={12} /> {svc.category} · {svc.duration}
                    </small>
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
                  onClick={() => {
                    setBeautySlot(slot);
                    setBeautyConfirmed(false);
                  }}
                >
                  <Calendar size={13} /> {slot}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="demo-add-btn"
              onClick={() => setBeautyConfirmed(true)}
            >
              Simulate appointment request
            </button>
            <div className="demo-summary">
              {beautyConfirmed ? (
                <>
                  <CheckCircle2 size={14} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: 5 }} />
                  <strong>Simulated booking prepared:</strong> {beautySvc} at {beautySlot}. In a live build, this sends straight to your salon WhatsApp or booking inbox.
                </>
              ) : (
                <>
                  <strong>Selected:</strong> {beautySvc} · {beautySlot}. Click simulate above to preview customer confirmation.
                </>
              )}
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
                      <small>{item.cat} · ₦{item.price.toLocaleString('en-NG')}</small>
                    </div>
                    <div className="demo-qty">
                      <button
                        type="button"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => {
                          setOrderSubmitted(false);
                          setTray((prev) => ({ ...prev, [item.id]: Math.max(0, (prev[item.id] || 0) - 1) }));
                        }}
                      >
                        <Minus size={14} />
                      </button>
                      <span>{qty}</span>
                      <button
                        type="button"
                        aria-label={`Add ${item.name}`}
                        onClick={() => {
                          setOrderSubmitted(false);
                          setTray((prev) => ({ ...prev, [item.id]: (prev[item.id] || 0) + 1 }));
                        }}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              className="demo-add-btn"
              disabled={trayQty === 0}
              onClick={() => setOrderSubmitted(true)}
            >
              Simulate checkout (₦{trayTotal.toLocaleString('en-NG')})
            </button>
            <div className="demo-summary">
              {orderSubmitted ? (
                <>
                  <CheckCircle2 size={14} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: 5 }} />
                  <strong>Simulated order summary ready:</strong> {trayQty} {trayQty === 1 ? 'dish' : 'dishes'} totaling ₦{trayTotal.toLocaleString('en-NG')} (demo only — no real order placed).
                </>
              ) : (
                <>
                  <strong>Simulated tray:</strong> {trayQty} {trayQty === 1 ? 'dish' : 'dishes'} · Total ₦{trayTotal.toLocaleString('en-NG')}.
                </>
              )}
            </div>
          </div>
        )}

        {p.id === 'realestate' && (
          <div className="demo-body">
            <div className="demo-tabs">
              {(['All', 'Buy', 'Rent'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={propMode === m ? 'is-active' : ''}
                  aria-pressed={propMode === m}
                  onClick={() => {
                    setPropMode(m);
                    setViewingRequested(false);
                  }}
                >
                  {m}
                </button>
              ))}
              {['All', 'Apartment', 'Duplex', 'Commercial'].map((t) => (
                <button
                  key={t}
                  type="button"
                  className={propType === t ? 'is-active' : ''}
                  aria-pressed={propType === t}
                  onClick={() => {
                    setPropType(t);
                    setViewingRequested(false);
                  }}
                >
                  {t === 'All' ? 'All types' : t}
                </button>
              ))}
            </div>
            <div className="demo-list">
              {filteredProps.length === 0 ? (
                <p className="concept-note" style={{ margin: 0 }}>No sample listings match both filters — try &quot;All&quot;.</p>
              ) : (
                filteredProps.map((prop) => (
                  <button
                    key={prop.id}
                    type="button"
                    className={`demo-row ${activeProp.id === prop.id ? 'is-picked' : ''}`}
                    aria-pressed={activeProp.id === prop.id}
                    onClick={() => {
                      setSelectedProp(prop.id);
                      setViewingRequested(false);
                    }}
                  >
                    <div>
                      <strong>{prop.title}</strong>
                      <small>
                        <MapPin size={12} /> {prop.area} · {prop.mode} · {prop.specs}
                      </small>
                    </div>
                    <span>{prop.price}</span>
                  </button>
                ))
              )}
            </div>
            <div className="demo-map-strip" aria-hidden="true">
              <span>Illustrative Neighborhood Map</span>
              <div className="demo-map-pins">
                <em className={activeProp.id === 'ikeja' ? 'is-active' : ''}>Ikeja GRA</em>
                <em className={activeProp.id === 'yaba' ? 'is-active' : ''}>Yaba</em>
                <em className={activeProp.id === 'lekki' ? 'is-active' : ''}>Lekki Ph.1</em>
              </div>
            </div>
            <button
              type="button"
              className="demo-add-btn"
              onClick={() => setViewingRequested(true)}
            >
              Simulate viewing request
            </button>
            <div className="demo-summary">
              {viewingRequested ? (
                <>
                  <CheckCircle2 size={14} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: 5 }} />
                  <strong>Simulated viewing inquiry prepared:</strong> {activeProp.title} in {activeProp.area} ({activeProp.price}).
                </>
              ) : (
                <>
                  <strong>Selected listing:</strong> {activeProp.title} · {activeProp.area} ({activeProp.price}).
                </>
              )}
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
              {filteredRetail.map((item) => {
                const liked = Boolean(wishlist[item.id]);
                const qty = retailBag[item.id] || 0;
                return (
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
                    <div className="demo-qty">
                      <button
                        type="button"
                        aria-label={liked ? `Remove ${item.name} from wishlist` : `Save ${item.name} to wishlist`}
                        aria-pressed={liked}
                        onClick={() => setWishlist((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                      >
                        <Heart size={14} fill={liked ? '#DC2626' : 'none'} color={liked ? '#DC2626' : 'currentColor'} />
                      </button>
                      <button
                        type="button"
                        className="demo-add-btn"
                        onClick={() => {
                          setRetailCheckoutOk(false);
                          setRetailBag((prev) => ({ ...prev, [item.id]: (prev[item.id] || 0) + 1 }));
                        }}
                      >
                        <ShoppingBag size={14} /> Add ({qty})
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              className="demo-add-btn"
              disabled={retailCount === 0}
              onClick={() => setRetailCheckoutOk(true)}
            >
              Simulate seller order (₦{retailTotal.toLocaleString('en-NG')})
            </button>
            <div className="demo-summary">
              {retailCheckoutOk ? (
                <>
                  <CheckCircle2 size={14} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: 5 }} />
                  <strong>Simulated catalog bag queued:</strong> {retailCount} {retailCount === 1 ? 'item' : 'items'} totaling ₦{retailTotal.toLocaleString('en-NG')} (demo only — no card payment collected).
                </>
              ) : (
                <>
                  <strong>Simulated inquiry bag:</strong> {retailCount} {retailCount === 1 ? 'item' : 'items'} · ₦{retailTotal.toLocaleString('en-NG')}.
                </>
              )}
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
          <h2>Selected Work &amp; Design Concepts</h2>
          <p>
            Two live website projects featured below, alongside four separate interactive design concepts.
          </p>
        </div>

        <div className="featured-block">
          <div className="portfolio-subhead">
            <h3>Selected Work</h3>
            <p>Verified live website deployments available to inspect online.</p>
          </div>

          <div className="featured-grid">
            {FEATURED_PROJECTS.map((item) => (
              <article className="featured-card" data-reveal key={item.id}>
                <div className="featured-media">
                  <div className="featured-browser-bar" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                    <span>{item.domain}</span>
                  </div>
                  <div className="featured-screenshot">
                    <img
                      src={FEATURED_SCREENSHOTS[item.id]}
                      alt={item.screenshotAlt}
                      loading="lazy"
                      width={960}
                      height={600}
                    />
                  </div>
                </div>

                <div className="featured-body">
                  <div className="featured-meta">
                    <span className="featured-loc">
                      <MapPin size={13} aria-hidden="true" />
                      {item.category} · {item.location}
                    </span>
                    <span className="featured-badge">
                      <Globe size={12} aria-hidden="true" />
                      {item.statusLabel}
                    </span>
                  </div>

                  <h4>{item.title}</h4>
                  <p className="featured-summary">{item.summary}</p>

                  <div className="featured-headings-box">
                    <span className="featured-headings-label">Featured site sections</span>
                    <ul className="featured-highlights">
                      {item.siteHeadings.map((heading) => (
                        <li key={heading}>{heading}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="featured-actions">
                    <a
                      href={item.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-blue"
                    >
                      View Live Website <ExternalLink size={16} aria-hidden="true" />
                    </a>
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline-dark"
                    >
                      <Code2 size={16} aria-hidden="true" /> Source Code
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="concepts-block">
          <div className="portfolio-subhead">
            <h3>Interactive Design Concepts</h3>
            <p>Illustrative concepts showing what DBD can create — not past work or live client projects.</p>
          </div>

          <div className="project-grid">
            {projects.map((p) => (
              <article className="project-card" data-reveal key={p.id}>
                <ConceptBrowserPreview p={p} onOpen={() => setSelected(p)} />
                <div className="project-body">
                  <div className="project-meta">
                    <span className="concept-cat-inline">
                      {CONCEPT_ICON[p.id]}
                      {p.category}
                    </span>
                    <span>Illustrative concept</span>
                  </div>
                  <h4>{p.title}</h4>
                  <p>{p.summary}</p>
                  <ul className="concept-feature-line">
                    {p.features.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                  <button type="button" className="project-link" onClick={() => setSelected(p)}>
                    Try interactive concept <ArrowUpRight size={18} />
                  </button>
                </div>
              </article>
            ))}
          </div>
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
