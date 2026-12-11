/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { arcAt, CENTRE_R, centreSlots, fitFont, planYear, shareArcs } from '../rings.ts';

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

test('arcAt: starts at the top, runs clockwise, gaps go to the nearest arc, off the band is -1', () => {
  const arcs = [
    { from: 0, to: 0.24 },
    { from: 0.26, to: 0.74 },
    { from: 0.76, to: 0.98 },
  ];
  const o = 100;
  const r = 80;
  const point = (turn: number, d = r) => [o + d * Math.sin(2 * Math.PI * turn), o - d * Math.cos(2 * Math.PI * turn)] as const;
  const hit = (turn: number, d = r) => arcAt(arcs, ...point(turn, d), o, r, 20);
  assert.equal(hit(0.01), 0); // just right of 12 o'clock
  assert.equal(hit(0.25 + 0.003), 1); // 3 o'clock, in the gap, nearer the second arc
  assert.equal(hit(0.5), 1); // 6 o'clock
  assert.equal(hit(0.8), 2); // left side is late in the turn: clockwise
  assert.equal(hit(0.985), 2); // gap before the top, nearer the last arc
  assert.equal(hit(0.995 + 0.004), 0); // nearer the first arc across 12 o'clock
  assert.equal(hit(0.5, r + 19), 1);
  assert.equal(hit(0.5, r + 21), -1);
  assert.equal(hit(0.5, 10), -1);
  assert.equal(arcAt([], o, o - r, o, r, 20), -1);
});

test('fitFont steps down for long figures and stops at the cap', () => {
  assert.equal(fitFont('GH₵ 950', 200, 44), 44);
  assert.equal(fitFont('GH₵ 1,250,000', 200, 44), 25);
  assert.equal(fitFont('x'.repeat(100), 200, 44), 14);
});

test('centreSlots: every slot stays inside the innermost tick with 8 clear', () => {
  const s = centreSlots();
  assert.equal(CENTRE_R, 88);
  assert.deepEqual([s.above, s.below, s.chipMid, s.textW, s.figureW, s.chipW], [41, 75, 61, 155, 171, 111]);
  // The farthest corner of each slot, measured from the dial's centre.
  const far = (x: number, y: number) => Math.hypot(x, y);
  assert.ok(far(s.textW / 2, s.above) <= CENTRE_R);
  assert.ok(far(s.figureW / 2, s.figure / 2) <= CENTRE_R);
  assert.ok(far(s.chipW / 2 - s.chip / 2, s.chipMid) + s.chip / 2 <= CENTRE_R);
});
