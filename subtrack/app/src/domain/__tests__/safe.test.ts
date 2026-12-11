/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dayParts, dueBefore, feeKinds, nextPayday, safeToSpend } from '../safe.ts';
import { latestBalances, parseBalance, parseSms } from '../sms-parser.ts';
import { counted, type Expense } from '../spending.ts';
import type { Subscription } from '../types.ts';

const sub = (id: string, amount: number, nextCharge: string, cycle: Subscription['cycle'] = 'monthly'): Subscription => ({ id, brand: id, name: id, amount, cycle, nextCharge, source: 'mtnmomo', sourceLabel: 'MTN MoMo', category: 'other' });
const spend = (id: string, amount: number, date: string, extra: Partial<Expense> = {}): Expense => ({ id, date, amount, category: 'groceries', name: id, source: 'mtnmomo', origin: 'sms', ...extra });

test('balances are read from payment texts, masked ones are not', () => {
  assert.deepEqual(parseBalance('MobileMoney', 'Payment made for GHS 25.00 to WAAKYE. Current Balance: GHS 1,590.50. Transaction ID: 7782.', '2026-11-13T13:05:00Z'), { source: 'mtnmomo', amount: 1590.5, at: '2026-11-13T13:05:00Z' });
  assert.equal(parseBalance('MobileMoney', 'Payment made for GHS 25.00 to WAAKYE. Current Balance: GHS •••.', '2026-11-13T13:05:00Z'), null);
  assert.equal(parseBalance('Ecobank', 'Your Acc XX12 Avail Bal: GHS 892.50', '2026-11-09T10:00:00Z')?.amount, 892.5);
  assert.equal(parseBalance('Kofi', 'Current Balance: GHS 50.00', '2026-11-09T10:00:00Z'), null);
  assert.deepEqual(
    latestBalances([
      { source: 'mtnmomo', amount: 10, at: '2026-11-01T00:00:00Z' },
      { source: 'mtnmomo', amount: 20, at: '2026-11-02T00:00:00Z' },
      { source: 'ecobank', amount: 5, at: '2026-10-01T00:00:00Z' },
    ]).map((b) => b.amount),
    [20, 5],
  );
});

test('the E-levy is kept apart from the fee it rides with', () => {
  const t = parseSms('MobileMoney', 'Payment made for GHS 500.00 to KOFI MENSAH. Current Balance: GHS 90.00. Fee charged: GHS 2.50 E-levy charged: GHS 5.00. Transaction ID: 77820011.', '2026-11-13T09:00:00Z');
  assert.equal(t?.fee, 7.5);
  assert.equal(t?.levy, 5);
});

test('payday: a day of the month, the last working day, or a weekday', () => {
  assert.equal(nextPayday({ every: 'monthly', day: 28 }, '2026-11-13'), '2026-11-28');
  assert.equal(nextPayday({ every: 'monthly', day: 28 }, '2026-11-28'), '2026-12-28');
  assert.equal(nextPayday({ every: 'monthly', day: 31 }, '2026-11-13'), '2026-11-30');
  // 31 Jan 2027 is a Sunday, so the 29th (Friday).
  assert.equal(nextPayday({ every: 'last-working' }, '2027-01-05'), '2027-01-29');
  // 13 Nov 2026 is a Friday: the next Friday is a week on.
  assert.equal(nextPayday({ every: 'weekly', weekday: 5 }, '2026-11-13'), '2026-11-20');
  assert.equal(nextPayday({ every: 'weekly', weekday: 1 }, '2026-11-13'), '2026-11-16');
});

test('plans due before payday, weekly ones each time, not one already paid today', () => {
  const due = dueBefore([sub('netflix', 140, '2026-11-14'), sub('gym', 50, '2026-11-13', 'weekly'), sub('dstv', 365, '2026-11-28'), sub('canva', 600, '2026-03-02', 'yearly')], '2026-11-13', '2026-11-28', new Set(['gym']));
  assert.deepEqual(
    due.map((d) => `${d.id} ${d.date}`),
    ['netflix 2026-11-14', 'gym 2026-11-20', 'gym 2026-11-27'],
  );
});

test("safe to spend: this morning's money, less what's due, shared over the days to payday", () => {
  const safe = safeToSpend({
    balances: [
      { source: 'mtnmomo', amount: 1590.5, at: '2026-11-13T13:05:00Z' },
      { source: 'ecobank', amount: 892.5, at: '2026-11-09T10:00:00Z' },
    ],
    subs: [sub('netflix', 140, '2026-11-14'), sub('dstv', 365, '2026-11-20'), sub('telecel', 250, '2026-11-25')],
    payday: { every: 'monthly', day: 28 },
    today: '2026-11-10',
    expenses: [],
  })!;
  assert.equal(safe.balance, 2483);
  assert.equal(safe.days, 18);
  assert.equal(safe.pool, 1728);
  assert.equal(safe.perDay, 96);
  assert.equal(safe.left, 96);
});

