import React, { useEffect, useRef, useState } from "react";
import { Menu, X, MessageCircle, ShoppingCart, MapPin, Check, ChevronRight, Target, BarChart3, Zap, Users, Briefcase, Headphones, Mail, CreditCard } from "lucide-react";
import portraitImg from "./assets/founder.webp";

import { PLANS, SERVICES, CHECKS, BENEFITS, site, type Project } from "./siteConfig";
import { buildDbdFaqReply } from "./dbdFacts";
import { ProjectGrid } from "./components/ProjectGrid";
import { OrderDialog } from "./components/OrderDialog";
import { PaystackCheckoutDialog } from "./components/PaystackCheckoutDialog";
import { FAQ, ContactLink } from "./components/Shared";
import { AskDaraWidget, type ChatMessage } from "./components/AskDaraWidget";

function Swoosh() {
  return (
    <svg aria-hidden="true" viewBox="0 0 320 16" preserveAspectRatio="none">
      <path d="M4 11 C 60 4, 140 13, 210 7 S 290 5, 316 9" fill="none" stroke="#0090FF" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

function Logo({ variant, width }: { variant: "dark" | "light"; width?: number }) {
  const dark = variant === "dark";
  const dColor = dark ? "#FFFFFF" : "#101827";
  const bracketColor = dark ? "#38BDF8" : "#0090FF";
  const wordColor = dark ? "#FFFFFF" : "#101827";
  const tagColor = dark ? "#38BDF8" : "#0369A1";
  return (
    <div className="logo-svg" role="img" aria-label="Dara Digital Build — Build. Transform. Grow." style={width ? { width } : undefined}>
      <svg viewBox="0 0 280 118" role="img" aria-label="Dara Digital Build — Build. Transform. Grow." xmlns="http://www.w3.org/2000/svg" style={{ display: "block", width: "100%", height: "auto", background: "transparent", overflow: "visible" }}>
        <text x="140" y="62" textAnchor="middle" fontFamily="ui-sans-system, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif">
          <tspan fill={bracketColor} fontSize="48" fontWeight="800">&lt;</tspan>
          <tspan fill={dColor} fontSize="72" fontWeight="900">D</tspan>
          <tspan fill={bracketColor} fontSize="48" fontWeight="800">&gt;</tspan>
        </text>
        <text x="140" y="92" textAnchor="middle" fill={wordColor} fontSize="28" fontWeight="800" letterSpacing="0" fontFamily="ui-sans-system, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif">
          Dara Digital Build
        </text>
        <text x="140" y="112" textAnchor="middle" fill={tagColor} fontSize="14" fontWeight="600" fontFamily="ui-sans-system, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif">
          Build. Transform. Grow.
        </text>
      </svg>
    </div>
  );
}
function LightLogo() { return <Logo variant="light" />; }
function DarkLogo({ width }: { width?: number }) { return <Logo variant="dark" width={width} />; }

function Laptop3D() {
  return (
    <div className="svc-laptop" aria-hidden="true">
      <div className="laptop-screen"><div className="laptop-screen-inner">Festive Revamp<br /><span>For Growing Businesses</span></div></div>
      <div className="laptop-base" />
    </div>
  );
}
function Pin3D() {
  return (
    <div className="svc-pin-wrap" aria-hidden="true">
      <div className="pin-ring" /><div className="pin-ring r2" />
      <div className="svc-pin"><div className="svc-pin-hole" /></div>
      <div className="pin-shadow" />
    </div>
  );
}
function Chart3D() {
  return (
    <div className="svc-chart" aria-hidden="true">
      {[40, 70, 55, 90, 115].map((h, i) => (
        <div key={i} className="svc-bar" style={{ "--h": `${h}px`, "--i": i } as React.CSSProperties}><div className="svc-bar-inner" /></div>
      ))}
      <div className="svc-arrow">↗</div>
    </div>
  );
}

const BENEFIT_ICONS = {
  found: <Target size={22} color="#0369A1" aria-hidden="true" />,
  customers: <BarChart3 size={22} color="#0369A1" aria-hidden="true" />,
  professional: <Zap size={22} color="#0369A1" aria-hidden="true" />,
  support: <Headphones size={22} color="#0369A1" aria-hidden="true" />,
} as const;

export default function App() {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("Home");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [orderState, setOrderState] = useState<{ plan: (typeof PLANS)[number]; initialBrief?: string } | null>(null);
  const [checkoutState, setCheckoutState] = useState<{
    open: boolean;
    callbackRef?: string;
    callbackRequestCode?: string;
  }>({ open: false });
  const [toast, setToast] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMode, setChatMode] = useState<"ai" | "fallback">("ai");
  const [chatNotice, setChatNotice] = useState("");
  const [chatMsgs, setChatMsgs] = useState<ChatMessage[]>([
    {
      from: "bot",
      text: "Hi! I’m Ask Dara, Dara Digital Build’s automated AI assistant (not Dara personally). Ask about website pricing, services, festive revamps, or how to order — please avoid sharing sensitive or financial details.",
    },
  ]);
  const [heroTilt, setHeroTilt] = useState({ rx: 2, ry: -6, gx: 50, gy: 35, scale: 1 });
  const [aboutTilt, setAboutTilt] = useState({ rx: 0, ry: 6, scale: 1 });
  const [aboutOpen, setAboutOpen] = useState(false);
  const [portraitFlip, setPortraitFlip] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);
  const chatLauncherRef = useRef<HTMLButtonElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const firstMobileLinkRef = useRef<HTMLAnchorElement>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = (params.get("reference") || params.get("trxref") || "").trim();
    const requestCode = (params.get("request_code") || params.get("prq") || "").trim();
    if (params.get("checkout") === "paystack" || requestCode.startsWith("PRQ_")) {
      setCheckoutState({
        open: true,
        callbackRef: ref || undefined,
        callbackRequestCode: requestCode || undefined,
      });
      window.history.replaceState(null, "", "#checkout");
    }
  }, []);

  useEffect(() => {
    const els = document.querySelectorAll("[data-reveal]");
    const ob = new IntersectionObserver(
      (es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("revealed"); ob.unobserve(e.target); } }),
      { threshold: 0.05 },
    );
    els.forEach((el) => ob.observe(el));
    return () => ob.disconnect();
  }, []);

  useEffect(() => {
    const els = document.querySelectorAll(".svc-cell");
    const ob = new IntersectionObserver(
      (es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in-view"); ob.unobserve(e.target); } }),
      { threshold: 0.15 },
    );
    els.forEach((el) => ob.observe(el));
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

  useEffect(() => {
    if (chatOpen && chatEndRef.current?.parentElement) {
      chatEndRef.current.parentElement.scrollTop = chatEndRef.current.parentElement.scrollHeight;
    }
  }, [chatMsgs, chatOpen, chatLoading]);

  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    let activeFlag = true;
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { aiConfigured?: boolean } | null) => {
        if (!activeFlag) return;
        if (data && data.aiConfigured === false) {
          setAiAvailable(false);
          setChatMode("fallback");
          setChatNotice("AI temporarily unavailable — showing FAQ help");
        } else if (data && data.aiConfigured === true) {
          setAiAvailable(true);
        }
      })
      .catch(() => {
        // Static preview without /api/health will still fall back cleanly on send
      });
    return () => {
      activeFlag = false;
    };
  }, []);

  useEffect(() => {
    if (chatOpen) {
      window.setTimeout(() => chatInputRef.current?.focus(), 0);
    }
  }, [chatOpen]);

  useEffect(() => {
    if (mobileMenu) {
      window.setTimeout(() => firstMobileLinkRef.current?.focus(), 0);
    }
  }, [mobileMenu]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (chatOpen) {
          setChatOpen(false);
          chatLauncherRef.current?.focus();
        }
        if (mobileMenu) {
          setMobileMenu(false);
          menuBtnRef.current?.focus();
        }
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [chatOpen, mobileMenu]);

  useEffect(() => {
    if (!toast) return;
    toastTimer.current = window.setTimeout(() => setToast(""), 3200);
    return () => { if (toastTimer.current) window.clearTimeout(toastTimer.current); };
  }, [toast]);

  function closeMobileMenu(returnFocus = false) {
    setMobileMenu(false);
    if (returnFocus) window.setTimeout(() => menuBtnRef.current?.focus(), 0);
  }

  function closeChat(returnFocus = false) {
    setChatOpen(false);
    if (returnFocus) window.setTimeout(() => chatLauncherRef.current?.focus(), 0);
  }

  function go(target: string) {
    setMobileMenu(false);
    const map: Record<string, string> = {
      Home: "home",
      Services: "services",
      Pricing: "pricing",
      Projects: "projects",
      About: "about",
      Contact: "contact",
      FAQ: "faq",
      "Terms & Privacy": "privacy",
    };
    const base = map[target] || "home";
    const el = document.getElementById(base);
    if (el) {
      window.history.replaceState(null, "", "#" + base);
      el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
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
  function tiltLimits() {
    if (window.innerWidth >= 1024) return { x: 8, y: 12 };
    if (window.innerWidth >= 768) return { x: 6, y: 6 };
    return { x: 0, y: 0 };
  }
  function onHeroMove(e: React.MouseEvent<HTMLElement>) {
    if (window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 767px)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    const l = tiltLimits();
    setHeroTilt({ rx: (0.5 - y) * l.x * 2, ry: (x - 0.5) * l.y * 2, gx: x * 100, gy: y * 100, scale: 1.03 });
  }
  function onAboutMove(e: React.MouseEvent<HTMLElement>) {
    if (window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 767px)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    const l = tiltLimits();
    setAboutTilt({ rx: (y - 0.5) * l.x * 2, ry: -(x - 0.5) * l.y * 2, scale: 1.01 });
  }
  function resetHero() { setHeroTilt({ rx: 2, ry: -6, gx: 50, gy: 35, scale: 1 }); }
  function resetAbout() { setAboutTilt({ rx: 0, ry: 6, scale: 1 }); }
  function flipPortrait() { setPortraitFlip(true); setToast("Hi, I'm Dara 👋"); window.setTimeout(() => setPortraitFlip(false), 650); }
  function planForService(id: string) { return id === "website" ? PLANS[0] : id === "maps" ? PLANS[1] : PLANS[3]; }
  function openOrder(plan: (typeof PLANS)[number], initialBrief?: string) {
    setChatOpen(false);
    setOrderState({ plan, initialBrief });
  }
  function openOrderForProject(project?: Project) {
    if (!project) {
      openOrder(PLANS[0]);
      return;
    }
    const targetPlan = PLANS.find((p) => p.id === project.suggestedPlan) || PLANS[1];
    openOrder(targetPlan, `Interested in a website similar to the "${project.title}" concept (${project.category}).`);
  }

  async function sendChat(text: string) {
    const q = text.trim().slice(0, 400);
    if (!q || chatLoading) return;

    const historySnapshot = chatMsgs.slice(-8);
    setChatMsgs((m) => [...m.slice(-38), { from: "user" as const, text: q }]);
    setChatInput("");

    if (aiAvailable === false) {
      setChatMode("fallback");
      setChatNotice("AI temporarily unavailable — showing FAQ help");
      const faqReply = buildDbdFaqReply(q, { whatsapp: site.whatsapp, email: site.email });
      setChatMsgs((m) => [...m.slice(-38), { from: "bot" as const, text: faqReply }]);
      window.setTimeout(() => chatInputRef.current?.focus(), 0);
      return;
    }

    setChatLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: q, history: historySnapshot }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        mode?: string;
        message?: string;
      };

      if (res.ok && typeof data.reply === "string" && data.reply.trim()) {
        setAiAvailable(true);
        setChatMode("ai");
        setChatNotice("");
        setChatMsgs((m) => [...m.slice(-38), { from: "bot" as const, text: data.reply!.trim() }]);
        return;
      }

      setChatMode("fallback");
      setChatNotice("AI temporarily unavailable — showing FAQ help");
      const faqReply = buildDbdFaqReply(q, { whatsapp: site.whatsapp, email: site.email });
      setChatMsgs((m) => [...m.slice(-38), { from: "bot" as const, text: faqReply }]);
    } catch {
      setChatMode("fallback");
      setChatNotice("AI temporarily unavailable — showing FAQ help");
      const faqReply = buildDbdFaqReply(q, { whatsapp: site.whatsapp, email: site.email });
      setChatMsgs((m) => [...m.slice(-38), { from: "bot" as const, text: faqReply }]);
    } finally {
      setChatLoading(false);
      window.setTimeout(() => chatInputRef.current?.focus(), 0);
    }
  }

  async function retryAi() {
    if (chatLoading) return;
    setChatLoading(true);

    try {
      const healthRes = await fetch("/api/health").catch(() => null);
      const healthData = healthRes && healthRes.ok
        ? ((await healthRes.json().catch(() => null)) as { aiConfigured?: boolean } | null)
        : null;

      if (healthData && healthData.aiConfigured === false) {
        setAiAvailable(false);
        setChatMode("fallback");
        setChatNotice("AI temporarily unavailable — showing FAQ help");
        return;
      }

      const lastUserIdx = [...chatMsgs].reverse().findIndex((m) => m.from === "user");
      if (lastUserIdx === -1) {
        if (healthData?.aiConfigured === true) {
          setAiAvailable(true);
          setChatMode("ai");
          setChatNotice("");
        } else {
          setChatMode("fallback");
          setChatNotice("AI temporarily unavailable — showing FAQ help");
        }
        return;
      }

      const targetIndex = chatMsgs.length - 1 - lastUserIdx;
      const lastQuery = chatMsgs[targetIndex].text;
      const historyBefore = chatMsgs.slice(Math.max(0, targetIndex - 8), targetIndex);

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: lastQuery, history: historyBefore }),
      });

      const data = (await res.json().catch(() => ({}))) as { reply?: string };
      if (res.ok && typeof data.reply === "string" && data.reply.trim()) {
        const freshReply = data.reply.trim();
        setAiAvailable(true);
        setChatMode("ai");
        setChatNotice("");
        setChatMsgs((prev) => {
          const next = [...prev];
          if (next.length > 0 && next[next.length - 1].from === "bot") {
            next[next.length - 1] = { from: "bot", text: freshReply };
            return next;
          }
          return [...next.slice(-38), { from: "bot", text: freshReply }];
        });
        return;
      }

      setChatMode("fallback");
      setChatNotice("AI temporarily unavailable — showing FAQ help");
    } catch {
      setChatMode("fallback");
      setChatNotice("AI temporarily unavailable — showing FAQ help");
    } finally {
      setChatLoading(false);
      window.setTimeout(() => chatInputRef.current?.focus(), 0);
    }
  }

  const navItems = ["Home", "Services", "Projects", "Pricing", "About", "Contact"];

  return (
    <div data-safe-area-inset-root style={{ boxSizing: "border-box", paddingTop: "var(--safe-area-inset-top, 0px)", minHeight: "100vh", background: "#050B2E", color: "#fff", overflowX: "clip" }}>
      <a className="skip" href="#main">Skip to main content</a>
      <header data-safe-area-sticky-top style={{ position: "sticky", top: "var(--safe-area-inset-top, 0px)", zIndex: 40, background: scrolled ? "rgba(2,6,23,.96)" : "rgba(5,11,46,.82)", boxShadow: scrolled ? "0 12px 30px rgba(0,0,0,.35)" : "none", borderBottom: "1px solid rgba(0,144,255,.18)", transition: "background .25s, box-shadow .25s" }}>
        <div className="wrap" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, minHeight: 72 }}>
          <a href="#home" onClick={(e) => { e.preventDefault(); go("Home"); }} className="desktop-only logo-link" aria-label="Dara Digital Build — Home" style={{ display: "flex", alignItems: "center", textDecoration: "none", background: "transparent" }}>
            <DarkLogo width={138} />
          </a>
          <a href="#home" onClick={(e) => { e.preventDefault(); go("Home"); }} className="mobile-only logo-link" aria-label="Dara Digital Build — Home" style={{ display: "flex", alignItems: "center", textDecoration: "none", background: "transparent" }}>
            <DarkLogo width={116} />
          </a>
          <nav aria-label="Main navigation" className="desktop-only" style={{ display: "flex", gap: 26, fontWeight: 700, fontSize: 14 }}>
            {navItems.map((n) => (
              <a
                key={n}
                href={"#" + n.toLowerCase()}
                onClick={(e) => { e.preventDefault(); go(n); }}
                aria-current={active === n ? "location" : undefined}
                style={{ color: active === n ? "#fff" : "#CBD5E1", textDecoration: "none", paddingBottom: 4, borderBottom: active === n ? "3px solid #0090FF" : "3px solid transparent" }}
              >
                {n}
              </a>
            ))}
          </nav>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <ContactLink className="btn btn-blue desktop-only" style={{ borderRadius: 99, minHeight: 42, padding: "10px 16px" }} onUnavailable={() => openOrder(PLANS[0])}>
              <MessageCircle size={17} /> Chat on WhatsApp
            </ContactLink>
            <button
              ref={menuBtnRef}
              type="button"
              className="mobile-only"
              aria-label={mobileMenu ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenu}
              aria-controls="mobile-nav"
              onClick={() => (mobileMenu ? closeMobileMenu(true) : setMobileMenu(true))}
              style={{ background: "transparent", color: "#fff", border: "none", width: 44, height: 44, display: "grid", placeItems: "center", cursor: "pointer" }}
            >
              {mobileMenu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {mobileMenu && (
          <nav id="mobile-nav" className="mobile-only mobile-nav" aria-label="Mobile navigation" style={{ padding: "0 20px 18px", display: "grid", gap: 2 }}>
            {navItems.map((n, idx) => (
              <a
                key={n}
                ref={idx === 0 ? firstMobileLinkRef : undefined}
                href={"#" + n.toLowerCase()}
                aria-current={active === n ? "location" : undefined}
                onClick={(e) => { e.preventDefault(); go(n); }}
                style={{
                  color: "#fff",
                  textDecoration: "none",
                  padding: "12px 6px",
                  borderBottom: "1px solid #1E293B",
                  fontWeight: 700,
                  minHeight: 44,
                  display: "flex",
                  alignItems: "center",
                }}
              >
                {n}
              </a>
            ))}
            <ContactLink className="btn btn-blue" style={{ marginTop: 12, borderRadius: 99 }} onUnavailable={() => openOrder(PLANS[0])}>
              <MessageCircle size={17} /> Chat on WhatsApp
            </ContactLink>
          </nav>
        )}
      </header>

      <main id="main" tabIndex={-1}>
        {/* HERO */}
        <section id="home" aria-label="Home" className="main-hero" style={{ position: "relative", overflow: "hidden", padding: "38px 0 76px" }}>
          <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "radial-gradient(560px 380px at 6% 0%, rgba(0,144,255,.28), transparent 65%), radial-gradient(620px 420px at 96% 90%, rgba(0,119,230,.32), transparent 65%)" }} />
          <div aria-hidden="true" className="orb" style={{ width: 120, height: 120, left: "4%", top: "18%" }} />
          <div aria-hidden="true" className="orb" style={{ width: 90, height: 90, right: "8%", top: "8%", animationDelay: "1.2s" }} />
          <div className="wrap" style={{ position: "relative" }}>
            <div className="hero-triple">
              <div className="hero-copy hero-enter-left">
                <p style={{ display: "inline-flex", alignItems: "center", gap: 8, border: "1px solid #0090FF", color: "#fff", padding: "8px 14px", borderRadius: 99, fontSize: 13, fontWeight: 800 }}>
                  <MapPin size={15} color="#38BDF8" aria-hidden="true" /> Local Business Growth Solution
                </p>
                <h1 style={{ fontSize: "clamp(32px,3.3vw,46px)", lineHeight: 1.05, margin: "18px 0", color: "#fff" }}>
                  {site.heroLead}
                  <br />
                  <span className="swoosh" style={{ color: "#38BDF8" }}>
                    {site.heroAccent}
                    <Swoosh />
                  </span>
                </h1>
                <p style={{ fontSize: 16, color: "#CBD5E1", margin: 0 }}>{site.heroCopy}</p>
                <p className="hero-price">New websites from ₦100,000 · Smaller festive revamps available</p>
                <div style={{ display: "grid", gap: 8, marginTop: 20 }}>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                    {CHECKS.slice(0, 2).map((t) => (
                      <span key={t} style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 14, fontWeight: 700 }}>
                        <span style={{ width: 22, height: 22, borderRadius: "50%", background: "#0369A1", display: "grid", placeItems: "center" }}>
                          <Check size={14} strokeWidth={3} aria-hidden="true" />
                        </span>
                        {t}
                      </span>
                    ))}
                  </div>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                    {CHECKS.slice(2).map((t) => (
                      <span key={t} style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 14, fontWeight: 700 }}>
                        <span style={{ width: 22, height: 22, borderRadius: "50%", background: "#0369A1", display: "grid", placeItems: "center" }}>
                          <Check size={14} strokeWidth={3} aria-hidden="true" />
                        </span>
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 24 }}>
                  <button type="button" className="btn btn-blue" onClick={() => openOrder(PLANS[0])} style={{ borderRadius: 99 }}>
                    <ShoppingCart size={18} /> Place an Order
                  </button>
                  <ContactLink className="btn btn-outline-w" style={{ borderRadius: 99 }} onUnavailable={() => openOrder(PLANS[0])}>
                    <MessageCircle size={18} /> Chat on WhatsApp
                  </ContactLink>
                </div>
              </div>

              <div aria-hidden="true" className="hero-orb hero-orb-a" style={{ transform: `translate(${heroTilt.gx * 0.2 - 10}px, ${heroTilt.gy * 0.2 - 10}px)` }} />
              <div aria-hidden="true" className="hero-orb hero-orb-b" style={{ transform: `translate(${20 - heroTilt.gx * 0.2}px, ${20 - heroTilt.gy * 0.2}px)` }} />

              {/* Portrait */}
              <div className="hero-portrait-wrap hero-enter-middle" style={{ perspective: 1400 }}>
                <div className="hero-portrait-float">
                  <div
                    className="hero-portrait-card hero-portrait-enter"
                    role="button"
                    tabIndex={0}
                    aria-label="Portrait of Dara. Activate to say hello."
                    onMouseMove={onHeroMove}
                    onMouseLeave={resetHero}
                    onTouchStart={() => {
                      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                        setHeroTilt({ rx: -4, ry: 6, gx: 50, gy: 35, scale: 1.03 });
                        window.setTimeout(resetHero, 350);
                      }
                    }}
                    onClick={flipPortrait}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        flipPortrait();
                      }
                    }}
                    style={{ transform: `rotate(-2deg) rotateX(${heroTilt.rx}deg) rotateY(${heroTilt.ry + (portraitFlip ? 8 : 0)}deg) scale(${heroTilt.scale})` }}
                  >
                    <div className="portrait-frame">
                      <img src={portraitImg} alt="Dara, founder of Dara Digital Build" />
                      <div className="hero-glare" aria-hidden="true" style={{ background: `radial-gradient(320px circle at ${heroTilt.gx}% ${heroTilt.gy}%, rgba(255,255,255,.28), transparent 60%)` }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* About card */}
              <aside
                id="about"
                aria-label="About Me"
                className="about-3d hero-enter-right"
                onMouseMove={onAboutMove}
                onMouseLeave={resetAbout}
                onClick={(e) => {
                  if ((e.target as Element).closest("button,a")) return;
                  setAboutOpen((v) => !v);
                }}
                style={{ transform: `rotateX(${aboutTilt.rx}deg) rotateY(${aboutTilt.ry}deg) scale(${aboutOpen ? 1.02 : aboutTilt.scale}) translateZ(${aboutOpen ? 30 : 0}px)` }}
              >
                <span className="about-layer about-pill" style={{ transform: "translateZ(40px)" }}>About Me</span>
                <h2 className="about-layer" style={{ transform: "translateZ(35px)", fontSize: 22, margin: "14px 0 8px", lineHeight: 1.2 }}>Hi, I&apos;m Dara 👋</h2>
                <p className="about-layer" style={{ transform: "translateZ(25px)", color: "#CBD5E1", fontSize: 15, margin: 0, lineHeight: 1.6 }}>{site.founder}</p>
                <div className="about-layer" style={{ transform: "translateZ(20px)", height: 1, background: "rgba(255,255,255,.18)", margin: "18px 0" }} />
                <div className="about-layer" style={{ transform: "translateZ(45px)", display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 12 }}>
                  <div className="about-stat" style={{ display: "flex", gap: 9, alignItems: "flex-start" }}>
                    <Briefcase size={24} color="#38BDF8" aria-hidden="true" />
                    <div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.25 }}>
                      <span>Project</span><br />
                      <span style={{ fontWeight: 500, color: "#CBD5E1", fontSize: 14 }}>Concepts</span>
                    </div>
                  </div>
                  <div className="about-stat" style={{ display: "flex", gap: 9, alignItems: "flex-start" }}>
                    <Users size={24} color="#38BDF8" aria-hidden="true" />
                    <div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.25 }}>
                      Local<br />
                      <span style={{ fontWeight: 500, color: "#CBD5E1", fontSize: 14 }}>Business<br />Focus</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="about-toggle"
                  aria-expanded={aboutOpen}
                  onClick={() => setAboutOpen((v) => !v)}
                >
                  {aboutOpen ? "Hide quick actions" : "Contact & order options"} <ChevronRight size={15} />
                </button>
                {aboutOpen && (
                  <div className="about-layer" style={{ transform: "translateZ(45px)", display: "grid", gap: 10, marginTop: 12 }}>
                    <button type="button" className="btn btn-blue" onClick={() => openOrder(PLANS[0])} style={{ borderRadius: 99, width: "100%" }}>
                      <ShoppingCart size={18} /> Place an Order
                    </button>
                    <ContactLink className="btn btn-outline-w" onUnavailable={() => openOrder(PLANS[0])} style={{ borderRadius: 99, width: "100%" }}>
                      <MessageCircle size={18} /> Chat on WhatsApp
                    </ContactLink>
                  </div>
                )}
              </aside>
            </div>
          </div>

          {/* Refined 4-benefit strip */}
          <div className="wrap" style={{ position: "relative", marginTop: 34 }}>
            <div data-reveal className="value-strip">
              {BENEFITS.map((item, idx) => (
                <div
                  key={item.id}
                  className="value-item"
                  style={{ "--delay": `${idx * 70}ms` } as React.CSSProperties}
                >
                  <span className="value-icon">{BENEFIT_ICONS[item.id]}</span>
                  <div className="value-body">
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3D SERVICES */}
        <section id="services" aria-label="Services" className="services-3d" onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--ox", String(((e.clientX - r.left) / r.width - 0.5) * 2)); e.currentTarget.style.setProperty("--oy", String(((e.clientY - r.top) / r.height - 0.5) * 2)); }}>
          <div aria-hidden="true" className="svc-orb o1" />
          <div aria-hidden="true" className="svc-orb o2" />
          <div className="wrap">
            <div className="svc-head">
              <LightLogo />
              <span className="eyebrow svc-pill" style={{ marginTop: 16 }}>OUR SERVICES</span>
              <h2 style={{ fontSize: "clamp(28px,4vw,42px)", margin: "12px 0 6px" }}>What We Do for Your Business</h2>
              <p style={{ color: "#475569", margin: 0 }}>Simple, practical and result-driven digital solutions.</p>
            </div>
            <div className="services-grid">
              {SERVICES.map((s) => (
                <div key={s.id} className="svc-cell">
                  <div className="svc-float">
                    <article
                      className={`svc-card ${s.dark ? "dark" : "light"}${expanded === s.id ? " is-expanded" : ""}`}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest("button,a")) return;
                        setExpanded(expanded === s.id ? null : s.id);
                      }}
                      onMouseMove={(e) => tiltCard(e)}
                      onMouseLeave={(e) => resetTilt(e)}
                      onTouchMove={(e) => {
                        if (window.innerWidth < 768) return;
                        const t = e.touches[0];
                        const el = e.currentTarget;
                        if (t) {
                          tiltCard(e, { x: t.clientX, y: t.clientY });
                          window.setTimeout(() => {
                            el.style.setProperty("--rx", "0deg");
                            el.style.setProperty("--ry", "0deg");
                            el.style.setProperty("--scale", "1");
                          }, 150);
                        }
                      }}
                      onTouchEnd={(e) => resetTilt(e)}
                    >
                      <div className="svc-glare" aria-hidden="true" />
                      <div className="svc-visual">{s.id === "website" ? <Laptop3D /> : s.id === "maps" ? <Pin3D /> : <Chart3D />}</div>
                      <h3 className="svc-title"><span>{s.icon}</span>{s.title}</h3>
                      <p className="svc-text">{s.text}</p>
                      <div className="svc-actions">
                        <button
                          type="button"
                          className="svc-learn"
                          onClick={() => setExpanded(expanded === s.id ? null : s.id)}
                          aria-expanded={expanded === s.id}
                        >
                          Learn More <ChevronRight size={16} />
                        </button>
                        <div className="svc-order-row">
                          <button type="button" className="btn btn-blue svc-order" onClick={() => openOrder(planForService(s.id))}>
                            <ShoppingCart size={16} /> Place an Order →
                          </button>
                        </div>
                      </div>
                    </article>
                    <div className="svc-floor" aria-hidden="true" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <ProjectGrid onRequest={openOrderForProject} />

        {/* PRICING */}
        <section id="pricing" aria-label="Pricing" className="pricing-section" style={{ padding: "56px 0 40px" }}>
          <div className="wrap" style={{ textAlign: "center" }}>
            <span className="eyebrow" style={{ border: "1px solid #0090FF", padding: "7px 14px", borderRadius: 99 }}>Pricing Plans</span>
            <h2 style={{ fontSize: "clamp(28px,4vw,42px)", margin: "12px 0 6px" }}>Choose a Plan That Fits Your Business</h2>
            <p style={{ color: "#CBD5E1", margin: 0 }}>Starting prices for businesses of all sizes. Final scope and extras are agreed in your quote.</p>
          </div>
          <div className="wrap pricing-grid" style={{ display: "grid", gap: 20, marginTop: 40 }}>
            {PLANS.map((p) => (
              <article key={p.id} data-reveal className="pricing-card" style={{ position: "relative", background: "#0A1128", border: p.featured ? "2px solid #0090FF" : "1px solid rgba(0,144,255,.35)", borderRadius: 20, padding: 26, textAlign: "left", boxShadow: p.featured ? "0 0 36px rgba(0,144,255,.3)" : "none" }}>
                <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <span style={{ color: "#38BDF8" }}>{p.icon}</span>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 20 }}>{p.id}</h3>
                    <p style={{ margin: "2px 0 0", fontSize: 13, color: "#94A3B8" }}>{p.sub}</p>
                  </div>
                </div>
                <p style={{ fontSize: 32, fontWeight: 900, margin: "16px 0 10px", paddingBottom: 12, borderBottom: "1px solid rgba(255,255,255,.14)" }}>
                  {p.price === "Custom" ? "Custom quote" : `₦${p.price}+`}
                </p>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 9 }}>
                  {p.features.map((f) => (
                    <li key={f} style={{ display: "flex", gap: 8, fontSize: 14, color: "#E2E8F0" }}>
                      <span style={{ width: 20, height: 20, borderRadius: "50%", background: "#0369A1", display: "grid", placeItems: "center", flexShrink: 0 }}>
                        <Check size={12} strokeWidth={3} aria-hidden="true" />
                      </span>
                      {f}
                    </li>
                  ))}
                </ul>
                <button type="button" className={p.featured ? "btn btn-blue" : "btn btn-outline-w"} onClick={() => openOrder(p)} style={{ width: "100%", marginTop: 22, borderRadius: 99 }}>
                  Order {p.id}
                </button>
              </article>
            ))}
          </div>

          <div id="checkout" className="wrap" style={{ marginTop: 28 }}>
            <div data-reveal className="checkout-entry-card">
              <div className="checkout-entry-copy">
                <span className="checkout-test-pill">INVOICE-FIRST · PAYSTACK TEST MODE ONLY</span>
                <h3>Pay an Approved Invoice</h3>
                <p>
                  Plans above are starting estimates — start with <strong>Place an Order</strong> for a quote. Once
                  DBD approves your scope, customer details, line items, due date, and payment stage (separate
                  deposit and balance invoices when applicable), you receive a Paystack hosted invoice/payment
                  link. Inspect demo invoices (<code>DBD-INV-TEST-001</code>, <code>DBD-INV-TEST-002</code>,{" "}
                  <code>DBD-INV-TEST-003</code>) or verify a Paystack test <code>PRQ_...</code> invoice below. Real
                  charges remain disabled until merchant verification, final terms, and durable storage are enabled.
                </p>
              </div>
              <div className="checkout-entry-actions">
                <button
                  type="button"
                  className="btn btn-blue"
                  style={{ borderRadius: 99 }}
                  onClick={() => setCheckoutState({ open: true })}
                >
                  <CreditCard size={18} aria-hidden="true" /> Open Invoice Checkout (Test Mode)
                </button>
                <ContactLink
                  className="btn btn-outline-w"
                  style={{ borderRadius: 99 }}
                  onUnavailable={() => openOrder(PLANS[0])}
                >
                  <MessageCircle size={18} aria-hidden="true" /> WhatsApp Support
                </ContactLink>
              </div>
            </div>
          </div>
        </section>

        <FAQ />

        {/* CTA */}
        <section aria-label="Ready to grow" style={{ padding: "0 0 36px" }}>
          <div className="wrap">
            <div data-reveal style={{ background: "linear-gradient(90deg,#075985,#0369A1,#075985)", borderRadius: 20, padding: "26px 22px", display: "flex", justifyContent: "space-between", gap: 20, flexWrap: "wrap", alignItems: "center" }}>
              <div style={{ display: "flex", gap: 16, alignItems: "center", minWidth: 0 }}>
                <span style={{ fontSize: 40, flexShrink: 0 }} className="desktop-only" aria-hidden="true">🚀</span>
                <span style={{ fontSize: 38, flexShrink: 0 }} className="mobile-only" aria-hidden="true">📈</span>
                <div>
                  <h3 style={{ margin: 0, fontSize: "clamp(22px,3vw,28px)" }}>Ready to Grow Your Business?</h3>
                  <p className="desktop-only" style={{ margin: "4px 0 0", color: "#E0F2FE" }}>Let&apos;s get your business online and found on Google Maps today.</p>
                  <p className="mobile-only" style={{ margin: "4px 0 0", color: "#E0F2FE", fontSize: 14 }}>Let&apos;s build your website and get your business found on Google Maps today.</p>
                </div>
              </div>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <button type="button" className="btn btn-white" onClick={() => openOrder(PLANS[0])} style={{ borderRadius: 99 }}>
                  <ShoppingCart size={18} /> Place an Order
                </button>
                <ContactLink className="btn btn-outline-w" style={{ borderRadius: 99 }} onUnavailable={() => openOrder(PLANS[0])}>
                  <MessageCircle size={18} /> Chat on WhatsApp
                </ContactLink>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer id="contact" className="site-footer">
        <div className="wrap footer-grid">
          <div>
            <DarkLogo />
            <p>Digital solutions that help local businesses look professional, get found on Google Maps, and attract more customers.</p>
          </div>
          <nav aria-label="Footer quick links">
            <strong>Quick Links</strong>
            {navItems.map((n) => (
              <a key={n} href={"#" + n.toLowerCase()} onClick={(e) => { e.preventDefault(); go(n); }}>
                {n}
              </a>
            ))}
          </nav>
          <nav aria-label="Company">
            <strong>Company</strong>
            <a href="#about" onClick={(e) => { e.preventDefault(); go("About"); }}>About Me</a>
            <a href="#faq" onClick={(e) => { e.preventDefault(); go("FAQ"); }}>FAQ</a>
            <a href="#privacy" onClick={(e) => { e.preventDefault(); go("Terms & Privacy"); }}>Privacy &amp; orders</a>
          </nav>
          <div>
            <strong>Contact Me</strong>
            <p><MapPin size={16} color="#38BDF8" aria-hidden="true" /> Nigeria · Remote services</p>
            {site.whatsapp && (
              <p>
                <ContactLink className="footer-contact" onUnavailable={() => openOrder(PLANS[0])}>
                  <MessageCircle size={17} color="#38BDF8" aria-hidden="true" /> WhatsApp: {site.whatsappDisplay}
                </ContactLink>
              </p>
            )}
            {site.email && (
              <p>
                <a className="footer-contact" href={`mailto:${site.email}`}>
                  <Mail size={16} color="#38BDF8" aria-hidden="true" /> {site.email}
                </a>
              </p>
            )}
            <button type="button" className="btn btn-outline-w" onClick={() => openOrder(PLANS[0])} style={{ marginTop: 6 }}>
              <ShoppingCart size={16} /> Place an Order
            </button>
          </div>
        </div>
        <div className="wrap footer-privacy" id="privacy">
          <strong>Privacy, invoices &amp; test-mode payment terms</strong>
          <p>
            Order inquiry drafts are prepared on your device and are not stored on a DBD server or treated as a confirmed booking or invoice until agreed directly. Billing is strictly invoice-first: the owner approves customer details, line items, kobo amounts, due dates, and separate deposit or balance stages before an invoice is issued via Paystack Dashboard (Test Mode). No assumed deposit split or refund policy applies automatically, card details are never collected or stored by DBD, real charges remain disabled, and printable test receipts are generated only after server-side Paystack verification (never from callback links alone). Sending an inquiry via WhatsApp or email uses that provider to share your message with DBD. When Ask Dara uses live AI, your chat message (excluding order form data and payment details) is processed through our server AI endpoint without persisting transcripts.
          </p>
        </div>
        <div className="wrap footer-bottom">© {new Date().getFullYear()} Dara Digital Build. All rights reserved.</div>
      </footer>

      <AskDaraWidget
        chatOpen={chatOpen}
        onToggle={() => (chatOpen ? closeChat(true) : setChatOpen(true))}
        onClose={() => closeChat(true)}
        chatMsgs={chatMsgs}
        chatInput={chatInput}
        onInputChange={setChatInput}
        chatLoading={chatLoading}
        chatMode={chatMode}
        chatNotice={chatNotice}
        aiAvailable={aiAvailable}
        onSend={sendChat}
        onRetryAi={retryAi}
        onOrderClick={() => {
          setChatOpen(false);
          openOrder(PLANS[0]);
        }}
        launcherRef={chatLauncherRef}
        inputRef={chatInputRef}
        endRef={chatEndRef}
      />

      {toast && (
        <div role="status" style={{ position: "fixed", left: "50%", bottom: 24, transform: "translateX(-50%)", zIndex: 90, background: "#101827", color: "#fff", border: "1px solid #0090FF", borderRadius: 99, padding: "12px 18px", fontWeight: 800, fontSize: 14, boxShadow: "0 12px 30px rgba(0,0,0,.35)", maxWidth: "calc(100vw - 32px)", textAlign: "center" }}>
          {toast}
        </div>
      )}

      {orderState && (
        <OrderDialog
          plan={orderState.plan}
          initialBrief={orderState.initialBrief}
          onClose={() => setOrderState(null)}
        />
      )}

      {checkoutState.open && (
        <PaystackCheckoutDialog
          initialCallbackRef={checkoutState.callbackRef}
          initialRequestCode={checkoutState.callbackRequestCode}
          onRequestQuoteFirst={() => openOrder(PLANS[0])}
          onClose={() => setCheckoutState({ open: false })}
        />
      )}
    </div>
  );
}
