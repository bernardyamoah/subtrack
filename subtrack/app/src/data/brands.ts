import type { PaymentSource, Subscription } from '@/domain/types';
import { vendorFor } from '../domain/vendors.ts';

// `popular`: worldwide favourites shown first. `local`: regional services (Africa / Ghana),
// grouped under their own filter so the picker isn't limited to one country.
type Brand = { slug: string; name: string; category: Subscription['category']; popular?: boolean; local?: boolean; group?: 'gaming-social' };

// The brand library from the design system (minus payment sources).
export const brands: Brand[] = [
  { slug: 'netflix', name: 'Netflix', category: 'streaming', popular: true },
  { slug: 'dstv', name: 'DStv', category: 'streaming', local: true },
  { slug: 'gotv', name: 'GOtv', category: 'streaming', local: true },
  { slug: 'startimes', name: 'StarTimes', category: 'streaming', local: true },
  { slug: 'appletv', name: 'Apple TV+', category: 'streaming', popular: true },
  { slug: 'primevideo', name: 'Prime Video', category: 'streaming', popular: true },
  { slug: 'disneyplus', name: 'Disney+', category: 'streaming', popular: true },
  { slug: 'youtube', name: 'YouTube Premium', category: 'streaming', popular: true },
  { slug: 'crunchyroll', name: 'Crunchyroll', category: 'streaming' },
  { slug: 'spotify', name: 'Spotify', category: 'music', popular: true },
  { slug: 'applemusic', name: 'Apple Music', category: 'music' },
  { slug: 'boomplay', name: 'Boomplay', category: 'music', local: true },
  { slug: 'audiomack', name: 'Audiomack', category: 'music' },
  { slug: 'deezer', name: 'Deezer', category: 'music' },
  { slug: 'chatgpt', name: 'ChatGPT Plus', category: 'ai-work', popular: true },
  { slug: 'claude', name: 'Claude Pro', category: 'ai-work' },
  { slug: 'perplexity', name: 'Perplexity Pro', category: 'ai-work' },
  { slug: 'microsoft365', name: 'Microsoft 365', category: 'ai-work', popular: true },
  { slug: 'notion', name: 'Notion', category: 'ai-work' },
  { slug: 'canva', name: 'Canva Pro', category: 'ai-work', popular: true },
  { slug: 'figma', name: 'Figma', category: 'ai-work' },
  { slug: 'adobe', name: 'Adobe', category: 'ai-work' },
  { slug: 'capcut', name: 'CapCut Pro', category: 'ai-work' },
  { slug: 'grammarly', name: 'Grammarly', category: 'ai-work' },
  { slug: 'icloud', name: 'iCloud+', category: 'cloud', popular: true },
  { slug: 'googleone', name: 'Google One', category: 'cloud', popular: true },
  { slug: 'dropbox', name: 'Dropbox', category: 'cloud' },
  { slug: 'duolingo', name: 'Duolingo Super', category: 'ai-work' },
  { slug: 'coursera', name: 'Coursera Plus', category: 'ai-work' },
  { slug: 'linkedin', name: 'LinkedIn Premium', category: 'ai-work' },
  { slug: 'gym', name: 'Bodyworx Gym', category: 'health', local: true },
  { slug: 'strava', name: 'Strava', category: 'health' },
  { slug: 'headspace', name: 'Headspace', category: 'health' },
  { slug: 'calm', name: 'Calm', category: 'health' },
  { slug: 'xbox', name: 'Xbox Game Pass', category: 'streaming', popular: true, group: 'gaming-social' },
  { slug: 'playstation', name: 'PlayStation Plus', category: 'streaming', group: 'gaming-social' },
  { slug: 'bolt', name: 'Bolt Plus', category: 'health' },
  { slug: 'uber', name: 'Uber One', category: 'health' },
  { slug: 'glovo', name: 'Glovo Prime', category: 'health', local: true },
  { slug: 'jumia', name: 'Jumia Prime', category: 'health', local: true },
  { slug: 'snapchat', name: 'Snapchat+', category: 'streaming', group: 'gaming-social' },
  { slug: 'x', name: 'X Premium', category: 'streaming', group: 'gaming-social' },
  { slug: 'tinder', name: 'Tinder Gold', category: 'streaming', group: 'gaming-social' },
  { slug: 'bumble', name: 'Bumble Premium', category: 'streaming', group: 'gaming-social' },
  { slug: 'mtn', name: 'MTN Data', category: 'internet', local: true },
  { slug: 'telecel', name: 'Telecel Broadband', category: 'internet', local: true },
  { slug: 'ecg', name: 'ECG Power', category: 'internet', local: true },
  { slug: 'youtubemusic', name: 'YouTube Music', category: 'music' },
  { slug: 'audible', name: 'Audible', category: 'music' },
  { slug: 'canalplus', name: 'Canal+', category: 'streaming' },
  { slug: 'gemini', name: 'Google AI Pro', category: 'ai-work' },
  { slug: 'github', name: 'GitHub Copilot', category: 'ai-work' },
  { slug: 'zoom', name: 'Zoom Pro', category: 'ai-work' },
  { slug: 'nordvpn', name: 'NordVPN', category: 'internet' },
  { slug: 'expressvpn', name: 'ExpressVPN', category: 'internet' },
  { slug: 'starlink', name: 'Starlink', category: 'internet', local: true },
  { slug: 'at', name: 'AT Data', category: 'internet', local: true },
  { slug: 'telegram', name: 'Telegram Premium', category: 'streaming', group: 'gaming-social' },
  { slug: 'chesscom', name: 'Chess.com', category: 'streaming', group: 'gaming-social' },
  { slug: 'enterpriselife', name: 'Enterprise Life', category: 'health', local: true },
  { slug: 'gearup', name: 'GearUP Booster', category: 'streaming', group: 'gaming-social' },
];