test("today's spending before the balance text is added back; spending after it isn't", () => {
  const safe = safeToSpend({
    balances: [{ source: 'mtnmomo', amount: 958, at: '2026-11-10T13:05:00Z' }],
    subs: [],
    payday: { every: 'monthly', day: 20 },
    today: '2026-11-10',
    expenses: [spend('bundle', 10, '2026-11-10', { at: '2026-11-10T07:52:00Z' }), spend('waakye', 32, '2026-11-10', { at: '2026-11-10T13:05:00Z' }), spend('bolt', 8, '2026-11-10', { at: '2026-11-10T19:40:00Z' })],
  })!;
  // 958 + 10 + 32 this morning, over 10 days.
  assert.equal(safe.perDay, 100);
  assert.equal(safe.spentToday, 50);
  assert.equal(safe.left, 50);
  assert.equal(safeToSpend({ balances: [], subs: [], payday: { every: 'monthly', day: 1 }, today: '2026-11-10', expenses: [] }), null);
});

test('a day splits into morning, afternoon and night', () => {
  const hour = (iso: string) => new Date(iso).getUTCHours();
  const parts = dayParts([spend('bolt', 6.5, '2026-11-13', { at: '2026-11-13T19:40:00Z' }), spend('bundle', 10, '2026-11-13', { at: '2026-11-13T07:52:00Z' }), spend('waakye', 25, '2026-11-13', { at: '2026-11-13T13:05:00Z' }), spend('cash', 5, '2026-11-13')], hour);
  assert.deepEqual(
    parts.map((p) => [p.part, p.items.map((e) => e.id).join(','), p.total]),
    [
      ['morning', 'bundle', 10],
      ['afternoon', 'waakye', 25],
      ['night', 'bolt', 6.5],
      ['untimed', 'cash', 5],
    ],
  );
});

test('fees by kind: E-levy, transfer fees, bank charges', () => {
  const kinds = feeKinds([spend('a-fee', 7.5, '2026-11-01', { levy: 5, category: 'fees' }), spend('b-fee', 1, '2026-11-02', { category: 'fees' }), spend('c', 2, '2026-11-03', { merchant: 'BANK FEE', category: 'fees' })]);
  assert.deepEqual(
    kinds.map((k) => [k.kind, k.amount, k.count]),
    [
      ['levy', 5],
      ['transfer', 3.5, 2],
      ['bank', 2, 1],
    ].map(([k, a, n]) => [k, a, n ?? 1]),
  );
});

test('Safe to spend counts a split payment as your share', () => {
  const balances = [{ source: 'mtnmomo' as const, amount: 1000, at: '2026-11-21T08:00:00Z' }];
  const args = { balances, subs: [], payday: { every: 'monthly' as const, day: 30 }, today: '2026-11-21' };
  const full = safeToSpend({ ...args, expenses: counted([spend('a', 100, '2026-11-21', { at: '2026-11-21T12:00:00Z' })]) })!;
  const split = safeToSpend({ ...args, expenses: counted([spend('a', 100, '2026-11-21', { at: '2026-11-21T12:00:00Z', share: 25 })]) })!;
  assert.equal(full.spentToday, 100);
  assert.equal(split.spentToday, 25);
  assert.equal(split.left, full.left + 75);
});

test('a split payment made before the balance text is added back in full: the morning money is the same', () => {
  const balances = [{ source: 'mtnmomo' as const, amount: 1000, at: '2026-11-21T12:00:00Z' }];
  const args = { balances, subs: [], payday: { every: 'monthly' as const, day: 30 }, today: '2026-11-21' };
  const one = [spend('a', 100, '2026-11-21', { at: '2026-11-21T12:00:00Z' })];
  const shared = [spend('a', 100, '2026-11-21', { at: '2026-11-21T12:00:00Z', share: 25 })];
  const full = safeToSpend({ ...args, expenses: counted(one), raw: one })!;
  const split = safeToSpend({ ...args, expenses: counted(shared), raw: shared })!;
  assert.equal(split.pool, full.pool);
  assert.equal(split.spentToday, 25);
  assert.equal(split.left, full.left + 75);
});

test('a cash withdrawal before the balance text is added back in full, even once the cash is logged', () => {
  const balances = [{ source: 'mtnmomo' as const, amount: 100, at: '2026-11-21T09:05:00Z' }];
  const args = { balances, subs: [], payday: { every: 'monthly' as const, day: 30 }, today: '2026-11-21' };
  const out = spend('w', 200, '2026-11-21', { at: '2026-11-21T09:00:00Z', category: 'cash' });
  const logged: Expense = { id: 'm', date: '2026-11-21', amount: 200, category: 'groceries', name: 'Market', source: 'cash', origin: 'manual' };
  const before = safeToSpend({ ...args, expenses: counted([out]), raw: [out] })!;
  const after = safeToSpend({ ...args, expenses: counted([out, logged]), raw: [out, logged] })!;
  // 100 now plus the 200 taken out this morning.
  assert.equal(before.pool, 300);
  assert.equal(after.pool, 300);
  assert.equal(after.spentToday, 200);
});
