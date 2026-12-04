import React, { useEffect, useRef, useState } from "react";
import { Menu, X, MessageCircle, ShoppingCart, MapPin, Check, Monitor, Store, Rocket, ChevronRight, Bot, Instagram, Youtube, Linkedin, Music2, Target, BarChart3, Zap, ShieldCheck, Users, Briefcase, TrendingUp, Headphones } from "lucide-react";
import portraitImg from "./assets/founder.webp";

import { PLANS, SERVICES, CHECKS, site } from "./siteConfig";
import { ProjectGrid } from "./components/ProjectGrid";
import { OrderDialog } from "./components/OrderDialog";
import { FAQ, ContactLink } from "./components/Shared";

function Swoosh() {
  return <svg aria-hidden="true" viewBox="0 0 320 16" preserveAspectRatio="none"><path d="M4 11 C 60 4, 140 13, 210 7 S 290 5, 316 9" fill="none" stroke="#0090FF" strokeWidth="5" strokeLinecap="round" /></svg>;
}
function Logo({ variant, width }: { variant: "dark" | "light"; width?: number }) {
  const dark = variant === "dark";
  const dColor = dark ? "#FFFFFF" : "#101827";
  const bracketColor = dark ? "#38BDF8" : "#0090FF";
  const wordColor = dark ? "#FFFFFF" : "#101827";
  const tagColor = dark ? "#38BDF8" : "#0369A1";
  return <div className="logo-svg" role="img" aria-label="Dara Digital Build — Build. Transform. Grow." style={width ? { width } : undefined}>
    <svg viewBox="0 0 280 118" role="img" aria-label="Dara Digital Build — Build. Transform. Grow." xmlns="http://www.w3.org/2000/svg" style={{ display: "block", width: "100%", height: "auto", background: "transparent", overflow: "visible" }}>
      <text x="140" y="62" textAnchor="middle" fontFamily="ui-sans-system, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"><tspan fill={bracketColor} fontSize="48" fontWeight="800">&lt;</tspan><tspan fill={dColor} fontSize="72" fontWeight="900">D</tspan><tspan fill={bracketColor} fontSize="48" fontWeight="800">&gt;</tspan></text>
      <text x="140" y="92" textAnchor="middle" fill={wordColor} fontSize="28" fontWeight="800" letterSpacing="0" fontFamily="ui-sans-system, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif">Dara Digital Build</text>
      <text x="140" y="112" textAnchor="middle" fill={tagColor} fontSize="14" fontWeight="600" fontFamily="ui-sans-system, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif">Build. Transform. Grow.</text>
    </svg>
  </div>;
}
function LightLogo() { return <Logo variant="light" />; }
function DarkLogo({ width }: { width?: number }) { return <Logo variant="dark" width={width} />; }
function Laptop3D() {
  return <div className="svc-laptop" aria-hidden="true">
    <div className="laptop-screen"><div className="laptop-screen-inner">Festive Revamp<br /><span>For Growing Businesses</span></div></div>
    <div className="laptop-base" />
  </div>;
}
function Pin3D() {
  return <div className="svc-pin-wrap" aria-hidden="true">
    <div className="pin-ring" /><div className="pin-ring r2" />
    <div className="svc-pin"><div className="svc-pin-hole" /></div>
    <div className="pin-shadow" />
  </div>;
}
function Chart3D() {
  return <div className="svc-chart" aria-hidden="true">
    {[40, 70, 55, 90, 115].map((h, i) => <div key={i} className="svc-bar" style={{ "--h": `${h}px`, "--i": i } as React.CSSProperties}><div className="svc-bar-inner" /></div>)}
    <div className="svc-arrow">↗</div>
  </div>;
}

