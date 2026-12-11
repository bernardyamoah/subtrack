/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { planYear, shareArcs } from '../rings.ts';

test('shareArcs splits the turn by share, leaving the gap after each', () => {
  const arcs = shareArcs([3, 0, 1], 0.02);
  assert.deepEqual(arcs[0], { from: 0, to: 0.73 });
  assert.equal(arcs[1], null);
  assert.equal(arcs[2]!.from, 0.75);
  assert.ok(Math.abs(arcs[2]!.to - 0.98) < 1e-9);
});

test('shareArcs: one value is a full turn, nothing is no arcs', () => {
  assert.deepEqual(shareArcs([5], 0.02), [{ from: 0, to: 1 }]);
  assert.deepEqual(shareArcs([0, 0], 0.02), [null, null]);
});

test('planYear marks the months with a charge and ends on the next one', () => {
  const year = planYear(['2026-11-12', '2026-10-12', '2026-01-03', '2025-12-30'], '2026-12-12');
  assert.equal(year.length, 12);
  assert.equal(year[11], true); // Dec 2026, coming
  assert.equal(year[10], true); // Nov
  assert.equal(year[9], true); // Oct
  assert.equal(year[8], false); // Sep
  assert.equal(year[0], true); // Jan 2026
  assert.equal(year.filter(Boolean).length, 4); // Dec 2025 is outside the twelve
});