export const brandBySlug = (slug: string) => brands.find((b) => b.slug === slug);

/** What people call a service when they search for it (Pick service, M21s): shortcuts, old names, parts of a suite. */
export const brandAliases: Record<string, string[]> = {
  youtube: ['yt', 'youtube'],
  youtubemusic: ['yt music', 'ytmusic'],
  primevideo: ['amazon prime', 'amazon', 'prime'],
  chatgpt: ['gpt', 'openai', 'chat gpt'],
  claude: ['anthropic'],
  gemini: ['gemini', 'bard'],
  github: ['copilot'],
  appletv: ['apple tv', 'appletv'],
  disneyplus: ['disney plus', 'disney'],
  microsoft365: ['office', 'office 365', 'word', 'excel', 'outlook', 'onedrive'],
  googleone: ['google drive', 'drive', 'google storage'],
  icloud: ['apple storage'],
  adobe: ['photoshop', 'lightroom', 'creative cloud', 'acrobat', 'premiere'],
  x: ['twitter'],
  playstation: ['ps plus', 'psn'],
  xbox: ['game pass'],
  dstv: ['multichoice'],
  ecg: ['electricity', 'light bill', 'prepaid'],
  mtn: ['mtn bundle'],
  gym: ['bodyworx'],
};

/** Words that list a whole category in search ("music" lists every music plan). */
export const categoryWords: Record<Subscription['category'], string[]> = {
  streaming: ['streaming', 'tv', 'movies', 'shows', 'video'],
  music: ['music', 'songs', 'audio', 'podcasts', 'audiobooks'],
  'ai-work': ['ai', 'work', 'productivity', 'design', 'learning'],
  cloud: ['cloud', 'storage', 'backup', 'photos'],
  health: ['health', 'fitness', 'gym', 'wellness', 'insurance', 'rides', 'delivery'],
  internet: ['internet', 'data', 'broadband', 'wifi', 'bills', 'vpn', 'power'],
  other: [],
};

