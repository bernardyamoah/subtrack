/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { savedThisYear, type Cancelled } from '../saved.ts';

const gone = (cycle: Cancelled['cycle'], nextCharge: string, cancelledAt: string, amount = 10): Cancelled => ({
  id: `${cycle}-${cancelledAt}`,
  brand: 'x',
  name: 'x',
  amount,
  cycle,
  nextCharge,
  cancelledAt,
  source: 'mtnmomo',
  sourceLabel: 'MoMo',
  category: 'other',
});

test('monthly: each charge from the cancel day to today', () => {
  // Due 15 Sep, 15 Oct, 15 Nov; 15 Dec is still to come.
  assert.equal(savedThisYear([gone('monthly', '2026-09-15', '2026-09-01')], '2026-12-11'), 30);
  // A charge on today counts.
  assert.equal(savedThisYear([gone('monthly', '2026-09-15', '2026-09-01')], '2026-12-15'), 40);
});

test('weekly every 7 days, yearly once, summed', () => {
  // 3, 10 Dec.
  assert.equal(savedThisYear([gone('weekly', '2026-12-03', '2026-12-01', 5)], '2026-12-11'), 10);
  assert.equal(savedThisYear([gone('weekly', '2026-12-03', '2026-12-01', 5), gone('yearly', '2026-03-01', '2026-02-20', 100)], '2026-12-11'), 110);
});

test('cancelled today with nothing due yet saves nothing; last year and stale dates roll forward', () => {
  assert.equal(savedThisYear([gone('monthly', '2026-12-20', '2026-12-11')], '2026-12-11'), 0);
  assert.equal(savedThisYear([gone('monthly', '2025-11-15', '2025-11-10')], '2026-12-11'), 0);
  // A next charge already past on the cancel day starts from the first one on or after it.
  assert.equal(savedThisYear([gone('monthly', '2026-01-31', '2026-11-05')], '2026-12-11'), 10);
});
