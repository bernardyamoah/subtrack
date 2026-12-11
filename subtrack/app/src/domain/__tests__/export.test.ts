/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { inRange, spendingCsv, toCsv, toJson } from '../export.ts';

test('export: CSV quotes cells with commas, JSON nests charges, no reminders', () => {
  const sub = { id: 'x', brand: 'x', name: 'Canva, Pro', amount: 1320, cycle: 'yearly' as const, nextCharge: '2027-03-02', source: 'stanbic' as const, sourceLabel: 'Stanbic card', category: 'ai-work' as const };
  const data = { subscriptions: [sub], history: { x: [{ date: '2026-03-02', amount: 1320 }] } };
  const csv = toCsv(data).split('\n');
  assert.equal(csv.length, 2);
  assert.equal(csv[1], '"Canva, Pro",1320,yearly,2027-03-02,Stanbic card,ai-work');
  assert.ok(!/reminder/i.test(toCsv(data) + toJson(data)));
  assert.equal(JSON.parse(toJson(data)).subscriptions[0].charges[0].amount, 1320);
});

test('export range: this year, the last 12 months up to today, or everything', () => {
  const today = '2026-12-11';
  assert.ok(inRange('2026-01-01', 'year', today));
  assert.ok(!inRange('2025-12-31', 'year', today));
  assert.ok(inRange('2025-12-12', '12m', today));
  assert.ok(!inRange('2025-12-11', '12m', today));
  assert.ok(!inRange('2026-12-12', '12m', today));
  assert.ok(inRange('2019-05-05', 'all', today));
});

test('the spending CSV keeps the full amount and adds your share when split', () => {
  const csv = spendingCsv(
    [
      { date: '2026-11-21', name: 'Melcom', amount: 71, charged: 142, share: 71, category: 'groceries', source: 'mtnmomo' },
      { date: '2026-11-21', name: 'Bolt', amount: 42, category: 'transport', source: 'mtnmomo' },
    ],
    (c) => c,
  ).split('\n');
  assert.equal(csv[0], 'Date,Paid to,Amount (GHS),Your share,Category,Paid from,Note');
  assert.equal(csv[1], '2026-11-21,Melcom,142,71,groceries,mtnmomo,');
  assert.equal(csv[2], '2026-11-21,Bolt,42,,transport,mtnmomo,');
});

test('the spending CSV shows a settled withdrawal at its counted amount', () => {
  const csv = spendingCsv([{ date: '2026-11-21', name: 'Cash', amount: 140, charged: 200, category: 'cash', source: 'mtnmomo' }], (c) => c).split('\n');
  assert.equal(csv[1], '2026-11-21,Cash,140,,cash,mtnmomo,');
});
