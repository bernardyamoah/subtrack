export type Cycle = 'weekly' | 'monthly' | 'yearly';

export type PaymentSource = 'mtnmomo' | 'telecelcash' | 'atmoney' | 'ecobank' | 'gcb' | 'stanbic' | 'absa' | 'fidelity' | 'calbank' | 'stanchart'
  // Beyond Ghana: wallets across Africa, then Nigerian banks.
  | 'mpesa' | 'airtelmoney' | 'orangemoney' | 'moovmoney' | 'tigopesa'
  | 'gtbank' | 'accessbank' | 'zenith' | 'firstbank' | 'uba' | 'unionbank'
  | 'hdfc' | 'icici' | 'sbi' | 'axis' | 'kotak' | 'bob' | 'pnb' | 'canara' | 'idfc' | 'yesbank' | 'indusind' | 'paytm' | 'phonepe'
  | 'gmail';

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

/**
 * Money given back: a shop's refund email, or a bank or wallet's refund or reversal text. It
 * cancels one earlier charge (see applyRefunds). `key` is the same however often it's read
 * (the order number, else the message's own time), so one refund never cancels two charges.
 */
export type Refund = {
  key: string;
  at: string; // when the message arrived (ISO datetime)
  /** The place it came from, when the message names it (normalised, e.g. "TOPUPLIVE"). */
  merchant?: string;
  /** How much came back, when the message says. */
  amount?: number;
  currency?: string;
  /** The account it went back to (texts); mail can't say. */
  source?: PaymentSource;
  /** A transaction reference in the text: the charge it reverses, when the bank names it. */
  ref?: string;
};

/**
 * A free trial an email told you about: the service, when it ends (the first charge), and what
 * it costs after, when the email says. `cancelled`: the email says you cancelled it.
 * `key` is the same for every email about one trial (the service and its end day).
 */
export type Trial = {
  key: string;
  at: string; // when the email arrived (ISO datetime)
  merchant: string;
  /** The day the trial ends and the plan first charges (ISO yyyy-mm-dd). */
  ends?: string;
  amount?: number;
  currency?: string;
  yearly?: boolean;
  cancelled?: boolean;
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
  /** On a free trial: the day it ends and the first charge comes (ISO yyyy-mm-dd). Before it, the plan is a trial. */
  trialEnds?: string;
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
