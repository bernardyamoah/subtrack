/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { recentRise } from '../history.ts';
import { trialLeft } from '../trials.ts';
import type { Subscription } from '../types.ts';

const sub = (o: Partial<Subscription>): Subscription => ({ id: 'x', brand: 'x', name: 'X', amount: 100, cycle: 'monthly', nextCharge: '2026-12-20', source: 'ecobank', sourceLabel: 'Ecobank card', category: 'streaming', ...o });

test('trial left: days and share of the trial still to run', () => {
  assert.deepEqual(trialLeft(sub({ since: '2026-12-01', trialEnds: '2026-12-31' }), '2026-12-11'), { days: 20, frac: 20 / 30 });
  assert.deepEqual(trialLeft(sub({ since: '2026-12-11', trialEnds: '2026-12-18' }), '2026-12-11'), { days: 7, frac: 1 });
  assert.deepEqual(trialLeft(sub({ trialEnds: '2026-12-14' }), '2026-12-11'), { days: 3, frac: 1 }); // start unknown: full
  assert.deepEqual(trialLeft(sub({ since: '2026-12-01', trialEnds: '2026-12-11' }), '2026-12-11'), { days: 0, frac: 0 });
  assert.equal(trialLeft(sub({ trialEnds: '2026-12-10' }), '2026-12-11'), null);
  assert.equal(trialLeft(sub({}), '2026-12-11'), null);
});

test('recent rise: the increase when it came in the last 60 days', () => {
  const charges = [
    { date: '2026-10-05', amount: 120 },
    { date: '2026-11-05', amount: 140 },
  ];
  assert.equal(recentRise(sub({ amount: 140, charges }), '2026-12-11'), 20);
  assert.equal(recentRise(sub({ amount: 140, charges }), '2027-02-11'), null); // too long ago
  assert.equal(recentRise(sub({}), '2026-12-11'), null);
});
