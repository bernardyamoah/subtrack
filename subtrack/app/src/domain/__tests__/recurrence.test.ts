/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { activeKnown, detectSubscriptions } from '../recurrence.ts';
import type { Transaction } from '../types.ts';

const tx = (merchant: string, date: string, amount: number, source: Transaction['source'] = 'mtnmomo'): Transaction => ({
  merchant,
  date,
  amount,
  currency: 'GHS',
  source,
});

test('three steady monthly charges are very likely a subscription', () => {
  const [d] = detectSubscriptions([tx('NETFLIX', '2026-08-05', 120, 'ecobank'), tx('NETFLIX', '2026-09-05', 140, 'ecobank'), tx('NETFLIX', '2026-10-05', 140, 'ecobank')]);
  assert.equal(d.cycle, 'monthly');
  assert.equal(d.amount, 140); // latest price, after the rise
  assert.equal(d.nextCharge, '2026-11-05');
  assert.equal(d.confidence, 'very-likely');
});

test('two charges a month apart are likely', () => {
  const [d] = detectSubscriptions([tx('APPLE', '2026-09-22', 129), tx('APPLE', '2026-10-22', 129)]);
  assert.equal(d.confidence, 'likely');
  assert.equal(d.nextCharge, '2026-11-22');
});

test('a single charge is never a subscription', () => {
  assert.equal(detectSubscriptions([tx('KFC', '2026-10-01', 85)]).length, 0);
});

test('irregular spending is ignored', () => {
  const found = detectSubscriptions([tx('MELCOM', '2026-08-02', 300), tx('MELCOM', '2026-08-19', 45), tx('MELCOM', '2026-10-30', 120)]);
  assert.equal(found.length, 0);
});

test('yearly plans are recognised', () => {
  const [d] = detectSubscriptions([tx('CANVA', '2025-03-02', 1200, 'stanbic'), tx('CANVA', '2026-03-02', 1320, 'stanbic')]);
  assert.equal(d.cycle, 'yearly');
  assert.equal(d.nextCharge, '2027-03-02');
});

test('two plans behind one descriptor stay separate', () => {
  const found = detectSubscriptions([tx('APPLE', '2026-08-14', 15, 'absa'), tx('APPLE', '2026-09-14', 15, 'absa'), tx('APPLE', '2026-08-22', 129), tx('APPLE', '2026-09-22', 129)]);
  assert.deepEqual(
    found.map((d) => d.amount),
    [15, 129],
  );
});

test('month-end renewals clamp to the shorter month', () => {
  const [d] = detectSubscriptions([tx('GYM', '2026-11-30', 150), tx('GYM', '2026-12-31', 150)]);
  assert.equal(d.nextCharge, '2027-01-31');
});

test('active plans from known services are offered even without a clean repeat', () => {
  const known = (m: string) => ['CLAUDE', 'NETFLIX', 'SPOTIFY'].includes(m);
  const today = '2026-11-01';
  const pays = [
    tx('CLAUDE', '2026-10-21', 20), // one charge, last month: a new plan
    tx('NETFLIX', '2026-08-05', 140),
    tx('NETFLIX', '2026-10-05', 140), // skipped September: irregular
    tx('SPOTIFY', '2026-06-01', 60), // only long ago: not active
    tx('KOFI ADDO', '2026-10-30', 50), // not a service we know
  ];
  const found = activeKnown(pays, [], known, today);
  assert.deepEqual(
    found.map((d) => [d.merchant, d.cycle, d.occurrences, d.nextCharge]),
    [
      ['CLAUDE', 'monthly', 1, '2026-11-21'],
      ['NETFLIX', 'monthly', 2, '2026-11-05'],
    ],
  );
  // Ones the repeat detector already found aren't offered twice.
  assert.equal(activeKnown(pays, [{ ...found[1] }], known, today).some((d) => d.merchant === 'NETFLIX'), false);
});
