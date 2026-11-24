export type Cycle = 'weekly' | 'monthly' | 'yearly';

export type PaymentSource = 'mtnmomo' | 'telecelcash' | 'atmoney' | 'ecobank' | 'gcb' | 'stanbic' | 'absa' | 'fidelity' | 'calbank' | 'stanchart' | 'gmail';

/** One debit parsed out of a payment SMS or a receipt email. Raw message text is never stored. */
export type Transaction = {
  amount: number; // in `currency`
  /** ISO code: the home currency, or another one to convert ("USD", "GBP"…). */
  currency: string;
  merchant: string; // normalised, e.g. "NETFLIX"
  date: string; // ISO yyyy-mm-dd
  /** When the message arrived (ISO datetime), when known: the time of day the payment shows. */
  at?: string;
  source: PaymentSource;
  reference?: string;
  /** Fee and E-levy charged on top, when the message says so. */
  fee?: number;
  /** The E-levy part of `fee`. */
  levy?: number;
  /** The message says it's a yearly plan (receipts do; one charge alone can't show it). */
  yearly?: boolean;
};

export type Subscription = {
  id: string;
  brand: string; // slug in the brand registry
  name: string;
  amount: number;
  cycle: Cycle;
  nextCharge: string; // ISO date
  source: PaymentSource;
  sourceLabel: string;
  category: 'streaming' | 'internet' | 'ai-work' | 'health' | 'music' | 'cloud' | 'other';
  /** First charge we know of (from the SMS), or the day it was added by hand. */
  since?: string;
  /** Charges read from your payment SMS, oldest first. Absent for plans added by hand. */
  charges?: Payment[];
};

/** One charge as it appeared in a payment SMS. */
export type Payment = { date: string; amount: number };

export type Detection = {
  merchant: string;
  amount: number;
  cycle: Cycle;
  lastCharge: string;
  nextCharge: string;
  occurrences: number;
  confidence: 'very-likely' | 'likely' | 'check';
  source: PaymentSource;
  /** The charges it was found from, oldest first. */
  charges: Payment[];
  /** The currency it's charged in (dollar plans are converted when they're saved). */
  currency?: string;
};
