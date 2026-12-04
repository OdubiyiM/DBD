export const DEFAULT_WHATSAPP = '2348063988299';
export const DEFAULT_WHATSAPP_DISPLAY = '0806 398 8299';
export const DEFAULT_EMAIL = 'odubiyidarasimi.work@gmail.com';

export const SITE_COPY = {
  name: 'Dara Digital Build',
  heroLead: 'Websites and Festive Revamps for',
  heroAccent: 'Growing Nigerian Businesses',
  heroCopy:
    'We build and revamp fast, mobile-friendly websites that help people sell, get bookings and grow online. Get a professional website, Google Business Profile setup and a stronger online presence.',
  founder:
    'I’m the founder of Dara Digital Build, a web designer and local business growth specialist. I help businesses look more professional online and make it easier for customers to find and contact them.',
};

export const CHECKS = ['Business Website', 'Google Maps Setup', 'More Customers'] as const;

export const BENEFITS_DATA = [
  {
    id: 'found',
    title: 'Be Found Easily',
    description: 'Make it easier for people searching near you to find you.',
  },
  {
    id: 'customers',
    title: 'Attract More Customers',
    description: 'Make it easier for visitors to contact you.',
  },
  {
    id: 'professional',
    title: 'A Professional Look',
    description: 'Build trust and stand out from competitors.',
  },
  {
    id: 'support',
    title: 'Ongoing Support',
    description: 'Support options agreed for your project.',
  },
] as const;

export const SERVICES_DATA = [
  {
    id: 'website',
    title: 'Business Website',
    text: 'A clean, mobile-friendly website that showcases your business, products and services.',
    dark: true,
  },
  {
    id: 'maps',
    title: 'Google Maps Setup',
    text: 'Create and optimize your Google Business Profile so customers can find, call and visit you easily, subject to verification.',
    dark: false,
  },
  {
    id: 'growth',
    title: 'Business Growth Support',
    text: 'Website revamps, seasonal updates, basic SEO and guidance to improve your online presence.',
    dark: true,
  },
] as const;

export const PLANS_DATA = [
  {
    id: 'Basic',
    sub: 'Get your business online.',
    price: '100,000',
    features: [
      '1–3 pages website',
      'Mobile-friendly design',
      'Call/WhatsApp links',
      'Contact form (scope agreed)',
    ],
    featured: false,
  },
  {
    id: 'Business',
    sub: 'Website + Google Maps setup.',
    price: '150,000',
    features: [
      '3–5 pages website',
      'Basic plan features',
      'Google Business Profile setup assistance',
      'Basic on-page SEO',
    ],
    featured: true,
  },
  {
    id: 'Pro',
    sub: 'Full online presence and growth.',
    price: '250,000',
    features: [
      '5–10 pages website',
      'Business plan features',
      'Photo & service showcase',
      'Performance optimization',
      'One month of agreed support',
    ],
    featured: false,
  },
  {
    id: 'Revamp',
    sub: 'Improve your existing website.',
    price: 'Custom',
    features: [
      'Festive promotions and content updates',
      'Mobile layout fixes',
      'Website redesign or speed improvements',
      'Quote based on scope',
    ],
    featured: false,
  },
] as const;

export const PROCESS_STEPS = [
  'Choose a plan or request a quote',
  'Agree scope and deposit',
  'Design and review',
  'Final payment and launch',
] as const;

export const FAQ_ITEMS: ReadonlyArray<readonly [string, string]> = [
  [
    'Are domain and hosting included?',
    'Domain, hosting and paid integrations are confirmed in your individual quote.',
  ],
  [
    'How long will my project take?',
    'The schedule depends on your content, features and feedback. We agree a timeline before work starts.',
  ],
  [
    'Can you update my existing website?',
    'Yes. Existing sites are reviewed and revamps are priced based on scope.',
  ],
  [
    'How do I pay?',
    'Payment terms and any deposit are agreed after scope approval. This website does not collect payments.',
  ],
  [
    'Can you guarantee Google rankings?',
    'No. Google Business Profile setup is subject to provider eligibility and verification. Rankings and sales are not guaranteed.',
  ],
];

