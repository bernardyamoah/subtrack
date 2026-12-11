/// <reference types="node" />
// yearMonths: the Year of rings totals, past months from the charges made, the rest from each plan's cycle.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { monthRing } from '../money.ts';
import type { Subscription } from '../types.ts';
import { yearMonths } from '../year.ts';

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
const today = '2026-12-11';

test('the current month matches Home’s month ring', () => {
  const subs = [sub('w', '2026-12-15', 10, 'weekly', '2026-06-01'), sub('m', '2026-12-20', 50, 'monthly', '2026-01-01'), sub('n', '2027-01-03', 30, 'monthly', '2026-01-01')];
  assert.equal(yearMonths(subs, 2026, today)[11], monthRing(subs, today).total);
});

test('a monthly plan counts every month since it started', () => {
  const m = yearMonths([sub('m', '2026-12-20', 50, 'monthly', '2026-04-01')], 2026, today);
  assert.deepEqual(m, [0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 50]);
});

test('a weekly plan lands four or five times a month', () => {
  const m = yearMonths([sub('w', '2026-12-15', 10, 'weekly', '2026-01-01')], 2026, today);
  assert.ok(m.every((n) => n === 40 || n === 50));
  assert.equal(m[11], 50); // 1, 8, 15, 22, 29 Dec
});

test('a yearly plan only shows in its month', () => {
  const m = yearMonths([sub('y', '2027-03-05', 120, 'yearly', '2025-03-05')], 2026, today);
  assert.deepEqual(m, [0, 0, 120, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
});

test('since cuts the early months', () => {
  const m = yearMonths([sub('m', '2026-12-20', 50, 'monthly', '2026-09-15')], 2026, today);
  assert.deepEqual(m.slice(0, 9), [0, 0, 0, 0, 0, 0, 0, 0, 50]);
});

test('next year is projected from each next charge, the 31st clamped to short months', () => {
  const m = yearMonths([sub('m', '2027-01-31', 20, 'monthly'), sub('y', '2027-06-01', 100, 'yearly')], 2027, today);
  assert.deepEqual(m, [20, 20, 20, 20, 20, 120, 20, 20, 20, 20, 20, 20]);
});

test('a real charge logged today counts once, as on Home’s ring', () => {
  const subs = [{ ...sub('m', '2027-01-11', 50, 'monthly', '2026-01-11'), charges: [{ date: today, amount: 55 }] }];
  const m = yearMonths(subs, 2026, today);
  assert.equal(m[11], monthRing(subs, today).total);
  assert.equal(m[11], 55);
});

test('a charge due today with nothing logged counts once, as on Home’s ring', () => {
  const subs = [sub('m', today, 50, 'monthly', '2026-01-11')];
  const m = yearMonths(subs, 2026, today);
  assert.equal(m[11], monthRing(subs, today).total);
  assert.equal(m[11], 50);
});
