/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { chargeDays, leftAfter, monthRing, ringDayLabel, withoutPlan } from '../money.ts';
import type { Subscription } from '../types.ts';

const sub = (id: string, nextCharge: string, amount: number, cycle: Subscription['cycle'], since?: string): Subscription => ({
  id,
  brand: id,
  name: id,
  amount,
  cycle,
  nextCharge,
  since,
  source: 'mtnmomo',
  sourceLabel: 'MoMo',
  category: 'other',
});

test('weekly plan: two charges paid, three to come', () => {
  const ring = monthRing([sub('w', '2026-12-15', 10, 'weekly', '2026-06-01')], '2026-12-11');
  assert.deepEqual(
    ring.items.map((i) => [i.day, i.paid]),
    [
      [1, true],
      [8, true],
      [15, false],
      [22, false],
      [29, false],
    ],
  );
  assert.equal(ring.left, 30);
  assert.equal(ring.total, 50);
  assert.equal(ring.count, 1);
  assert.equal(ring.next?.day, 15);
});

test('yearly plan charged earlier this month and rolled to next year is paid', () => {
  const ring = monthRing([sub('y', '2027-12-05', 100, 'yearly', '2025-12-05')], '2026-12-11');
  assert.equal(ring.total, 100);
  assert.equal(ring.left, 0);
  assert.equal(ring.count, 1);
  assert.equal(ring.items[0].day, 5);
  assert.equal(ring.items[0].paid, true);
  assert.equal(ring.next, null);
});

test('a monthly plan added today that first charges next month is not in this month', () => {
  const ring = monthRing([sub('m', '2027-01-03', 20, 'monthly', '2026-12-11')], '2026-12-11');
  assert.equal(ring.total, 0);
  assert.equal(ring.items.length, 0);
});

test('a charge due today is unpaid and next', () => {
  const ring = monthRing([sub('t', '2026-12-11', 25, 'monthly', '2026-01-11'), sub('u', '2026-12-15', 5, 'monthly', '2026-01-15')], '2026-12-11');
  assert.equal(ring.next?.sub.id, 't');
  assert.equal(ring.next?.paid, false);
  assert.equal(ring.left, 30);
});

test('a 31st renewal lands on the 30th in a 30-day month', () => {
  // rollForward clamps a 31st plan to the 30th in November.
  const ring = monthRing([sub('a', '2026-11-30', 10, 'monthly', '2026-01-31')], '2026-11-10');
  assert.equal(ring.days, 30);
  assert.equal(ring.items[0].day, 30);
  assert.equal(ring.elapsedFrac, 9.5 / 30);
});

test('a real charge covers its cycle: no estimated charge a day later', () => {
  const m = { ...sub('r', '2027-01-03', 20, 'monthly', '2026-01-01'), charges: [{ date: '2026-12-02', amount: 20 }] };
  assert.equal(monthRing([m], '2026-12-11').total, 20);
});

test("a real charge early in the cycle keeps the next month's estimate", () => {
  const m = { ...sub('r', '2027-02-03', 20, 'monthly', '2026-01-01'), charges: [{ date: '2026-12-04', amount: 20 }] };
  const ring = monthRing([m], '2027-01-11');
  assert.deepEqual(
    ring.items.map((i) => [i.day, i.paid]),
    [[3, true]],
  );
  assert.equal(ring.total, 20);
});

// Today 2026-12-11: weekly ₵10 on the 15th, 22nd and 29th still to come; monthly ₵50 on the 20th.
const scrubSubs = () => [sub('w', '2026-12-15', 10, 'weekly', '2026-06-01'), sub('m', '2026-12-20', 50, 'monthly', '2026-01-20')];

test('scrubbing sums what falls due up to the day, weekly charges each time', () => {
  const ring = monthRing(scrubSubs(), '2026-12-11');
  assert.equal(ring.left, 80);
  assert.deepEqual(leftAfter(ring, 22), { left: 10, n: 3, sum: 70 }); // 15th, 20th, 22nd
  assert.deepEqual(leftAfter(ring, 31), { left: 0, n: 4, sum: 80 });
  assert.equal(ringDayLabel(ring, 18), 'Fri 18');
});

