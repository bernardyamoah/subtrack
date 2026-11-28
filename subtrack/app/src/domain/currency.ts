// Currencies and countries: what a user's money is called, how it's written, and what the app
// can read for them where they live. Pure; tested in node.

export type CurrencyCode = string;

export type Currency = {
  code: CurrencyCode;
  /** Before the figure on screen ("GH₵ 140", "£12.99"); `after` puts it behind ("12,99 €"). */
  symbol: string;
  /** Tight spots ("₵140", "£13"). */
  short: string;
  name: string;
  /** How the figure is grouped and its decimal mark: "1,234.56" (en) or "1 234,56" (fr). */
  locale: string;
  after?: boolean;
  /** No minor unit in everyday use (₦, KSh, ¥): never show decimals. */
  whole?: boolean;
};

export const CURRENCIES: Currency[] = [
  { code: 'GHS', symbol: 'GH₵ ', short: '₵', name: 'Ghana cedi', locale: 'en-GH' },
  { code: 'USD', symbol: 'US$ ', short: '$', name: 'US dollar', locale: 'en-US' },
  { code: 'GBP', symbol: '£', short: '£', name: 'Pound sterling', locale: 'en-GB' },
  { code: 'EUR', symbol: ' €', short: '€', name: 'Euro', locale: 'fr-FR', after: true },
  { code: 'NGN', symbol: '₦', short: '₦', name: 'Nigerian naira', locale: 'en-NG', whole: true },
  { code: 'KES', symbol: 'KSh ', short: 'KSh', name: 'Kenyan shilling', locale: 'en-KE', whole: true },
  { code: 'ZAR', symbol: 'R ', short: 'R', name: 'South African rand', locale: 'en-ZA' },
  { code: 'XOF', symbol: ' CFA', short: 'CFA', name: 'West African CFA franc', locale: 'fr-FR', after: true, whole: true },
  { code: 'CAD', symbol: 'CA$ ', short: '$', name: 'Canadian dollar', locale: 'en-CA' },
  { code: 'AUD', symbol: 'A$ ', short: '$', name: 'Australian dollar', locale: 'en-AU' },
  { code: 'INR', symbol: '₹', short: '₹', name: 'Indian rupee', locale: 'en-IN', whole: true },
  { code: 'XAF', symbol: ' FCFA', short: 'FCFA', name: 'Central African CFA franc', locale: 'fr-FR', after: true, whole: true },
  { code: 'UGX', symbol: 'USh ', short: 'USh', name: 'Ugandan shilling', locale: 'en-UG', whole: true },
  { code: 'TZS', symbol: 'TSh ', short: 'TSh', name: 'Tanzanian shilling', locale: 'en-TZ', whole: true },
  { code: 'RWF', symbol: 'RF ', short: 'RF', name: 'Rwandan franc', locale: 'en-RW', whole: true },
  { code: 'ZMW', symbol: 'K ', short: 'K', name: 'Zambian kwacha', locale: 'en-ZM' },
  { code: 'GNF', symbol: ' GNF', short: 'FG', name: 'Guinean franc', locale: 'fr-FR', after: true, whole: true },
];

export const currency = (code: CurrencyCode): Currency => CURRENCIES.find((c) => c.code === code) ?? { code, symbol: `${code} `, short: `${code} `, name: code, locale: 'en-US' };

/**
 * What the app can read for people in a country: `texts` (payment texts it knows the wording
 * of), `alerts` (bank and wallet app notifications it knows), and Gmail receipts everywhere.
 */
export type Country = { code: string; name: string; flag: string; currency: CurrencyCode; texts?: boolean; alerts?: boolean };

