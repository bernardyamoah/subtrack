/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { chargeHistory, priceRise } from '../history.ts';
import type { Subscription } from '../types.ts';

const sub = (o: Partial<Subscription>): Subscription => ({ id: 'x', brand: 'x', name: 'X', amount: 100, cycle: 'monthly', nextCharge: '2026-11-05', source: 'ecobank', sourceLabel: 'Ecobank card', category: 'streaming', ...o });

test('monthly plans charge on their renewal day, up to today, newest first', () => {
  const h = chargeHistory([sub({})], '2026-08-01', '2026-11-03');
  assert.deepEqual(
    h.map((c) => c.date),
    ['2026-10-05', '2026-09-05', '2026-08-05'],
  );
});

test('a charge due today counts; the 31st clamps to short months', () => {
  const h = chargeHistory([sub({ nextCharge: '2026-12-31' })], '2026-09-01', '2026-11-30');
  assert.deepEqual(
    h.map((c) => c.date),
    ['2026-11-30', '2026-10-31', '2026-09-30'],
  );
});

test('yearly plans charge once a year', () => {
  const h = chargeHistory([sub({ cycle: 'yearly', amount: 1320, nextCharge: '2027-03-02' })], '2025-01-01', '2026-11-03');
  assert.deepEqual(
    h.map((c) => c.date),
    ['2026-03-02', '2025-03-02'],
  );
});

test('real charges keep their amounts; the cycle fills in after the last one', () => {
  const charges = [
    { date: '2026-07-05', amount: 120 },
    { date: '2026-08-05', amount: 120 },
    { date: '2026-09-05', amount: 140 },
  ];
  const h = chargeHistory([sub({ amount: 140, since: '2026-07-05', charges })], '2026-01-01', '2026-11-03');
  assert.deepEqual(
    h.map((c) => [c.date, c.amount, c.rise]),
    [
      ['2026-10-05', 140, undefined], // after the last SMS we read: projected at the current price
      ['2026-09-05', 140, 20],
      ['2026-08-05', 120, undefined],
      ['2026-07-05', 120, undefined],
    ],
  );
});

test('a price rise is read from real charges, only while it is the current price', () => {
  const rose = sub({
    id: 'n',
    charges: [
      { date: '2026-08-05', amount: 120 },
      { date: '2026-09-05', amount: 140 },
      { date: '2026-10-05', amount: 140 },
    ],
  });
  assert.deepEqual(priceRise(rose), { id: 'n', from: 120, to: 140, sinceDate: '2026-09-05' });
  const fellBack = sub({
    charges: [
      { date: '2026-08-05', amount: 120 },
      { date: '2026-09-05', amount: 140 },
      { date: '2026-10-05', amount: 120 },
    ],
  });
  assert.equal(priceRise(fellBack), undefined);
  assert.equal(priceRise(sub({})), undefined); // added by hand: nothing to compare
});

test('no charges before a plan was first seen', () => {
  const h = chargeHistory([sub({ since: '2026-09-20' })], '2024-01-01', '2026-11-03');
  assert.deepEqual(
    h.map((c) => c.date),
    ['2026-10-05'],
  );
});
