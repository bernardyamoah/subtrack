/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { mergeExpenses, notAlreadyLogged, type Expense } from '../spending.ts';
import type { Transaction } from '../types.ts';

const tx = (merchant: string, amount: number, date: string): Transaction => ({ merchant, amount, date, currency: 'GHS', source: 'gmail' });
const logged = (amount: number, date: string, source: Expense['source'] = 'ecobank'): Expense => ({ id: `${source}-${date}-${amount}`, date, amount, category: 'subscriptions', name: 'x', source, origin: 'sms' });

test('a receipt for a charge a text already logged is skipped; one the texts never saw stays', () => {
  const out = notAlreadyLogged([tx('NETFLIX', 140, '2026-10-05'), tx('NOTION', 118, '2026-10-06'), tx('SPOTIFY', 59, '2026-10-20')], [logged(140, '2026-10-04'), logged(59, '2026-10-25')]);
  assert.deepEqual(out.map((t) => t.merchant), ['NOTION', 'SPOTIFY']);
});

test('an earlier Gmail entry does not hide a new Gmail receipt for the same amount', () => {
  const out = notAlreadyLogged([tx('NOTION', 118, '2026-11-06')], [logged(118, '2026-11-06', 'gmail')]);
  assert.equal(out.length, 1);
});

test('payments on one day sort by their time, newest first; a dated-only one goes after them', () => {
  const e = (id: string, at?: string): Expense => ({ id, date: '2026-11-02', at, amount: 1, category: 'other', name: id, source: 'mtnmomo', origin: 'sms' });
  const out = mergeExpenses([], [e('a', '2026-11-02T08:05:00.000Z'), e('late'), e('b', '2026-11-02T13:30:00.000Z')], []);
  assert.deepEqual(out.map((x) => x.id), ['b', 'a', 'late']);
});
