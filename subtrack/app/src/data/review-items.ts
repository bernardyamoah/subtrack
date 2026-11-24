import { brandColors, brandForMerchant, sourceLabels } from '@/data/brands';
import type { Sms } from '@/data/sample-sms';
import type { Pending } from '@/data/store';
import { homePer } from '@/data/fx';
import { parseSms } from '@/domain/sms-parser';
import type { Detection } from '@/domain/types';

// Detections the scan can't name for sure go to the Review inbox instead of being guessed
// or dropped: you see the message they came from and decide (Edit details lets you rename).

/** "SOME MERCHANT LTD" → "Some Merchant Ltd". */
const title = (merchant: string) => merchant.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase());

/** What a detection is called and filed under: the brand when we know it, else its statement name under Other. */
export function identify(d: Detection) {
  const b = brandForMerchant(d.merchant);
  if (b) return { brand: b.slug, name: b.name, category: b.category, band: brandColors[b.slug] ?? '#3A3A40' };
  // Apple bills iCloud, Apple TV+ and Music the same way: say so, and let you pick in Edit.
  if (d.merchant === 'APPLE') return { brand: 'apple', name: 'Apple subscription', category: 'other' as const, band: '#111111' };
  return { brand: 'custom', name: title(d.merchant), category: 'other' as const, band: '#3A3A40' };
}

/** A review card for a detection, with the latest message it came from as evidence. */
export function pendingFor(d: Detection, messages: Sms[]): Pending {
  const who = identify(d);
  const msg = [...messages].reverse().find((m) => {
    const tx = parseSms(m.sender, m.body, m.receivedAt);
    return tx?.merchant === d.merchant && tx.source === d.source;
  });
  // A plan in another currency is offered in the home one at today's rate (approximate), its charges too.
  const rate = d.currency ? (homePer(d.currency) ?? 0) : 1;
  const cedis = (n: number) => (rate ? Math.round(n * rate * 100) / 100 : n);
  return {
    id: `r-${d.merchant.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${d.source}`,
    ...who,
    amount: cedis(d.amount),
    cycle: d.cycle,
    nextCharge: d.nextCharge,
    source: d.source,
    sourceLabel: sourceLabels[d.source],
    seen: d.occurrences,
    confidence: d.confidence === 'very-likely' ? 'Very likely' : 'Likely',
    charges: d.charges.map((c) => ({ ...c, amount: cedis(c.amount) })),
    evidence: {
      from: msg ? `${msg.sender} · ${new Date(msg.receivedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}` : 'SMS',
      text: msg?.body ?? '',
    },
  };
}
