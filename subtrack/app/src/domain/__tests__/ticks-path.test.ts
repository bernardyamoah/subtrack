/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ticksPath } from '../rings.ts';

// Four ticks of a 4-tick dial, each from (k, 0) to (k, 10).
const s = [0, 1, 2, 3].flatMap((k) => [k, 0, k, 10, k]);
const segments = (d: string) => (d === 'M0 0' ? [] : d.split('M').filter(Boolean));

test('ticksPath draws the ticks whose middles fall in the range, whole', () => {
  assert.equal(ticksPath(s, 4, -1, 2, 1), 'M0 0L0 10M1 0L1 10M2 0L2 10M3 0L3 10');
  // Ticks 1 and 2: middles at 0.375 and 0.625.
  assert.equal(segments(ticksPath(s, 4, 0.25, 0.75, 1)).length, 2);
});

test('ticksPath grows the tick the edge is crossing, from its inner end', () => {
  // The edge halfway through tick 1 (which spans 0.25..0.5).
  assert.equal(ticksPath(s, 4, -1, 0.375, 1), 'M0 0L0 10M1 0L1 5');
  // `grow` shortens every tick alike.
  assert.equal(ticksPath(s, 4, -1, 1, 0.5), 'M0 0L0 5M1 0L1 5M2 0L2 5M3 0L3 5');
});

test('ticksPath is a bare move (draws nothing) when nothing is in range', () => {
  assert.equal(ticksPath(s, 4, -1, 0, 1), 'M0 0');
  assert.equal(ticksPath(s, 4, -1, 1, 0), 'M0 0');
});
