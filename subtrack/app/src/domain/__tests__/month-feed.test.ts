/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { feedDays, linkPlanPayments, mergedSpend, spentIn, monthFeed, spendByDay, spendTick } from '../month-feed.ts';
import type { Expense } from '../spending.ts';
import type { Subscription } from '../types.ts';
import { chargeHistory } from '../history.ts';
import { monthRing } from '../money.ts';

const sub = (id: string, cycle: Subscription['cycle'] = 'monthly'): Subscription => ({ id, brand: id, name: id, amount: 50, cycle, nextCharge: '2026-12-20', source: 'mtnmomo', sourceLabel: 'MoMo', category: 'other' });
const exp = (id: string, date: string, category: string, subId?: string): Expense => ({ id, date, amount: 10, category, name: id, source: 'mtnmomo', origin: 'sms', subId });

const netflix = sub('netflix');
const spotify = sub('spotify');
const ring = [
  { sub: netflix, day: 3, amount: 50, paid: true },
  { sub: spotify, day: 5, amount: 50, paid: true },
  { sub: netflix, day: 20, amount: 50, paid: false },
];
// Netflix's charge on the 3rd was logged on the 4th; Spotify's on the 5th wasn't.
const expenses = [exp('kfc', '2026-12-11', 'food'), exp('nf', '2026-12-04', 'subscriptions', 'netflix'), exp('ama', '2026-12-09', 'transfers')];
const feed = monthFeed('2026-12', ring, expenses);

test('a paid plan charge with a logged payment shows once, as the payment', () => {
  assert.deepEqual(feed.map((i) => i.key).sort(), ['e-ama', 'e-kfc', 'e-nf', 'p-netflix-2026-12-20', 'p-spotify-2026-12-05']);
  assert.equal(feed.find((i) => i.key === 'e-nf')?.kind, 'plan');
});

test('days: today, then upcoming soonest first, then past latest first', () => {
  assert.deepEqual(
    feedDays(feed, '2026-12-11').map((d) => d.date),
    ['2026-12-11', '2026-12-20', '2026-12-09', '2026-12-05', '2026-12-04'],
  );
});

test('a weekly charge a week from a logged one still shows', () => {
  const w = sub('gym', 'weekly');
  const f = monthFeed(
    '2026-12',
    [
      { sub: w, day: 1, amount: 50, paid: true },
      { sub: w, day: 8, amount: 50, paid: true },
    ],
    [exp('g', '2026-12-01', 'subscriptions', 'gym')],
  );
  assert.deepEqual(
    f.map((i) => i.key),
    ['e-g', 'p-gym-2026-12-08'],
  );
});

test('spend by day: sums each day of the month, ignores other months', () => {
  const list = [
    { date: '2026-12-09', amount: 300 },
    { date: '2026-12-09', amount: 63.5 },
    { date: '2026-12-11', amount: 96 },
    { date: '2026-11-30', amount: 40 },
  ];
  const days = spendByDay(list, '2026-12', 31);
  assert.equal(days.length, 31);
  assert.equal(days[8], 363.5);
  assert.equal(days[10], 96);
  assert.equal(
    days.reduce((n, d) => n + d, 0),
    459.5,
  );
});

test('spend tick: none for nothing, longer for more, capped at the biggest day', () => {
  assert.equal(spendTick(0, 100), 0);
  assert.equal(spendTick(100, 100), 32);
  assert.equal(spendTick(25, 100), 24);
  assert.ok(spendTick(10, 100) < spendTick(50, 100));
  assert.equal(spendTick(500, 100), 32);
});

test('mergedSpend counts a plan charge with a logged payment once, and keeps the rest', () => {
  const charges = [
    { sub: netflix, date: '2026-12-03', amount: 50 },
    { sub: spotify, date: '2026-12-05', amount: 50 },
  ];
  const all = mergedSpend(charges, expenses);
  // Netflix's charge on the 3rd is the payment logged on the 4th; Spotify's joins as a plan charge.
  assert.equal(all.length, expenses.length + 1);
  const added = all.find((e) => e.subId === 'spotify');
  assert.equal(added?.category, 'subscriptions');
  assert.equal(added?.amount, 50);
  assert.equal(all.filter((e) => e.subId === 'netflix').length, 1);
});