// How each brand shows up on a statement, matched against the parser's normalised merchant
// (uppercase, no ".COM", no "*REF"). Apple bills every service as APPLE.COM/BILL, so it has
// no entry: an Apple charge could be iCloud, Apple TV+ or Music, and a guess would be wrong.
const descriptors: [RegExp, string][] = [
  [/^NETFLIX\b/, 'netflix'],
  [/^SPOTIFY\b/, 'spotify'],
  [/^DSTV\b|MULTICHOICE/, 'dstv'],
  [/^GOTV\b/, 'gotv'],
  [/^YOUTUBE ?MUSIC\b/, 'youtubemusic'],
  [/^AUDIBLE\b/, 'audible'],
  [/^CANAL\+?|^CANALPLUS\b/, 'canalplus'],
  [/^GOOGLE ?(GEMINI|AI)\b/, 'gemini'],
  [/^GITHUB\b/, 'github'],
  [/^ZOOM\b/, 'zoom'],
  [/^NORDVPN\b|^NORD ?SEC/, 'nordvpn'],
  [/^EXPRESSVPN\b/, 'expressvpn'],
  [/^STARLINK\b/, 'starlink'],
  [/^(AT|AIRTELTIGO)\b.*\b(DATA|BUNDLE|BROADBAND)\b/, 'at'],
  [/^TELEGRAM\b/, 'telegram'],
  [/^CHESS\b/, 'chesscom'],
  [/^YOUTUBE\b/, 'youtube'],
  [/^CHATGPT\b/, 'chatgpt'],
  [/^BOOMPLAY\b/, 'boomplay'],
  [/^AUDIOMACK\b/, 'audiomack'],
  [/^CANVA\b/, 'canva'],
  [/^PRIMEVIDEO\b/, 'primevideo'],
  [/^GOOGLEONE\b/, 'googleone'],
  [/^MTN\b.*\b(DATA|BUNDLE|BROADBAND)\b/, 'mtn'],
  [/^TELECEL\b.*\b(DATA|BUNDLE|BROADBAND)\b/, 'telecel'],
  [/^ENTERPRISE LIFE\b/, 'enterpriselife'],
  [/^BODYWORX\b/, 'gym'],
  // Card statements for global services (often in dollars).
  [/^ANTHROPIC\b|^CLAUDE\b/, 'claude'],
  [/^PERPLEXITY\b/, 'perplexity'],
  [/^MICROSOFT\b|^MSFT\b/, 'microsoft365'],
  [/^NOTION\b/, 'notion'],
  [/^FIGMA\b/, 'figma'],
  [/^ADOBE\b/, 'adobe'],
  [/^CAPCUT\b/, 'capcut'],
  [/^GRAMMARLY\b/, 'grammarly'],
  [/^DROPBOX\b/, 'dropbox'],
  [/^DUOLINGO\b/, 'duolingo'],
  [/^COURSERA\b/, 'coursera'],
  [/^LINKEDIN\b/, 'linkedin'],
  [/^STRAVA\b/, 'strava'],
  [/^HEADSPACE\b/, 'headspace'],
  [/^CALM\b/, 'calm'],
  [/^XBOX\b/, 'xbox'],
  [/^PLAYSTATION\b|^SONY INTERACTIVE\b/, 'playstation'],
  [/^SNAPCHAT\b|^SNAP INC\b/, 'snapchat'],
  [/^TINDER\b/, 'tinder'],
  [/^BUMBLE\b/, 'bumble'],
  [/^DEEZER\b/, 'deezer'],
  [/^CRUNCHYROLL\b/, 'crunchyroll'],
  [/^DISNEY\b/, 'disneyplus'],
  [/^STARTIMES\b/, 'startimes'],
  [/^UBER ONE\b/, 'uber'],
  [/^BOLT PLUS\b/, 'bolt'],
  [/^GLOVO PRIME\b/, 'glovo'],
];

/** A service we recognise by its statement name (or Apple, which bills several). */
export const isKnownService = (merchant: string) => merchant === 'APPLE' || descriptors.some(([re]) => re.test(merchant));

/** The brand a statement descriptor belongs to, or undefined when we can't tell for sure. */
export function brandForMerchant(merchant: string) {
  const slug = descriptors.find(([re]) => re.test(merchant))?.[1];
  return slug ? brandBySlug(slug) : undefined;
}

// A brand's first word that's an everyday word too: alone it says nothing about the payment.
const LOOSE = new Set(['APPLE', 'PRIME', 'ENTERPRISE', 'GOOGLE']);
const words = (s: string) =>
  s
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * The logo for a payment's merchant or name, for spending rows only (never a plan: plan detection stays on
 * brandForMerchant). Drops a card prefix ("POS "), then: the vendor glossary, a statement descriptor, then any brand by
 * its slug, its whole alias, or its name's first word. Google bills Play purchases as "GOOGLE <app>": the app's logo when
 * we have it, else Google's. Undefined for anything else (a person, a small shop).
 */
export function logoForMerchant(name?: string): string | undefined {
  const key = words(name ?? '').replace(/^(POS|WEB PMT|WEB PUR|QT PYMT)\s+/, '');
  if (!key) return undefined;
  if (/^GOOGLE\b/.test(key)) return (key === 'GOOGLE' ? undefined : byName(key.slice(7))) ?? brandForMerchant(key)?.slug ?? 'googleone';
  return byName(key);
}
function byName(key: string): string | undefined {
  const known = vendorFor(key)?.slug ?? brandForMerchant(key)?.slug;
  if (known) return known;
  const first = key.split(' ')[0];
  const compact = key.replace(/ /g, '');
  return brands.find((b) => {
    const lead = words(b.name).split(' ')[0];
    return b.slug.toUpperCase() === compact || (b.slug.length >= 4 && b.slug.toUpperCase() === first) || (lead.length >= 4 && !LOOSE.has(lead) && lead === first) || brandAliases[b.slug]?.some((a) => words(a) === key);
  })?.slug;
}

