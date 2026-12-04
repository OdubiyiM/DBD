import { Monitor, MapPin, BarChart3, Store, Rocket } from 'lucide-react';
import {
  BENEFITS_DATA,
  CHECKS,
  DEFAULT_EMAIL,
  DEFAULT_WHATSAPP,
  DEFAULT_WHATSAPP_DISPLAY,
  FAQ_ITEMS,
  PLANS_DATA,
  PROCESS_STEPS,
  PROJECTS_DATA,
  SERVICES_DATA,
  SITE_COPY,
} from './dbdFacts';

function normalizePhone(raw: string | undefined): string {
  const cleaned = (raw || '').trim().replace(/[\s()-]/g, '').replace(/^\+/, '');
  if (/^0\d{10}$/.test(cleaned)) return `234${cleaned.slice(1)}`;
  if (/^[1-9]\d{7,14}$/.test(cleaned) && cleaned !== '2348000000000') return cleaned;
  return DEFAULT_WHATSAPP;
}

function normalizeEmail(raw: string | undefined): string {
  const cleaned = (raw || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned) ? cleaned : DEFAULT_EMAIL;
}

const phone = normalizePhone(import.meta.env.VITE_DBD_WHATSAPP);
const email = normalizeEmail(import.meta.env.VITE_DBD_EMAIL);

export const site = {
  ...SITE_COPY,
  whatsapp: phone,
  whatsappDisplay: phone === DEFAULT_WHATSAPP ? DEFAULT_WHATSAPP_DISPLAY : `+${phone}`,
  email,
};

export const waLink = (message: string) =>
  site.whatsapp ? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}` : '';

export { CHECKS, BENEFITS_DATA as BENEFITS, PROCESS_STEPS, FAQ_ITEMS };

const SERVICE_ICONS = {
  website: <Monitor size={22} />,
  maps: <MapPin size={22} />,
  growth: <BarChart3 size={22} />,
} as const;

export const SERVICES = SERVICES_DATA.map((s) => ({
  ...s,
  icon: SERVICE_ICONS[s.id],
}));

const PLAN_ICONS = {
  Basic: <Monitor size={28} />,
  Business: <Store size={28} />,
  Pro: <Rocket size={28} />,
  Revamp: <BarChart3 size={28} />,
} as const;

export const PLANS = PLANS_DATA.map((p) => ({
  ...p,
  icon: PLAN_ICONS[p.id],
}));

export type Plan = (typeof PLANS)[number];

export const projects = PROJECTS_DATA;
export type Project = (typeof projects)[number];