test('the phone data: Google One paid as "Google Google" counts once, and every screen spends GH₵ 1,364 in December', () => {
  const today = '2026-12-11';
  const mtn: Subscription = { id: 'mtn', brand: 'mtn', name: 'MTN Data', amount: 10, cycle: 'monthly', nextCharge: '2027-01-01', source: 'mtnmomo', sourceLabel: 'MoMo', category: 'other' };
  const google: Subscription = { id: 'g1', brand: 'googleone', name: 'Google One', amount: 700, cycle: 'yearly', nextCharge: '2027-12-04', source: 'mtnmomo', sourceLabel: 'MoMo', category: 'cloud' };
  const pay = (id: string, date: string, amount: number, category: string, extra: Partial<Expense> = {}): Expense => ({ id, date, amount, category, name: id, source: 'mtnmomo', origin: 'sms', ...extra });
  const logged = [
    pay('mtn-data', '2026-12-01', 10, 'subscriptions', { subId: 'mtn' }),
    pay('google', '2026-12-04', 700, 'transfers', { merchant: 'GOOGLE GOOGLE', name: 'Google Google' }),
    pay('ama', '2026-12-07', 197, 'transfers'),
    pay('melcom', '2026-12-09', 302, 'groceries'),
    pay('kfc', '2026-12-10', 135, 'eating-out'),
    pay('atm', '2026-12-10', 20, 'cash'),
  ];
  const subs = [mtn, google];
  // Unlinked, the Google One charge and its payment both count: Insights' old 2,064.
  assert.equal(spentIn('2026-12', today, subs, logged), 2064);
  const linked = linkPlanPayments(logged, subs, today);
  const g = linked.find((e) => e.id === 'google');
  assert.equal(g?.subId, 'g1');
  assert.equal(g?.category, 'subscriptions');
  // One figure for Home, Calendar, Spending and Insights.
  assert.equal(spentIn('2026-12', today, subs, linked), 1364);
  // Insights' month from the merged log agrees.
  const merged = mergedSpend(chargeHistory(subs, '2024-01-01', today), linked).filter((e) => e.date.startsWith('2026-12'));
  assert.equal(Math.round(merged.reduce((n, e) => n + e.amount, 0)), 1364);
  // A different amount, or a date far from the charge, isn't linked.
  assert.equal(linkPlanPayments([pay('x', '2026-12-04', 650, 'transfers', { name: 'Google Play' })], subs, today)[0].subId, undefined);
  assert.equal(linkPlanPayments([pay('y', '2026-11-20', 700, 'transfers', { name: 'Google' })], subs, today)[0].subId, undefined);
});

test('a MoMo transfer to a person is never a plan payment, whatever the source or amount', () => {
  const today = '2026-12-11';
  const mtn: Subscription = { id: 'mtn', brand: 'mtn', name: 'MTN Data', amount: 10, cycle: 'monthly', nextCharge: '2027-01-01', source: 'mtnmomo', sourceLabel: 'MoMo', category: 'other' };
  const google: Subscription = { id: 'g1', brand: 'googleone', name: 'Google One', amount: 700, cycle: 'yearly', nextCharge: '2027-12-04', source: 'mtnmomo', sourceLabel: 'MoMo', category: 'cloud' };
  const pay = (id: string, merchant: string, amount: number, date: string): Expense => ({ id, date, amount, category: 'transfers', merchant, name: merchant, source: 'mtnmomo', origin: 'sms' });
  const out = linkPlanPayments([pay('fati', 'FATI MUNIRU', 10, '2026-12-02'), pay('momo', 'MTN MOMO', 10, '2026-12-01'), pay('ama', 'AMA GOOGLE', 700, '2026-12-04'), pay('g', 'GOOGLE GOOGLE', 700, '2026-12-04')], [mtn, google], today);
  assert.deepEqual(
    out.map((e) => e.subId),
    [undefined, undefined, undefined, 'g1'],
  );
  // A payment you filed yourself keeps your category; it still counts once with its plan.
  const mine = linkPlanPayments([{ ...pay('g2', 'GOOGLE GOOGLE', 700, '2026-12-04'), edited: true }], [google], today)[0];
  assert.equal(mine.subId, 'g1');
  assert.equal(mine.category, 'transfers');
});

test('a plan paid a day early is paid on the ring, spent once, and one row in the feed', () => {
  const today = '2026-12-11';
  const nf: Subscription = { id: 'nf', brand: 'netflix', name: 'Netflix', amount: 140, cycle: 'monthly', nextCharge: '2026-12-12', source: 'mtnmomo', sourceLabel: 'MoMo', category: 'streaming', since: '2026-12-01' };
  const linked: Expense[] = [{ id: 'nf-pay', date: '2026-12-11', amount: 140, category: 'subscriptions', name: 'Netflix', source: 'mtnmomo', origin: 'sms', subId: 'nf' }];
  const ring = monthRing([nf], today, linked);
  assert.equal(ring.left, 0);
  assert.equal(spentIn('2026-12', today, [nf], linked), 140);
  assert.equal(monthFeed('2026-12', ring.items, linked).length, 1);
});

test('a charge already paid by a linked payment a day off takes no second payment', () => {
  const today = '2026-12-11';
  const g: Subscription = { id: 'g1', brand: 'googleone', name: 'Google One', amount: 700, cycle: 'monthly', nextCharge: '2027-01-06', source: 'mtnmomo', sourceLabel: 'MoMo', category: 'cloud', since: '2026-11-01' };
  const base = { category: 'transfers', source: 'mtnmomo' as const, origin: 'sms' as const, amount: 700 };
  const out = linkPlanPayments(
    [
      { ...base, id: 'paid', date: '2026-12-05', name: 'Google One', subId: 'g1' },
      { ...base, id: 'loose', date: '2026-12-06', name: 'Google Google', merchant: 'GOOGLE GOOGLE' },
    ],
    [g],
    today,
  );
  assert.equal(out[1].subId, undefined);
});
