/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseReceipt } from '../receipt-parser.ts';

const known = ['Netflix', 'Spotify', 'Duolingo Super', 'Canva Pro', 'YouTube Premium'];

test('Duolingo receipt: every field, each with its source line', () => {
  const r = parseReceipt(
    `Duolingo
Receipt for your subscription
Super Duolingo · Individual
Billing date: 14 Oct 2026
Total charged: GHS 85.00 per month
Paid with Visa ending 4471
Next billing date: 14 Nov 2026`,
    known,
  );
  assert.equal(r.service?.value, 'Duolingo Super');
  assert.equal(r.amount?.value, 85);
  assert.equal(r.currency, 'GHS');
  assert.equal(r.cycle?.value, 'monthly');
  assert.equal(r.nextCharge?.value, '2026-11-14');
  assert.equal(r.card?.value, '4471');
  assert.equal(r.amount?.from, 'Total charged: GHS 85.00 per month');
});

test('yearly plans and USD totals', () => {
  const r = parseReceipt('Canva\nCanva Pro annual plan\nAmount paid: USD 119.99\nRenews on 2 Mar 2027', known);
  assert.equal(r.cycle?.value, 'yearly');
  assert.equal(r.currency, 'USD');
  assert.equal(r.amount?.value, 119.99);
  assert.equal(r.nextCharge?.value, '2027-03-02');
});

test('missing fields stay empty instead of guessed', () => {
  const r = parseReceipt('Thanks for shopping at Melcom\nTotal: GHS 45.00', known);
  assert.equal(r.service, undefined);
  assert.equal(r.cycle, undefined);
  assert.equal(r.amount?.value, 45);
});

test('matches a service whose name ends in a symbol (iCloud+, Apple TV+)', () => {
  const r = parseReceipt('iCloud+\nReceipt for your subscription\nTotal charged: GHS 15.00 per month', ['Netflix', 'iCloud+', 'Apple TV+']);
  assert.equal(r.service?.value, 'iCloud+');
  assert.equal(parseReceipt('Apple TV+ monthly\nTotal charged: GHS 129.00 per month', ['Apple TV+']).service?.value, 'Apple TV+');
  // …but not as part of a longer word
  assert.equal(parseReceipt('iCloudy weather\nTotal charged: GHS 5.00', ['iCloud+']).service, undefined);
});
