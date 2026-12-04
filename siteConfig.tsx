import { Monitor, MapPin, BarChart3, Store, Rocket } from 'lucide-react';
const phone = (import.meta.env.VITE_DBD_WHATSAPP || '').trim().replace(/^\+/, '');
const email = (import.meta.env.VITE_DBD_EMAIL || '').trim();
export const site = {
  name: 'Dara Digital Build',
  heroLead: 'Websites and Festive Revamps for',
  heroAccent: 'Growing Nigerian Businesses',
  heroCopy: 'We build and revamp fast, mobile-friendly websites that help people sell, get bookings and grow online. Get a professional website, Google Business Profile setup and a stronger online presence.',
  founder: 'I’m the founder of Dara Digital Build, a web designer and local business growth specialist. I help businesses look more professional online and make it easier for customers to find and contact them.',
  whatsapp: /^[1-9]\d{7,14}$/.test(phone) && phone !== '2348000000000' ? phone : '',
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '',
};
export const waLink = (message: string) => site.whatsapp ? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}` : '';
export const CHECKS = ['Business Website', 'Google Maps Setup', 'More Customers'];
export const SERVICES = [
  { id: 'website', icon: <Monitor size={22}/>, title: 'Business Website', text: 'A clean, mobile-friendly website that showcases your business, products and services.', dark: true },
  { id: 'maps', icon: <MapPin size={22}/>, title: 'Google Maps Setup', text: 'Create and optimize your Google Business Profile so customers can find, call and visit you easily, subject to verification.', dark: false },
  { id: 'growth', icon: <BarChart3 size={22}/>, title: 'Business Growth Support', text: 'Website revamps, seasonal updates, basic SEO and guidance to improve your online presence.', dark: true },
];
export const PLANS = [
  { id: 'Basic', sub: 'Get your business online.', price: '100,000', icon: <Monitor size={28}/>, features: ['1–3 pages website','Mobile-friendly design','Call/WhatsApp links','Contact form (scope agreed)'], featured: false },
  { id: 'Business', sub: 'Website + Google Maps setup.', price: '150,000', icon: <Store size={28}/>, features: ['3–5 pages website','Basic plan features','Google Business Profile setup assistance','Basic on-page SEO'], featured: true },
  { id: 'Pro', sub: 'Full online presence and growth.', price: '250,000', icon: <Rocket size={28}/>, features: ['5–10 pages website','Business plan features','Photo & service showcase','Performance optimization','One month of agreed support'], featured: false },
  { id: 'Revamp', sub: 'Improve your existing website.', price: 'Custom', icon: <BarChart3 size={28}/>, features: ['Festive promotions and content updates','Mobile layout fixes','Website redesign or speed improvements','Quote based on scope'], featured: false },
];
export type Plan = typeof PLANS[number];
export const projects = [
  { id: 'beauty', category: 'Beauty & wellness', title: 'Beauty studio booking', summary: 'A service menu and appointment inquiry experience designed for mobile visitors.', features: ['Service menu', 'Booking inquiry', 'WhatsApp handoff'], color: '#b68a70', headline: 'Beauty, on your terms.', mockBrand: 'STUDIO / BEAUTY' },
  { id: 'restaurant', category: 'Food & hospitality', title: 'Restaurant menu & ordering', summary: 'A digital menu designed to help customers explore dishes and send order inquiries.', features: ['Digital menu', 'Order inquiry', 'Location and hours'], color: '#cb8c3e', headline: 'Good food. Good company.', mockBrand: 'THE LOCAL TABLE' },
  { id: 'realestate', category: 'Real estate', title: 'Property listing website', summary: 'A property search and viewing inquiry concept for real estate agencies.', features: ['Property listings', 'Viewing inquiry', 'Property details'], color: '#52837c', headline: 'Find your next home.', mockBrand: 'PLACE / PROPERTY' },
  { id: 'retail', category: 'Retail & commerce', title: 'Digital product catalogue', summary: 'A storefront concept for browsing products and contacting a seller.', features: ['Product categories', 'Product cards', 'Purchase inquiry'], color: '#7772b3', headline: 'Discover your favourites.', mockBrand: 'SELECT / GOODS' },
];
