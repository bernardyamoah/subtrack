// A believable inbox for the scan demo: three months of Bernard's charges in the
// formats his senders use, plus noise the parser must ignore. Generated, not real.
import { subscriptions } from '@/data/mock';
import type { PaymentSource } from '@/domain/types';

export type Sms = { sender: string; body: string; receivedAt: string };

const senders: Record<PaymentSource, string> = {
  mtnmomo: 'MobileMoney',
  telecelcash: 'T-CASH',
  atmoney: 'AT Money',
  ecobank: 'Ecobank',
  gcb: 'GCB',
  stanbic: 'Stanbic',
  absa: 'Absa',
  fidelity: 'Fidelity',
  calbank: 'CalBank',
  stanchart: 'Stanchart',
  mpesa: 'MPESA',
  airtelmoney: 'AirtelMoney',
  orangemoney: 'OrangeMoney',
  moovmoney: 'MoovMoney',
  tigopesa: 'MixxByYas',
  gtbank: 'GTBank',
  accessbank: 'AccessBank',
  zenith: 'ZenithBank',
  firstbank: 'FirstBank',
  uba: 'UBA',
  unionbank: 'UnionBank',
  hdfc: 'VM-HDFCBK',
  icici: 'AX-ICICIT-S',
  sbi: 'JD-SBIUPI',
  axis: 'AX-AXISBK-S',
  kotak: 'JD-KOTAKB-S',
  bob: 'VM-BOBTXN',
  pnb: 'VM-PNBSMS-S',
  canara: 'VK-CANBNK-S',
  idfc: 'JM-IDFCFB-S',
  yesbank: 'CP-YESBNK-S',
  indusind: 'AD-INDUSIND-S',
  paytm: 'VM-PAYTMB',
  phonepe: 'JD-PHONPE-S',
  gmail: 'Gmail',
};

// How each service shows up on a statement.
const descriptors: Record<string, string> = {
  dstv: 'MULTICHOICE GHANA',
  mtn: 'MTN DATA BUNDLE',
  boomplay: 'BOOMPLAY',
  netflix: 'NETFLIX.COM',
  youtube: 'GOOGLE *YOUTUBE PREMIUM',
  telecel: 'TELECEL BROADBAND',
  spotify: 'SPOTIFY P2F3A1',
  icloud: 'APPLE.COM/BILL',
  chatgpt: 'OPENAI *CHATGPT SUBSCR',
  appletv: 'APPLE.COM/BILL',
  enterprise: 'ENTERPRISE LIFE',
  prime: 'AMAZON PRIME VIDEO',
  gym: 'BODYWORX GYM',
  canva: 'CANVA',
};

const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const momo = new Set<PaymentSource>(['mtnmomo', 'telecelcash', 'atmoney']);

function message(source: PaymentSource, merchant: string, amount: number, date: string, i: number): Sms {
  const d = new Date(date + 'T08:30:00Z');
  const amt = amount.toLocaleString('en-GH', { minimumFractionDigits: 2 });
  const body = momo.has(source)
    ? `Payment made for GHS ${amt} to ${merchant}. Current Balance: GHS ${(900 + i * 37).toFixed(2)}. Transaction ID: ${61_000_000 + i * 7919}.`
    : `Your card ending 4471 was debited GHS ${amt} at ${merchant} on ${String(d.getUTCDate()).padStart(2, '0')}-${MON[d.getUTCMonth()]}-${String(d.getUTCFullYear()).slice(2)}.`;
  return { sender: senders[source], body, receivedAt: d.toISOString() };
}

export function sampleInbox(): Sms[] {
  const out: Sms[] = [];
  let i = 0;
  for (const s of subscriptions) {
    const day = s.nextCharge.slice(8);
    const dates = s.cycle === 'yearly' ? ['2025-03-02', '2026-03-02'] : ['2026-08', '2026-09', '2026-10'].map((m) => `${m}-${day}`);
    for (const date of dates) {
      // Netflix went up from ₵120 to ₵140 in September.
      const amount = s.id === 'netflix' && date < '2026-09' ? 120 : s.cycle === 'yearly' && date < '2026' ? 1200 : s.amount;
      out.push(message(s.source, descriptors[s.id], amount, date, i++));
    }
  }
  // Noise: credits, one-offs, codes and personal messages.
  out.push(
    { sender: 'MobileMoney', body: 'You have received GHS 200.00 from AMA MENSAH. Current Balance: GHS 1,104.00.', receivedAt: '2026-10-12T10:00:00Z' },
    message('mtnmomo', 'KFC ACCRA MALL', 85, '2026-10-17', i++),
    message('ecobank', 'MELCOM', 300, '2026-08-02', i++),
    message('ecobank', 'MELCOM', 45, '2026-08-19', i++),
    { sender: 'Ecobank', body: 'Your OTP is 482913. Do not share it with anyone.', receivedAt: '2026-10-20T09:00:00Z' },
    { sender: '+233241234567', body: 'Paid GHS 50 to Kofi for lunch, abeg send back', receivedAt: '2026-10-21T13:00:00Z' },
  );
  // Everyday spending for the spending log: shops, rides, bills, giving, and transfers to people.
  // MoMo messages carry their fee and E-levy, as real ones do.
  const spend = (merchant: string, amount: number, at: string, fee = 0) => {
    const tail = fee ? ` Fee charged: GHS ${fee.toFixed(2)}. E-levy: GHS ${(amount * 0.01).toFixed(2)}.` : '';
    return { sender: 'MobileMoney', body: `Payment made for GHS ${amount.toFixed(2)} to ${merchant}. Current Balance: GHS ${(640 + i * 13).toFixed(2)}.${tail} Transaction ID: ${71_000_000 + i++ * 6131}.`, receivedAt: `${at}:00Z` };
  };
  out.push(
    spend('SHOPRITE ACCRA MALL', 186, '2026-10-03T16:12'),
    spend('BOLT', 42, '2026-10-03T19:40'),
    spend('KOFI MENSAH', 900, '2026-10-01T08:05', 2.5),
    spend('ECG PREPAID', 300, '2026-10-06T07:30', 1),
    spend('MAX MART', 140, '2026-10-11T12:20'),
    spend('CHURCH OF PENTECOST', 200, '2026-10-12T11:00'),
    spend('YANGO', 35, '2026-10-14T21:15'),
    spend('PAPAYE', 64, '2026-10-18T13:30'),
    spend('AMA OWUSU', 150, '2026-10-22T17:45', 1.5),
    spend('MTN AIRTIME', 20, '2026-10-25T09:10'),
    spend('ERNEST CHEMIST', 58, '2026-10-27T10:05'),
    spend('SHOPRITE ACCRA MALL', 212, '2026-10-31T15:50'),
    spend('BOLT', 27, '2026-11-01T08:20'),
    spend('KOFI MENSAH', 900, '2026-11-01T08:40', 2.5),
    spend('CHURCH OF PENTECOST', 200, '2026-11-01T11:30'),
    { sender: 'MobileMoney', body: 'Cash Out made for GHS 200.00 to AGENT KWAME VENTURES. Current Balance: GHS 80.00.', receivedAt: '2026-10-20T15:00:00Z' },
  );
  return out.sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
}
