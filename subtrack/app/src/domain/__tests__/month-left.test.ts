/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { monthLeftSnapshot } from '../month-left.ts';
import { cedi, setMasked } from '../money.ts';
import type { Safe } from '../safe.ts';
import type { Subscription } from '../types.ts';

const sub = (id: string, nextCharge: string, amount: number, since?: string): Subscription => ({
  id,
  brand: id,
  name: id,
  amount,
  cycle: 'monthly',
  nextCharge,
  since,
  source: 'mtnmomo',
  sourceLabel: 'MoMo',
  category: 'other',
});
const safe = (left: number) => ({ left }) as Safe;

test('left, paid share, tomorrow and safe today', () => {
  const subs = [sub('Paid', '2027-01-05', 100, '2026-06-05'), sub('Spotify', '2026-12-12', 50), sub('Netflix', '2026-12-20', 50)];
  const s = monthLeftSnapshot(subs, '2026-12-11', safe(85));
  assert.equal(s.left, cedi(100));
  assert.equal(s.month, 'Dec');
  assert.equal(s.progress, 0.5);
  assert.deepEqual(s.tomorrow, { name: 'Spotify', amount: cedi(50), brand: 'Spotify' });
  assert.equal(s.safe, `Safe today ${cedi(85)}`);
});

test('nothing tracked: no progress, no tomorrow, no safe', () => {
  const s = monthLeftSnapshot([], '2026-12-11', null);
  assert.equal(s.progress, 0);
  assert.equal('tomorrow' in s, false);
  assert.equal('safe' in s, false);
});

test('last day of the month: tomorrow is in the next month; over today', () => {
  const s = monthLeftSnapshot([sub('Jan', '2027-01-01', 30)], '2026-12-31', safe(-4));
  assert.equal(s.tomorrow?.name, 'Jan');
  assert.equal(s.safe, 'Over today');
});

test('hidden amounts stay hidden', () => {
  setMasked(true);
  const s = monthLeftSnapshot([sub('a', '2026-12-12', 30)], '2026-12-11', safe(10));
  setMasked(false);
  assert.match(s.left, /••••/);
  assert.match(s.tomorrow!.amount, /••••/);
  assert.match(s.safe!, /••••/);
});