export default function App() {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("Home");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [orderPlan, setOrderPlan] = useState<(typeof PLANS)[number] | null>(null);
  const [toast, setToast] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatMsgs, setChatMsgs] = useState<{ from: "bot" | "user"; text: string }[]>([{ from: "bot", text: "Hi, I’m DBD’s automated FAQ assistant (not live AI). Ask about services, pricing or ordering. Please avoid sharing sensitive information." }]);
  const [heroTilt, setHeroTilt] = useState({ rx: 2, ry: -6, gx: 50, gy: 35, scale: 1 });
  const [aboutTilt, setAboutTilt] = useState({ rx: 0, ry: 6, scale: 1 });
  const [aboutOpen, setAboutOpen] = useState(false);
  const [portraitFlip, setPortraitFlip] = useState(false);
  const [statLift, setStatLift] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    const els = document.querySelectorAll("[data-reveal]");
    const ob = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("revealed"); ob.unobserve(e.target); } }), { threshold: 0.12 });
    els.forEach(el => ob.observe(el));
    return () => ob.disconnect();
  }, []);
  useEffect(() => {
    const els = document.querySelectorAll(".svc-cell");
    const ob = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in-view"); ob.unobserve(e.target); } }), { threshold: 0.15 });
    els.forEach(el => ob.observe(el));
    return () => ob.disconnect();
  }, []);
  useEffect(() => {
    const ids = ["home", "about", "services", "projects", "pricing", "faq", "contact"];
    const onScroll = () => {
      let cur = "Home";
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 160) cur = id === "faq" ? "Contact" : id[0].toUpperCase() + id.slice(1);
      }
      setActive(cur);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => { if (chatOpen && chatEndRef.current?.parentElement) chatEndRef.current.parentElement.scrollTop = chatEndRef.current.parentElement.scrollHeight; }, [chatMsgs, chatOpen]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") { setChatOpen(false); setMobileMenu(false); } };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, []);
  useEffect(() => { if (!toast) return; toastTimer.current = window.setTimeout(() => setToast(""), 3200); return () => { if (toastTimer.current) window.clearTimeout(toastTimer.current); }; }, [toast]);

  function go(target: string) {
    setMobileMenu(false);
    const map: Record<string, string> = { Home: "home", Services: "services", Pricing: "pricing", Projects: "projects", About: "about", Contact: "contact", FAQ: "faq", "Terms & Privacy": "privacy" };
    const base = map[target] || "home";
    const el = document.getElementById(base);
    if (el) { window.history.replaceState(null, "", "#" + base); el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
    setActive(target === "FAQ" || target === "Terms & Privacy" ? "Contact" : target);
  }
  function tiltCard(e: React.MouseEvent<HTMLElement> | React.TouchEvent<HTMLElement>, touch?: { x: number; y: number }) {
    if (window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 767px)").matches) return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const cx = touch ? touch.x : (e as React.MouseEvent).clientX;
    const cy = touch ? touch.y : (e as React.MouseEvent).clientY;
    const x = Math.min(1, Math.max(0, (cx - r.left) / r.width));
    const y = Math.min(1, Math.max(0, (cy - r.top) / r.height));
    el.style.setProperty("--rx", `${(0.5 - y) * 20}deg`);
    el.style.setProperty("--ry", `${(x - 0.5) * 28}deg`);
    el.style.setProperty("--mx", `${x * 100}%`);
    el.style.setProperty("--my", `${y * 100}%`);
    el.style.setProperty("--scale", "1.04");
  }
  function resetTilt(e: React.SyntheticEvent<HTMLElement>) {
    const el = e.currentTarget;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--scale", "1");
  }
  function tiltLimits() { if (window.innerWidth >= 1024) return { x: 8, y: 12 }; if (window.innerWidth >= 768) return { x: 6, y: 6 }; return { x: 0, y: 0 }; }
  function onHeroMove(e: React.MouseEvent<HTMLElement>) { if (window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 767px)").matches) return; const r = e.currentTarget.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width; const y = (e.clientY - r.top) / r.height; const l = tiltLimits(); setHeroTilt({ rx: (0.5 - y) * l.x * 2, ry: (x - 0.5) * l.y * 2, gx: x * 100, gy: y * 100, scale: 1.03 }); }
  function onAboutMove(e: React.MouseEvent<HTMLElement>) { if (window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 767px)").matches) return; const r = e.currentTarget.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width; const y = (e.clientY - r.top) / r.height; const l = tiltLimits(); setAboutTilt({ rx: (y - 0.5) * l.x * 2, ry: -(x - 0.5) * l.y * 2, scale: 1.01 }); }
  function resetHero() { setHeroTilt({ rx: 2, ry: -6, gx: 50, gy: 35, scale: 1 }); }
  function resetAbout() { setAboutTilt({ rx: 0, ry: 6, scale: 1 }); }
  function flipPortrait() { setPortraitFlip(true); setToast("Hi, I'm Dara 👋"); window.setTimeout(() => setPortraitFlip(false), 650); }
  function planForService(id: string) { return id === "website" ? PLANS[0] : id === "maps" ? PLANS[1] : PLANS[3]; }
  function openOrder(plan: (typeof PLANS)[number]) { setChatOpen(false); setOrderPlan(plan); }
  function sendChat(text: string) {
    const q = text.trim().slice(0, 400); if (!q) return;
    const low = q.toLowerCase();
    let reply = "Ask about services, pricing or ordering. Use the contact options or prepare an order request for a tailored quote.";
    if (/much|price|cost|pricing|plan/.test(low)) reply = PLANS.map(p => `${p.id}: ${p.price === "Custom" ? "custom quote" : `from ₦${p.price}`}`).join(" · ") + ". Final scope and quote must be agreed before work begins.";
    else if (/order|buy|place|how/.test(low)) reply = "Choose a pricing plan, prepare your request and send it using a configured contact method. No order or payment is confirmed until Dara replies.";
    else if (/revamp|redesign|festiv/.test(low)) reply = "We offer seasonal content updates, mobile fixes and website redesigns. Existing websites are quoted after reviewing the scope.";
    else if (/service|what.*do|offer|website|maps|growth/.test(low)) reply = SERVICES.map(s => s.title + ": " + s.text).join(" ");
    else if (/dara|about|who/.test(low)) reply = site.founder;
    else if (/whatsapp|contact|talk|human/.test(low)) reply = site.whatsapp || site.email ? "Use the configured contact buttons in the footer or order form." : "Business contact details have not been configured. You can prepare and copy an inquiry in the order form.";
    setChatMsgs(m => [...m.slice(-38), { from: "user" as const, text: q }, { from: "bot" as const, text: reply }]);
    setChatInput("");
  }

  const navItems = ["Home", "Services", "Projects", "Pricing", "About", "Contact"];

  return <div data-safe-area-inset-root style={{ boxSizing: "border-box", paddingTop: "var(--safe-area-inset-top, 0px)", minHeight: "100vh", background: "#050B2E", color: "#fff", overflowX: "clip" }}>
    <a className="skip" href="#main">Skip to main content</a>
    <header data-safe-area-sticky-top style={{ position: "sticky", top: "var(--safe-area-inset-top, 0px)", zIndex: 40, background: scrolled ? "rgba(2,6,23,.96)" : "rgba(5,11,46,.82)", boxShadow: scrolled ? "0 12px 30px rgba(0,0,0,.35)" : "none", borderBottom: "1px solid rgba(0,144,255,.18)", transition: "background .25s, box-shadow .25s" }}>
      <div className="wrap" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, minHeight: 72 }}>
        {/* Desktop logo */}
        <a href="#home" onClick={(e) => { e.preventDefault(); go("Home"); }} className="desktop-only logo-link" aria-label="Dara Digital Build — Home" style={{ display: "flex", alignItems: "center", textDecoration: "none", background: "transparent" }}>
          <DarkLogo width={138} />
        </a>
        {/* Mobile logo */}
        <a href="#home" onClick={(e) => { e.preventDefault(); go("Home"); }} className="mobile-only logo-link" aria-label="Dara Digital Build — Home" style={{ display: "flex", alignItems: "center", textDecoration: "none", background: "transparent" }}>
          <DarkLogo width={116} />
        </a>
        <nav aria-label="Main navigation" className="desktop-only" style={{ display: "flex", gap: 26, fontWeight: 700, fontSize: 14 }}>
          {navItems.map(n => <a key={n} href={"#" + n.toLowerCase()} onClick={(e) => { e.preventDefault(); go(n); }} aria-current={active === n ? "location" : undefined} style={{ color: active === n ? "#fff" : "#CBD5E1", textDecoration: "none", paddingBottom: 4, borderBottom: active === n ? "3px solid #0090FF" : "3px solid transparent" }}>{n}</a>)}
        </nav>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <ContactLink className="btn btn-blue desktop-only" style={{ borderRadius: 99, minHeight: 42, padding: "10px 16px" }} onUnavailable={() => openOrder(PLANS[0])}><MessageCircle size={17} /> Chat on WhatsApp</ContactLink>
          <button className="mobile-only" aria-label={mobileMenu ? "Close menu" : "Open menu"} aria-expanded={mobileMenu} aria-controls="mobile-nav" onClick={() => setMobileMenu(!mobileMenu)} style={{ background: "transparent", color: "#fff", border: "none", width: 44, height: 44, display: "grid", placeItems: "center", cursor: "pointer" }}>{mobileMenu ? <X /> : <Menu />}</button>
        </div>
      </div>
      {mobileMenu && <nav id="mobile-nav" className="mobile-only mobile-nav" aria-label="Mobile navigation" style={{ padding: "0 20px 18px", display: "grid", gap: 2 }}>{navItems.map(n => <a key={n} href={"#" + n.toLowerCase()} onClick={(e) => { e.preventDefault(); go(n); }} style={{ color: "#fff", textDecoration: "none", padding: "12px 6px", borderBottom: "1px solid #1E293B", fontWeight: 700, minHeight: 44, display: "flex", alignItems: "center" }}>{n}</a>)}<ContactLink className="btn btn-blue" style={{ marginTop: 12, borderRadius: 99 }} onUnavailable={() => openOrder(PLANS[0])}><MessageCircle size={17} /> Chat on WhatsApp</ContactLink></nav>}
    </header>

    <main id="main" tabIndex={-1}>
      {/* DESKTOP HERO */}
      <section id="home" aria-label="Home" className="main-hero" style={{ position: "relative", overflow: "hidden", padding: "38px 0 76px" }}>
        <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "radial-gradient(560px 380px at 6% 0%, rgba(0,144,255,.28), transparent 65%), radial-gradient(620px 420px at 96% 90%, rgba(0,119,230,.32), transparent 65%)" }} />
        <div aria-hidden="true" className="orb" style={{ width: 120, height: 120, left: "4%", top: "18%" }} />
        <div aria-hidden="true" className="orb" style={{ width: 90, height: 90, right: "8%", top: "8%", animationDelay: "1.2s" }} />
        <div className="wrap" style={{ position: "relative" }}>
          <div className="hero-triple">
          <div className="hero-copy hero-enter-left">
            <p style={{ display: "inline-flex", alignItems: "center", gap: 8, border: "1px solid #0090FF", color: "#fff", padding: "8px 14px", borderRadius: 99, fontSize: 13, fontWeight: 800 }}><MapPin size={15} color="#0090FF" /> Local Business Growth Solution</p>
            <h1 style={{ fontSize: "clamp(32px,3.3vw,46px)", lineHeight: 1.05, margin: "18px 0", color: "#fff" }}>{site.heroLead}<br /><span className="swoosh" style={{ color: "#38BDF8" }}>{site.heroAccent}<Swoosh /></span></h1>
            <p style={{ fontSize: 16, color: "#CBD5E1", margin: 0 }}>{site.heroCopy}</p><p className="hero-price">New websites from ₦100,000 · Smaller festive revamps available</p>
            <div style={{ display: "grid", gap: 8, marginTop: 20 }}>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>{CHECKS.slice(0, 2).map(t => <span key={t} style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 14, fontWeight: 700 }}><span style={{ width: 22, height: 22, borderRadius: "50%", background: "#0090FF", display: "grid", placeItems: "center" }}><Check size={14} strokeWidth={3} /></span>{t}</span>)}</div>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>{CHECKS.slice(2).map(t => <span key={t} style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 14, fontWeight: 700 }}><span style={{ width: 22, height: 22, borderRadius: "50%", background: "#0090FF", display: "grid", placeItems: "center" }}><Check size={14} strokeWidth={3} /></span>{t}</span>)}</div>
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 24 }}>
              <button className="btn btn-blue" onClick={() => openOrder(PLANS[0])} style={{ borderRadius: 99 }}><ShoppingCart size={18} /> Place an Order</button>
              <ContactLink className="btn btn-outline-w" style={{ borderRadius: 99 }} onUnavailable={() => openOrder(PLANS[0])}><MessageCircle size={18} /> Chat on WhatsApp</ContactLink>
            </div>
          </div>
          <div aria-hidden="true" className="hero-orb hero-orb-a" style={{ transform: `translate(${heroTilt.gx * 0.2 - 10}px, ${heroTilt.gy * 0.2 - 10}px)` }} />
          <div aria-hidden="true" className="hero-orb hero-orb-b" style={{ transform: `translate(${20 - heroTilt.gx * 0.2}px, ${20 - heroTilt.gy * 0.2}px)` }} />
          {/* Portrait */}
          <div className="hero-portrait-wrap hero-enter-middle" style={{ perspective: 1400 }}>
            <div className="hero-portrait-float">
              <div className="hero-portrait-card hero-portrait-enter" role="button" tabIndex={0} aria-label="Portrait of Dara. Activate to say hello."
                onMouseMove={onHeroMove} onMouseLeave={resetHero}
                onTouchStart={() => { if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setHeroTilt({ rx: -4, ry: 6, gx: 50, gy: 35, scale: 1.03 }); window.setTimeout(resetHero, 350); } }}
                onClick={flipPortrait}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flipPortrait(); } }}
                style={{ transform: `rotate(-2deg) rotateX(${heroTilt.rx}deg) rotateY(${heroTilt.ry + (portraitFlip ? 8 : 0)}deg) scale(${heroTilt.scale})` }}>
                <div className="portrait-frame">
                  <img src={portraitImg} alt="Dara, founder of Dara Digital Build" />
                  <div className="hero-glare" aria-hidden="true" style={{ background: `radial-gradient(320px circle at ${heroTilt.gx}% ${heroTilt.gy}%, rgba(255,255,255,.28), transparent 60%)` }} />
                </div>
              </div>
            </div>
          </div>
          {/* About card desktop */}
          <aside id="about" aria-label="About Me" className="about-3d hero-enter-right"
            onMouseMove={onAboutMove} onMouseLeave={resetAbout}
            onClick={(e) => { if ((e.target as Element).closest("button,a")) return; setAboutOpen(v => !v); }}
            onKeyDown={(e) => { if (e.target !== e.currentTarget) return; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setAboutOpen(v => !v); } }}
            tabIndex={0}
            style={{ transform: `rotateX(${aboutTilt.rx}deg) rotateY(${aboutTilt.ry}deg) scale(${aboutOpen ? 1.02 : aboutTilt.scale}) translateZ(${aboutOpen ? 30 : 0}px)` }}>
            <span className="about-layer about-pill" style={{ transform: "translateZ(40px)" }}>About Me</span>
            <h2 className="about-layer" style={{ transform: "translateZ(35px)", fontSize: 22, margin: "14px 0 8px", lineHeight: 1.2 }}>Hi, I&apos;m Dara 👋</h2>
            <p className="about-layer" style={{ transform: "translateZ(25px)", color: "#CBD5E1", fontSize: 15, margin: 0, lineHeight: 1.6 }}>{site.founder}</p>
            <div className="about-layer" style={{ transform: "translateZ(20px)", height: 1, background: "rgba(255,255,255,.18)", margin: "18px 0" }} />
            <div className="about-layer" style={{ transform: "translateZ(45px)", display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 12 }}>
              <div tabIndex={0} role="button" aria-label="Project concepts" className={`about-stat ${statLift === "projects" ? "is-lifted" : ""}`}
                onMouseEnter={() => setStatLift("projects")} onMouseLeave={() => setStatLift(null)} onFocus={() => setStatLift("projects")} onBlur={() => setStatLift(null)}
                onClick={(e) => { e.stopPropagation(); setStatLift("projects"); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setStatLift("projects"); } }}
                style={{ display: "flex", gap: 9, alignItems: "flex-start", transform: statLift === "projects" ? "translateZ(30px) scale(1.08)" : "none" }}><Briefcase size={24} color="#0090FF" /><div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.25 }}><span>Project</span><br /><span style={{ fontWeight: 500, color: "#CBD5E1", fontSize: 14 }}>Concepts</span></div></div>
              <div tabIndex={0} role="button" aria-label="Local business focus" className={`about-stat ${statLift === "local" ? "is-lifted" : ""}`}
                onMouseEnter={() => setStatLift("local")} onMouseLeave={() => setStatLift(null)} onFocus={() => setStatLift("local")} onBlur={() => setStatLift(null)}
                onClick={(e) => { e.stopPropagation(); setStatLift("local"); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setStatLift("local"); } }}
                style={{ display: "flex", gap: 9, alignItems: "flex-start", transform: statLift === "local" ? "translateZ(30px) scale(1.08)" : "none" }}><Users size={24} color="#0090FF" /><div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.25 }}>Local<br /><span style={{ fontWeight: 500, color: "#CBD5E1", fontSize: 14 }}>Business<br />Focus</span></div></div>
            </div>
            {aboutOpen && <div className="about-layer" style={{ transform: "translateZ(45px)", display: "grid", gap: 10, marginTop: 20 }}>
              <button className="btn btn-blue" onClick={(e) => { e.stopPropagation(); openOrder(PLANS[0]); }} style={{ borderRadius: 99, width: "100%" }}><ShoppingCart size={18} /> Place an Order</button>
              <ContactLink className="btn btn-outline-w" onUnavailable={() => openOrder(PLANS[0])} style={{ borderRadius: 99, width: "100%" }}><MessageCircle size={18} /> Chat on WhatsApp</ContactLink>
            </div>}
          </aside>
          </div>
        </div>
        {/* Value bar */}
        <div className="wrap" style={{ position: "relative", marginTop: 34 }}>
          <div data-reveal className="lift value-grid" style={{ background: "#F1F5F9", color: "#101827", borderRadius: 999, padding: "20px 26px", display: "grid", gap: 18, boxShadow: "0 18px 40px rgba(0,0,0,.28)" }}>
            {[{ i: <Target color="#0090FF" />, t: "Be Found Easily", s: "Make it easier for people searching near you to find you." }, { i: <BarChart3 color="#0090FF" />, t: "Attract More Customers", s: "Make it easier for visitors to contact you." }, { i: <Zap color="#0090FF" />, t: "A Professional Look", s: "Build trust and stand out from competitors." }, { i: <Headphones color="#0090FF" />, t: "Ongoing Support", s: "Support options agreed for your project." }].map(x => <div key={x.t} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}><span style={{ flexShrink: 0 }}>{x.i}</span><div><strong style={{ fontSize: 14, lineHeight: 1.25 }}>{x.t}</strong><p style={{ margin: "4px 0 0", fontSize: 14, color: "#475569", lineHeight: 1.45 }}>{x.s}</p></div></div>)}
          </div>
        </div>
      </section>

      {/* 3D SERVICES */}
      <section id="services" aria-label="Services" className="services-3d" onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--ox", String(((e.clientX - r.left) / r.width - 0.5) * 2)); e.currentTarget.style.setProperty("--oy", String(((e.clientY - r.top) / r.height - 0.5) * 2)); }}>
        <div aria-hidden="true" className="svc-orb o1" />
        <div aria-hidden="true" className="svc-orb o2" />
        <div className="wrap">
          <div className="svc-head"><LightLogo /><span className="eyebrow svc-pill" style={{ marginTop: 16 }}>OUR SERVICES</span><h2 style={{ fontSize: "clamp(28px,4vw,42px)", margin: "12px 0 6px" }}>What We Do for Your Business</h2><p style={{ color: "#475569", margin: 0 }}>Simple, practical and result-driven digital solutions.</p></div>
          <div className="services-grid">
            {SERVICES.map(s => <div key={s.id} className="svc-cell"><div className="svc-float">
              <article tabIndex={0} aria-expanded={expanded === s.id} className={`svc-card ${s.dark ? "dark" : "light"}${expanded === s.id ? " is-expanded" : ""}`}
                onClick={(e) => { if ((e.target as HTMLElement).closest("button")) return; setExpanded(expanded === s.id ? null : s.id); }}
                onKeyDown={(e) => { if ((e.target as HTMLElement).closest("button")) return; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setExpanded(expanded === s.id ? null : s.id); } }}
                onMouseMove={(e) => tiltCard(e)} onMouseLeave={(e) => resetTilt(e)}
                onTouchMove={(e) => { if (window.innerWidth < 768) return; const t = e.touches[0]; const el = e.currentTarget; if (t) { tiltCard(e, { x: t.clientX, y: t.clientY }); window.setTimeout(() => { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); el.style.setProperty("--scale", "1"); }, 150); } }}
                onTouchEnd={(e) => resetTilt(e)}>
                <div className="svc-glare" aria-hidden="true" />
                <div className="svc-visual">{s.id === "website" ? <Laptop3D /> : s.id === "maps" ? <Pin3D /> : <Chart3D />}</div>
                <h3 className="svc-title"><span>{s.icon}</span>{s.title}</h3>
                <p className="svc-text">{s.text}</p>
                <div className="svc-actions">
                  <button className="svc-learn" onClick={() => setExpanded(expanded === s.id ? null : s.id)} aria-expanded={expanded === s.id}>Learn More <ChevronRight size={16} /></button>
                  <div className="svc-order-row"><button className="btn btn-blue svc-order" onClick={() => openOrder(planForService(s.id))}><ShoppingCart size={16} /> Place an Order →</button></div>
                </div>
              </article>
              <div className="svc-floor" aria-hidden="true" />
            </div></div>)}
          </div>
        </div>
      </section>

      <ProjectGrid onRequest={() => openOrder(PLANS[0])} />

      {/* DESKTOP PRICING */}
      <section id="pricing" aria-label="Pricing" className="pricing-section" style={{ padding: "56px 0 40px" }}>
        <div className="wrap" style={{ textAlign: "center" }}><span className="eyebrow" style={{ border: "1px solid #0090FF", padding: "7px 14px", borderRadius: 99 }}>Pricing Plans</span><h2 style={{ fontSize: "clamp(28px,4vw,42px)", margin: "12px 0 6px" }}>Choose a Plan That Fits Your Business</h2><p style={{ color: "#CBD5E1", margin: 0 }}>Starting prices for businesses of all sizes. Final scope and extras are agreed in your quote.</p></div>
        <div className="wrap pricing-grid" style={{ display: "grid", gap: 20, marginTop: 40 }}>
          {PLANS.map(p => <article key={p.id} data-reveal className="pricing-card" style={{ position: "relative", background: "#0A1128", border: p.featured ? "2px solid #0090FF" : "1px solid rgba(0,144,255,.35)", borderRadius: 20, padding: 26, textAlign: "left", boxShadow: p.featured ? "0 0 36px rgba(0,144,255,.3)" : "none" }}>
            <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}><span style={{ color: "#0090FF" }}>{p.icon}</span><div><h3 style={{ margin: 0, fontSize: 20 }}>{p.id}</h3><p style={{ margin: "2px 0 0", fontSize: 13, color: "#94A3B8" }}>{p.sub}</p></div></div>
            <p style={{ fontSize: 32, fontWeight: 900, margin: "16px 0 10px", paddingBottom: 12, borderBottom: "1px solid rgba(255,255,255,.14)" }}>{p.price === "Custom" ? "Custom quote" : `₦${p.price}+`}</p>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 9 }}>{p.features.map(f => <li key={f} style={{ display: "flex", gap: 8, fontSize: 14, color: "#E2E8F0" }}><span style={{ width: 20, height: 20, borderRadius: "50%", background: "#0090FF", display: "grid", placeItems: "center", flexShrink: 0 }}><Check size={12} strokeWidth={3} /></span>{f}</li>)}</ul>
            <button className={p.featured ? "btn btn-blue" : "btn btn-outline-w"} onClick={() => openOrder(p)} style={{ width: "100%", marginTop: 22, borderRadius: 99 }}>Order {p.id}</button>
          </article>)}
        </div>
      </section>

      <FAQ />

      {/* CTA */}
      <section aria-label="Ready to grow" style={{ padding: "0 0 36px" }}>
        <div className="wrap"><div data-reveal style={{ background: "linear-gradient(90deg,#075985,#0369A1,#075985)", borderRadius: 20, padding: "26px 22px", display: "flex", justifyContent: "space-between", gap: 20, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ display: "flex", gap: 16, alignItems: "center", minWidth: 0 }}>
            <span style={{ fontSize: 40, flexShrink: 0 }} className="desktop-only">🚀</span>
            <span style={{ fontSize: 38, flexShrink: 0 }} className="mobile-only">📈</span>
            <div><h3 style={{ margin: 0, fontSize: "clamp(22px,3vw,28px)" }}>Ready to Grow Your Business?</h3>
              <p className="desktop-only" style={{ margin: "4px 0 0", color: "#E0F2FE" }}>Let&apos;s get your business online and found on Google Maps today.</p>
              <p className="mobile-only" style={{ margin: "4px 0 0", color: "#E0F2FE", fontSize: 14 }}>Let&apos;s build your website and get your business found on Google Maps today.</p>
            </div>
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}><button className="btn btn-white" onClick={() => openOrder(PLANS[0])} style={{ borderRadius: 99 }}><ShoppingCart size={18} /> Place an Order</button><ContactLink className="btn btn-outline-w" style={{ borderRadius: 99 }} onUnavailable={() => openOrder(PLANS[0])}><MessageCircle size={18} /> Chat on WhatsApp</ContactLink></div>
        </div></div>
      </section>
    </main>

    <footer id="contact" className="site-footer">
      <div className="wrap footer-grid">
        <div><DarkLogo /><p>Digital solutions that help local businesses look professional, get found on Google Maps, and attract more customers.</p></div>
        <nav aria-label="Footer quick links"><strong>Quick Links</strong>{navItems.map(n => <a key={n} href={"#"+n.toLowerCase()} onClick={e=>{e.preventDefault();go(n);}}>{n}</a>)}</nav>
        <nav aria-label="Company"><strong>Company</strong><a href="#about" onClick={e=>{e.preventDefault();go("About");}}>About Me</a><a href="#faq">FAQ</a><a href="#privacy">Privacy &amp; orders</a></nav>
        <div><strong>Contact Me</strong><p><MapPin size={16} color="#38BDF8" /> Nigeria · Remote services</p>{site.whatsapp && <ContactLink className="footer-contact" onUnavailable={()=>openOrder(PLANS[0])}><MessageCircle size={18}/> Chat on WhatsApp</ContactLink>}{site.email && <p><a href={`mailto:${site.email}`}>{site.email}</a></p>}{!site.whatsapp && !site.email && <p>Business contact details are being configured.</p>}<button className="btn btn-outline-w" onClick={()=>openOrder(PLANS[0])}>Prepare an inquiry</button></div>
      </div>
      <div className="wrap footer-privacy" id="privacy"><strong>Privacy &amp; orders</strong><p>This version prepares inquiry messages on your device. It does not store your form or chat on a DBD server, take payments, or confirm bookings. Sending an inquiry via email or WhatsApp uses that provider and shares the message with DBD. Final price, scope, delivery and payment terms are agreed individually.</p></div>
      <div className="wrap footer-bottom">© {new Date().getFullYear()} Dara Digital Build. All rights reserved.</div>
    </footer>

    {/* AI ASSISTANT */}
    <button onClick={() => setChatOpen(!chatOpen)} aria-label={chatOpen ? "Close DBD FAQ assistant" : "Open DBD FAQ assistant"} aria-expanded={chatOpen} style={{ position: "fixed", left: 16, bottom: 16, zIndex: 60, background: "#fff", color: "#101827", border: "none", borderRadius: 99, padding: "8px 14px 8px 8px", display: "flex", alignItems: "center", gap: 10, fontWeight: 800, minHeight: 52, cursor: "pointer", boxShadow: "0 10px 30px rgba(0,0,0,.3)" }}>
      <span style={{ position: "relative", width: 36, height: 36, borderRadius: "50%", background: "#0090FF", display: "grid", placeItems: "center" }}><Bot size={20} color="#fff" /></span>
      <span style={{ textAlign: "left", lineHeight: 1.2 }} className="desktop-only">Ask DBD<br /><span style={{ fontSize: 11, fontWeight: 500, color: "#64748B" }}>FAQ assistant</span></span>
      <span style={{ textAlign: "left", lineHeight: 1.2 }} className="mobile-only">Ask DBD<br /><span style={{ fontSize: 11, fontWeight: 500, color: "#64748B" }}>FAQ assistant</span></span>
      <span className="mobile-only" style={{ width: 28, height: 28, borderRadius: "50%", background: "#0090FF", display: "grid", placeItems: "center", color: "#fff" }}>→</span>
    </button>

    {chatOpen && <section aria-label="DBD FAQ assistant" className="chat-panel" style={{ position: "fixed", left: 16, bottom: 78, zIndex: 60, width: "min(380px,calc(100vw - 32px))", maxHeight: "min(560px,calc(100dvh - 110px))", background: "#fff", color: "#101827", borderRadius: 16, boxShadow: "0 20px 50px rgba(0,0,0,.3)", overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <div style={{ background: "#050B2E", color: "#fff", padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}><strong>Ask DBD · FAQ assistant</strong><button aria-label="Close chat" onClick={() => setChatOpen(false)} style={{ background: "transparent", border: 0, color: "#fff", cursor: "pointer", width: 44, height: 44 }}><X /></button></div>
      <div role="log" aria-live="polite" style={{ padding: 14, overflowY: "auto", minHeight: 0, flex: 1, display: "grid", gap: 10, alignContent: "start" }}>{chatMsgs.map((m, i) => <div key={i} style={{ background: m.from === "bot" ? "#F1F5F9" : "#DBEAFE", padding: "10px 12px", borderRadius: 12, fontSize: 14, justifySelf: m.from === "bot" ? "start" : "end", maxWidth: "92%", overflowWrap: "anywhere" }}>{m.text}</div>)}<div ref={chatEndRef} /></div>
      <div style={{ padding: "10px 14px", display: "flex", gap: 7, flexWrap: "wrap" }}>{["What services?", "How much?", "How to order?"].map(c => <button key={c} onClick={() => sendChat(c)} style={{ background: "#F8FAFC", border: "1px solid #CBD5E1", borderRadius: 99, padding: "8px 11px", fontSize: 12, fontWeight: 700, cursor: "pointer", minHeight: 36 }}>{c}</button>)}</div>
      <form onSubmit={(e) => { e.preventDefault(); sendChat(chatInput); }} style={{ display: "flex", gap: 8, padding: "10px 14px", borderTop: "1px solid #E2E8F0" }}><label className="skip" htmlFor="chat-input">Message FAQ assistant</label><input id="chat-input" value={chatInput} maxLength={400} onChange={(e) => setChatInput(e.target.value)} placeholder="Ask about services, pricing, or ordering" style={{ flex: 1, border: "1px solid #CBD5E1", borderRadius: 8, padding: 10, minWidth: 0 }} /><button className="btn btn-blue" style={{ minHeight: 44 }}>Send</button></form>
      <div style={{ padding: "0 14px 14px", display: "flex", gap: 8 }}><ContactLink className="btn btn-blue" style={{ flex: 1 }} onUnavailable={() => openOrder(PLANS[0])}>Chat on WhatsApp</ContactLink><button className="btn btn-outline-dark" style={{ flex: 1, borderRadius: 10 }} onClick={() => { setChatOpen(false); openOrder(PLANS[0]); }}>Place an Order</button></div>
    </section>}

    {toast && <div role="status" style={{ position: "fixed", left: "50%", bottom: 24, transform: "translateX(-50%)", zIndex: 90, background: "#101827", color: "#fff", border: "1px solid #0090FF", borderRadius: 99, padding: "12px 18px", fontWeight: 800, fontSize: 14, boxShadow: "0 12px 30px rgba(0,0,0,.35)", maxWidth: "calc(100vw - 32px)", textAlign: "center" }}>{toast}</div>}

    {orderPlan && <OrderDialog plan={orderPlan} onClose={() => setOrderPlan(null)} />}
  </div>;
}