test('scrubbing to a day before any charge takes nothing off', () => {
  const ring = monthRing(scrubSubs(), '2026-12-11');
  assert.deepEqual(leftAfter(ring, 14), { left: 80, n: 0, sum: 0 });
});

test('cancelling a weekly plan removes every charge still to come; others stay', () => {
  const ring = monthRing(scrubSubs(), '2026-12-11');
  assert.equal(withoutPlan(ring, 'w'), 50);
  assert.equal(withoutPlan(ring, 'm'), 30);
  assert.equal(withoutPlan(ring, 'nope'), 80);
});

test('a charge logged today after nextCharge rolled on counts once, as paid', () => {
  const m = { ...sub('p', '2027-01-11', 20, 'monthly', '2026-01-11'), charges: [{ date: '2026-12-11', amount: 20 }] };
  const ring = monthRing([m], '2026-12-11');
  assert.deepEqual(
    ring.items.map((i) => [i.day, i.paid]),
    [[11, true]],
  );
  assert.equal(ring.total, 20);
  assert.equal(ring.left, 0);
  assert.equal(ring.next, null);
});

test('due today with nothing logged counts once, unpaid', () => {
  const ring = monthRing([sub('d', '2026-12-11', 20, 'monthly', '2026-01-11')], '2026-12-11');
  assert.deepEqual(
    ring.items.map((i) => [i.day, i.paid]),
    [[11, false]],
  );
  assert.equal(ring.total, 20);
  assert.equal(ring.left, 20);
});

test('logged today while nextCharge is still today counts once, as paid', () => {
  const m = { ...sub('l', '2026-12-11', 20, 'monthly', '2026-01-11'), charges: [{ date: '2026-12-11', amount: 20 }] };
  const ring = monthRing([m], '2026-12-11');
  assert.equal(ring.items.length, 1);
  assert.equal(ring.items[0].paid, true);
  assert.equal(ring.left, 0);
});

test('a plan added today with its next charge a cycle away has not charged this month', () => {
  assert.equal(monthRing([sub('n', '2027-01-11', 20, 'monthly', '2026-12-11')], '2026-12-11').total, 0);
});

test('no estimated charge during a free trial; the first is the day it ends', () => {
  // A weekly plan whose trial started on the 1st and ends on the 22nd: the cycle would put charges on the 1st, 8th and 15th.
  const t = { ...sub('t', '2026-12-22', 10, 'weekly', '2026-12-01'), trialEnds: '2026-12-22' };
  const ring = monthRing([t], '2026-12-18');
  assert.deepEqual(
    ring.items.map((i) => [i.day, i.paid]),
    [
      [22, false],
      [29, false],
    ],
  );
  assert.equal(ring.total, 20);
});

test('chargeDays: weekly every 7 days both ways from nextCharge, monthly once, yearly in its month', () => {
  assert.deepEqual(chargeDays(sub('w', '2026-12-15', 10, 'weekly'), 2026, 11), [1, 8, 15, 22, 29]);
  // Other months walk from the same anchor, matching monthRing's steps.
  assert.deepEqual(chargeDays(sub('w', '2026-12-15', 10, 'weekly'), 2027, 0), [5, 12, 19, 26]);
  assert.deepEqual(chargeDays(sub('w', '2026-12-15', 10, 'weekly'), 2026, 10), [3, 10, 17, 24]);
  assert.deepEqual(chargeDays(sub('m', '2026-12-31', 10, 'monthly'), 2027, 1), [28]);
  assert.deepEqual(chargeDays(sub('y', '2027-03-04', 10, 'yearly'), 2026, 11), []);
  assert.deepEqual(chargeDays(sub('y', '2027-03-04', 10, 'yearly'), 2027, 2), [4]);
  const ring = monthRing([sub('w', '2026-12-15', 10, 'weekly', '2026-06-01')], '2026-12-11');
  assert.deepEqual(chargeDays(sub('w', '2026-12-15', 10, 'weekly'), 2026, 11), ring.items.map((i) => i.day));
});
