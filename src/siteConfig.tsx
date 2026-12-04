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

export interface FeaturedProject {
  id: string;
  title: string;
  category: string;
  location: string;
  statusLabel: string;
  domain: string;
  liveUrl: string;
  sourceUrl: string;
  summary: string;
  siteHeadings: readonly string[];
  screenshotAlt: string;
}

export const FEATURED_PROJECTS: readonly FeaturedProject[] = [
  {
    id: 'hitech-industrial',
    title: 'Hi-Tech Industrial Maintenance LTD',
    category: 'Industrial spare parts & bearings supplier',
    location: 'Abeokuta, Nigeria',
    statusLabel: 'Live Website',
    domain: 'hitechidustrial.vercel.app',
    liveUrl: 'https://hitechidustrial.vercel.app',
    sourceUrl: 'https://github.com/OdubiyiM/Hi-Tech-Industrial',
    summary:
      'A business website showcasing industrial supplies, spare parts and bearings product information, and customer quote inquiries.',
    siteHeadings: [
      'Reliable Industrial Parts. Quality You Can Trust.',
      'Spare Parts & Supplies',
      'Easy Quote Requests',
      'Tell us what you need',
    ],
    screenshotAlt:
      'Screenshot of the live Hi-Tech Industrial Maintenance LTD website showing industrial spare parts and bearings information',
  },
  {
    id: 'gentlemans-cut',
    title: 'The Gentleman’s Cut',
    category: 'Barbershop & grooming website project',
    location: 'Lagos, Nigeria',
    statusLabel: 'Live Project',
    domain: 'gentlemans-cut2.vercel.app',
    liveUrl: 'https://gentlemans-cut2.vercel.app/',
    sourceUrl: 'https://github.com/OdubiyiM/Gentlemans-Cut2',
    summary:
      'A Lagos barbershop and grooming website project showcasing haircut & beard services, barber profiles, work gallery, and appointment booking (showcase build, not confirmed paid client work).',
    siteHeadings: [
      'Look Sharp. Feel Confident.',
      'Premium Services',
      'Our Barbers',
      'Book Your Cut',
    ],
    screenshotAlt:
      'Screenshot of The Gentleman’s Cut Lagos barbershop website project showing grooming services and appointment booking',
  },
];

export const projects = PROJECTS_DATA;
export type Project = (typeof projects)[number];