export const COUNTRIES: Country[] = [
  { code: 'GH', name: 'Ghana', flag: '🇬🇭', currency: 'GHS', texts: true, alerts: true },
  { code: 'NG', name: 'Nigeria', flag: '🇳🇬', currency: 'NGN', texts: true },
  { code: 'KE', name: 'Kenya', flag: '🇰🇪', currency: 'KES', texts: true },
  { code: 'TZ', name: 'Tanzania', flag: '🇹🇿', currency: 'TZS', texts: true },
  { code: 'UG', name: 'Uganda', flag: '🇺🇬', currency: 'UGX', texts: true },
  { code: 'RW', name: 'Rwanda', flag: '🇷🇼', currency: 'RWF', texts: true },
  { code: 'ZM', name: 'Zambia', flag: '🇿🇲', currency: 'ZMW', texts: true },
  { code: 'CM', name: 'Cameroon', flag: '🇨🇲', currency: 'XAF', texts: true },
  { code: 'CG', name: 'Congo', flag: '🇨🇬', currency: 'XAF', texts: true },
  { code: 'BF', name: 'Burkina Faso', flag: '🇧🇫', currency: 'XOF', texts: true },
  { code: 'TG', name: 'Togo', flag: '🇹🇬', currency: 'XOF', texts: true },
  { code: 'GN', name: 'Guinea', flag: '🇬🇳', currency: 'GNF', texts: true },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧', currency: 'GBP' },
  { code: 'US', name: 'United States', flag: '🇺🇸', currency: 'USD' },
  { code: 'FR', name: 'France', flag: '🇫🇷', currency: 'EUR' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪', currency: 'EUR' },
  { code: 'IE', name: 'Ireland', flag: '🇮🇪', currency: 'EUR' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱', currency: 'EUR' },
  { code: 'BE', name: 'Belgium', flag: '🇧🇪', currency: 'EUR' },
  { code: 'ES', name: 'Spain', flag: '🇪🇸', currency: 'EUR' },
  { code: 'IT', name: 'Italy', flag: '🇮🇹', currency: 'EUR' },
  { code: 'CI', name: "Côte d'Ivoire", flag: '🇨🇮', currency: 'XOF', texts: true },
  { code: 'SN', name: 'Senegal', flag: '🇸🇳', currency: 'XOF' },
  { code: 'ZA', name: 'South Africa', flag: '🇿🇦', currency: 'ZAR' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦', currency: 'CAD' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺', currency: 'AUD' },
  { code: 'IN', name: 'India', flag: '🇮🇳', currency: 'INR', texts: true },
];

export const country = (code: string): Country => COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0];

/** The country for a phone region ("GB", from the device locale), or Ghana when it's one we don't list. */
export const countryForRegion = (region?: string | null) => COUNTRIES.find((c) => c.code === region?.toUpperCase()) ?? COUNTRIES[0];

/**
 * A figure in a currency, the way people there write it: whole units, except small amounts that
 * have cents ("0.50", "12.99"; "45", not "45.00"). Currencies without a minor unit stay whole.
 */
export function figure(n: number, code: CurrencyCode): string {
  const c = currency(code);
  const cents = Math.round(n * 100);
  const decimals = !c.whole && Math.abs(n) < 100 && cents % 100 !== 0;
  return (decimals ? cents / 100 : Math.round(n)).toLocaleString(c.locale, decimals ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 }).replace(/ | /g, ' ');
}

/** "GH₵ 140", "£12.99", "12,99 €", "₦4,500". */
export const format = (n: number, code: CurrencyCode) => {
  const c = currency(code);
  return c.after ? `${figure(n, code)}${c.symbol}` : `${c.symbol}${figure(n, code)}`;
};

/** Short: "₵140", "£13", "13 €". */
export const formatShort = (n: number, code: CurrencyCode) => {
  const c = currency(code);
  return c.after ? `${figure(n, code)} ${c.short}` : `${c.short}${figure(n, code)}`;
};

// What a message calls each currency, longest first so "US$" wins over "$" and "GH₵" over "₵".
const MARKS: [RegExp, CurrencyCode][] = [
  [/^(GHS|GH₵|GH¢|GHC|₵)$/i, 'GHS'],
  [/^(USD|US\$|\$)$/i, 'USD'],
  [/^(GBP|£)$/i, 'GBP'],
  [/^(EUR|€)$/i, 'EUR'],
  [/^(NGN|₦|N)$/i, 'NGN'],
  [/^(KES|KSh|Kshs?)$/i, 'KES'],
  [/^(TZS|TShs?)$/i, 'TZS'],
  [/^(UGX|USh)$/i, 'UGX'],
  [/^(RWF|FRW|RF)$/i, 'RWF'],
  [/^(ZMW|K)$/i, 'ZMW'],
  [/^XAF$/i, 'XAF'],
  [/^GNF$/i, 'GNF'],
  [/^ZAR$/i, 'ZAR'],
  [/^(XOF|F ?CFA|CFA)$/i, 'XOF'],
  [/^(CAD|CA\$)$/i, 'CAD'],
  [/^(AUD|A\$)$/i, 'AUD'],
  [/^(INR|₹|Rs\.?)$/i, 'INR'],
];

/** The currency a mark stands for ("GH₵" → GHS, "£" → GBP), or null. */
export const codeFor = (mark: string) => MARKS.find(([re]) => re.test(mark.trim()))?.[1] ?? null;

/** The marks as one regex alternation, for readers that look for an amount next to a currency. */
export const MARK_SOURCE = 'GHS|GH₵|GH¢|GHC|₵|US\\$|USD|\\$|GBP|£|EUR|€|NGN|₦|KES|KShs?|Kshs?|TZS|TShs?|UGX|RWF|ZMW|XAF|GNF|ZAR|XOF|F ?CFA|CFA|CAD|CA\\$|AUD|A\\$|INR|₹';

/**
 * A written number in either style: "1,234.56", "1234.56", "1.234,56", "12,99", "1 234,56".
 * A comma followed by exactly two digits at the end is a decimal mark; otherwise commas and
 * dots group thousands.
 */
export function readNumber(raw: string): number {
  const s = raw.replace(/[\s  ]/g, '');
  if (/,\d{2}$/.test(s) && !/\.\d{2}$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'));
  return Number(s.replace(/,/g, ''));
}
