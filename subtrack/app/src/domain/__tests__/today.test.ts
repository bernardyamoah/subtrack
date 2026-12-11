/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rollForward, todayISO } from '../today.ts';

test('todayISO is the local calendar date', () => {
  assert.equal(todayISO(new Date(2026, 10, 3, 23, 30)), '2026-11-03');
});

test('a future or same-day renewal stays put', () => {
  assert.equal(rollForward('2026-11-05', 'monthly', '2026-11-03'), '2026-11-05');
  assert.equal(rollForward('2026-11-03', 'monthly', '2026-11-03'), '2026-11-03');
});

test('a passed monthly renewal moves to the next one, keeping its day', () => {
  assert.equal(rollForward('2026-09-05', 'monthly', '2026-11-03'), '2026-11-05');
  assert.equal(rollForward('2026-10-31', 'monthly', '2026-11-03'), '2026-11-30');
  assert.equal(rollForward('2026-10-31', 'monthly', '2026-12-01'), '2026-12-31');
});

test('yearly and weekly plans roll by their cycle', () => {
  assert.equal(rollForward('2025-03-02', 'yearly', '2026-11-03'), '2027-03-02');
  assert.equal(rollForward('2026-10-20', 'weekly', '2026-11-03'), '2026-11-03');
});

test('a renewal a week behind today moves to its next date, whatever the cycle', () => {
  // Google One yearly, last renewed 4 Dec, seen on 11 Dec: next is 4 Dec next year, never a date already gone.
  assert.equal(rollForward('2026-12-04', 'yearly', '2026-12-11'), '2027-12-04');
  assert.equal(rollForward('2026-12-04', 'monthly', '2026-12-11'), '2027-01-04');
  assert.equal(rollForward('2026-12-04', 'weekly', '2026-12-11'), '2026-12-11');
  assert.equal(rollForward('2024-02-29', 'yearly', '2026-12-11'), '2027-02-28');
});
