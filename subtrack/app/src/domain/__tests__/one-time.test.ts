/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { linkPlanPayments, spentIn } from '../month-feed.ts';
import { heldAsOneTime, markFor, oneOffPayments, oneShot, planToPayments } from '../one-time.ts';
import type { Expense } from '../spending.ts';
import type { Subscription } from '../types.ts';

const today = '2026-12-11';
const pay = (id: string, date: string, amount: number, category: string, extra: Partial<Expense> = {}): Expense => ({ id, date, amount, category, name: id, source: 'mtnmomo', origin: 'sms', ...extra });

test('a one-off is not offered again until it truly repeats', () => {
  const card = { brand: 'gearup', name: 'GearUP Booster', amount: 15, charges: [{ date: '2026-12-05', amount: 15 }] };
  const marks = [markFor(card, today)];
  assert.equal(marks[0].date, '2026-12-05');
  assert.equal(heldAsOneTime(marks, card), true);
  // One more charge is still not a pattern; two more after the marked one are.
  assert.equal(heldAsOneTime(marks, { ...card, charges: [...card.charges, { date: '2027-01-05', amount: 15 }] }), true);
  assert.equal(heldAsOneTime(marks, { ...card, charges: [...card.charges, { date: '2027-01-05', amount: 15 }, { date: '2027-02-05', amount: 15 }] }), false);
  // Another price, or another service, isn't held.
  assert.equal(heldAsOneTime(marks, { ...card, amount: 60 }), false);
  assert.equal(heldAsOneTime(marks, { ...card, brand: 'netflix', name: 'Netflix' }), false);
  // No brand: the name decides.
  assert.equal(heldAsOneTime([markFor({ brand: 'custom', name: 'Ama Shop', amount: 40 }, today)], { brand: 'custom', name: 'ama shop ', amount: 40 }), true);
});

test('a Review card called one-time logs only what the log lacks', () => {
  const card = {
    id: 'gearup-x',
    brand: 'gearup',
    name: 'GearUP Booster',
    amount: 15,
    source: 'stanbic' as const,
    charges: [
      { date: '2026-12-05', amount: 15 },
      { date: '2026-11-05', amount: 15 },
    ],
  };
  const out = oneOffPayments(card, [pay('g', '2026-12-05', 15, 'subscriptions', { brand: 'gearup' }), pay('kfc', '2026-11-05', 15, 'eating-out')], today);
  assert.deepEqual(
    out.map((e) => [e.date, e.amount, e.category, e.source]),
    [['2026-11-05', 15, 'subscriptions', 'stanbic']],
  );
  // Another shop's payment of the same amount that day (other brand, other account) isn't this one.
  assert.equal(out[0].date, '2026-11-05');
  // Two charges on one day get two ids.
  const twice = oneOffPayments(
    {
      ...card,
      charges: [
        { date: '2026-12-05', amount: 15 },
        { date: '2026-12-05', amount: 15 },
      ],
    },
    [],
    today,
  );
  assert.notEqual(twice[0].id, twice[1].id);
  // The mark keeps what was charged, not an amount edited on the card.
  assert.equal(markFor({ ...card, amount: 20 }, today).amount, 15);
  // No charges on the card: its amount, today.
  assert.equal(oneOffPayments({ ...card, charges: undefined }, [], today)[0].date, today);
});

test('an undo runs once: a stale toast Undo after the header Undo and a Keep does nothing', () => {
  // Review's sequence, on a stand-in for the store: one-time, header Undo, Keep, then the old toast's Undo.
  let queue = ['card'];
  let plans = 0;
  queue = [];
  const revert = oneShot(() => queue.push('card'));
  assert.equal(revert(), true); // header Undo: the card is back
  queue = [];
  plans += 1; // Keep
  assert.equal(revert(), false); // the stale toast: nothing comes back
  assert.deepEqual([queue.length, plans], [0, 1]);
});

test('the phone data: turning a plan one-time leaves every total as it was', () => {
  const mtn: Subscription = { id: 'mtn', brand: 'mtn', name: 'MTN Data', amount: 10, cycle: 'monthly', nextCharge: '2027-01-01', source: 'mtnmomo', sourceLabel: 'MoMo', category: 'other' };
  const google: Subscription = { id: 'g1', brand: 'googleone', name: 'Google One', amount: 700, cycle: 'yearly', nextCharge: '2027-12-04', source: 'mtnmomo', sourceLabel: 'MoMo', category: 'cloud', since: '2026-12-04' };
  // A plan with one paid charge and no payment for it in the log.
  const nf: Subscription = {
    id: 'nf',
    brand: 'netflix',
    name: 'Netflix',
    amount: 140,
    cycle: 'monthly',
    nextCharge: '2027-01-02',
    source: 'mtnmomo',
    sourceLabel: 'MoMo',
    category: 'streaming',
    since: '2026-12-02',
    charges: [{ date: '2026-12-02', amount: 140 }],
  };
  const logged = [
    pay('mtn-data', '2026-12-01', 10, 'subscriptions', { subId: 'mtn' }),
    pay('google', '2026-12-04', 700, 'transfers', { merchant: 'GOOGLE GOOGLE', name: 'Google Google' }),
    pay('ama', '2026-12-07', 197, 'transfers'),
    pay('melcom', '2026-12-09', 302, 'groceries'),
    pay('kfc', '2026-12-10', 135, 'eating-out'),
    pay('atm', '2026-12-10', 20, 'cash'),
  ];
  const subs = [mtn, google, nf];
  const before = spentIn('2026-12', today, subs, linkPlanPayments(logged, subs, today));
  assert.equal(before, 1504);
  for (const gone of [google, nf]) {
    const { add, unlink } = planToPayments(gone, linkPlanPayments(logged, subs, today), today);
    // Google One's one charge (on the day it started) was paid by a logged payment: nothing new. Netflix's had none: one.
    assert.equal(add.length, gone === nf ? 1 : 0);
    const rest = subs.filter((s) => s !== gone);
    const after = [...logged.map((e) => (unlink.includes(e.id) ? { ...e, subId: undefined } : e)), ...add];
    assert.equal(spentIn('2026-12', today, rest, linkPlanPayments(after, rest, today)), before);
  }
});

test('only real charges become payments: projected renewals never happened', () => {
  const nf: Subscription = {
    id: 'nf',
    brand: 'netflix',
    name: 'Netflix',
    amount: 140,
    cycle: 'monthly',
    nextCharge: '2027-01-02',
    source: 'mtnmomo',
    sourceLabel: 'MoMo',
    category: 'streaming',
    since: '2026-10-02',
    charges: [{ date: '2026-10-02', amount: 140 }],
  };
  const { add } = planToPayments(nf, [], today);
  assert.deepEqual(
    add.map((e) => e.date),
    ['2026-10-02'],
  );
  // October keeps its charge; December's projected one goes.
  assert.equal(spentIn('2026-10', today, [], add), spentIn('2026-10', today, [nf], []));
  assert.equal(spentIn('2026-12', today, [nf], []) - spentIn('2026-12', today, [], add), 140);
  // Logged already: nothing new.
  assert.equal(planToPayments(nf, [pay('p', '2026-10-02', 140, 'subscriptions', { subId: 'nf' })], today).add.length, 0);
});