export const paymentSources = [
  { id: 'mtnmomo', label: 'MoMo', full: 'MTN MoMo' },
  { id: 'ecobank', label: 'Ecobank', full: 'Ecobank card' },
  { id: 'telecelcash', label: 'Telecel', full: 'Telecel Cash' },
  { id: 'gcb', label: 'GCB', full: 'GCB card' },
  { id: 'stanbic', label: 'Stanbic', full: 'Stanbic card' },
] as const;

/** The payment texts the app reads in each country, in the order Settings lists them. */
const SENDERS_BY_COUNTRY: Record<string, PaymentSource[]> = {
  GH: ['mtnmomo', 'telecelcash', 'atmoney', 'ecobank', 'gcb', 'stanbic', 'absa', 'fidelity', 'calbank', 'stanchart'],
  KE: ['mpesa', 'airtelmoney'],
  TZ: ['mpesa', 'tigopesa', 'airtelmoney'],
  UG: ['mtnmomo', 'airtelmoney'],
  RW: ['mtnmomo', 'airtelmoney'],
  ZM: ['airtelmoney', 'mtnmomo'],
  NG: ['gtbank', 'accessbank', 'zenith', 'firstbank', 'uba', 'unionbank'],
  CM: ['mtnmomo', 'orangemoney'],
  CG: ['mtnmomo', 'airtelmoney'],
  CI: ['orangemoney', 'mtnmomo', 'moovmoney'],
  BF: ['orangemoney', 'moovmoney'],
  TG: ['tigopesa', 'moovmoney'],
  GN: ['orangemoney'],
  IN: ['hdfc', 'icici', 'sbi', 'axis', 'kotak', 'bob', 'pnb', 'canara', 'idfc', 'yesbank', 'indusind', 'paytm', 'phonepe'],
};

/** The senders read where you are (none where the app reads no texts). */
export const sendersFor = (country: string): PaymentSource[] => SENDERS_BY_COUNTRY[country] ?? [];

/** How each payment source reads on a subscription ("MTN MoMo", "Ecobank card"). */
export const sourceLabels: Record<PaymentSource, string> = {
  mtnmomo: 'MTN MoMo',
  telecelcash: 'Telecel Cash',
  atmoney: 'AT Money',
  ecobank: 'Ecobank card',
  gcb: 'GCB card',
  stanbic: 'Stanbic card',
  absa: 'Absa card',
  fidelity: 'Fidelity card',
  calbank: 'CalBank card',
  stanchart: 'Standard Chartered',
  mpesa: 'M-PESA',
  airtelmoney: 'Airtel Money',
  orangemoney: 'Orange Money',
  moovmoney: 'Moov Money',
  tigopesa: 'Mixx by Yas',
  gtbank: 'GTBank card',
  accessbank: 'Access Bank card',
  zenith: 'Zenith card',
  firstbank: 'First Bank card',
  uba: 'UBA card',
  unionbank: 'Union Bank card',
  hdfc: 'HDFC Bank',
  icici: 'ICICI Bank',
  sbi: 'SBI',
  axis: 'Axis Bank',
  kotak: 'Kotak',
  bob: 'Bank of Baroda',
  pnb: 'PNB',
  canara: 'Canara Bank',
  idfc: 'IDFC FIRST',
  yesbank: 'YES BANK',
  indusind: 'IndusInd',
  paytm: 'Paytm',
  phonepe: 'PhonePe',
  gmail: 'Gmail receipt',
};

// Brand colour for "due this week" rows.
export const brandColors: Record<string, string> = {
  boomplay: '#0E1B4D',
  netflix: '#E50914',
  youtube: '#FF0033',
  dstv: '#0A6CFF',
  spotify: '#1DB954',
  primevideo: '#00A8E1',
  appletv: '#111111',
  chatgpt: '#10A37F',
  telecel: '#E31F26',
  mtn: '#FFCC00',
  canva: '#7D2AE8',
  enterpriselife: '#00539B',
  gym: '#111111',
  icloud: '#3693F5',
};