export const PROJECTS_DATA = [
  {
    id: 'beauty',
    category: 'Beauty & wellness',
    title: 'Beauty studio booking',
    summary: 'A service menu and appointment inquiry experience designed for mobile visitors.',
    features: ['Service menu', 'Booking inquiry', 'WhatsApp handoff'],
    color: '#b68a70',
    headline: 'Beauty, on your terms.',
    mockBrand: 'STUDIO / BEAUTY',
    suggestedPlan: 'Business' as const,
  },
  {
    id: 'restaurant',
    category: 'Food & hospitality',
    title: 'Restaurant menu & ordering',
    summary: 'A digital menu designed to help customers explore dishes and send order inquiries.',
    features: ['Digital menu', 'Order inquiry', 'Location and hours'],
    color: '#cb8c3e',
    headline: 'Good food. Good company.',
    mockBrand: 'THE LOCAL TABLE',
    suggestedPlan: 'Business' as const,
  },
  {
    id: 'realestate',
    category: 'Real estate',
    title: 'Property listing website',
    summary: 'A property search and viewing inquiry concept for real estate agencies.',
    features: ['Property listings', 'Viewing inquiry', 'Property details'],
    color: '#52837c',
    headline: 'Find your next home.',
    mockBrand: 'PLACE / PROPERTY',
    suggestedPlan: 'Pro' as const,
  },
  {
    id: 'retail',
    category: 'Retail & commerce',
    title: 'Digital product catalogue',
    summary: 'A storefront concept for browsing products and contacting a seller.',
    features: ['Product categories', 'Product cards', 'Purchase inquiry'],
    color: '#7772b3',
    headline: 'Discover your favourites.',
    mockBrand: 'SELECT / GOODS',
    suggestedPlan: 'Pro' as const,
  },
] as const;

export function buildDbdFaqReply(
  query: string,
  contacts: { whatsapp?: string; email?: string } = {
    whatsapp: DEFAULT_WHATSAPP,
    email: DEFAULT_EMAIL,
  },
): string {
  const low = query.toLowerCase();
  if (/much|price|cost|pricing|plan|naira|₦/.test(low)) {
    return (
      PLANS_DATA.map(
        (p) => `${p.id}: ${p.price === 'Custom' ? 'custom quote' : `from ₦${p.price}`}`,
      ).join(' · ') + '. Final scope and quote must be agreed individually before work begins.'
    );
  }
  if (/order|buy|place|start|book|how/.test(low)) {
    return 'Choose a plan, open "Place an Order" to prepare your project brief, and send it via WhatsApp or email. No booking or payment is confirmed until Dara replies.';
  }
  if (/revamp|redesign|festiv|update|existing/.test(low)) {
    return 'We offer seasonal festive updates, mobile layout fixes, speed improvements, and website redesigns. Existing websites are quoted based on scope.';
  }
  if (/domain|host|timeline|long|pay|deposit|rank|seo|google/.test(low)) {
    const matched = FAQ_ITEMS.find(
      ([q]) =>
        (/domain|host/.test(low) && /domain/i.test(q)) ||
        (/long|time/.test(low) && /long/i.test(q)) ||
        (/pay|deposit/.test(low) && /pay/i.test(q)) ||
        (/rank|seo|google/.test(low) && /rank|google/i.test(q)),
    );
    if (matched) return matched[1];
  }
  if (/service|what.*do|offer|website|maps|growth/.test(low)) {
    return SERVICES_DATA.map((s) => `${s.title}: ${s.text}`).join(' ');
  }
  if (/dara|about|who/.test(low)) {
    return SITE_COPY.founder;
  }
  if (/whatsapp|contact|talk|human|email|phone|reach/.test(low)) {
    const parts: string[] = [];
    if (contacts.whatsapp) parts.push(`WhatsApp (${DEFAULT_WHATSAPP_DISPLAY})`);
    if (contacts.email) parts.push(`email (${contacts.email})`);
    return parts.length > 0
      ? `You can reach Dara Digital Build via ${parts.join(' or ')}, or prepare a brief in the Place an Order form.`
      : 'Use the Place an Order form to prepare and copy an inquiry.';
  }
  return 'Ask about DBD services, pricing plans (from ₦100,000), festive revamps, or how to order. You can also chat on WhatsApp or use Place an Order for a quote.';
}
