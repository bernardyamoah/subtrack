/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hourLabel, remindLabel, remindOn, rulerStop } from '../reminder.ts';

const r = { on: true, daysBefore: 2 as const, hour: 8 as const, onTheDay: false };

test('fires the lead time before the charge, across a month boundary', () => {
  assert.equal(remindOn('2026-11-05', r), '2026-11-03');
  assert.equal(remindOn('2026-12-02', { daysBefore: 7 }), '2026-11-25');
  assert.equal(remindOn('2026-11-05', { daysBefore: 0 }), '2026-11-05');
});

test('labels', () => {
  assert.equal(remindLabel(r), '2 days before');
  assert.equal(remindLabel({ ...r, daysBefore: 1 }), '1 day before');
  assert.equal(remindLabel({ ...r, daysBefore: 7 }), '1 week before');
  assert.equal(remindLabel({ ...r, on: false }), 'Off');
  assert.equal(hourLabel(18), '6:00 pm');
});

test('ruler: a saved 3 days sits on the 2 days stop', () => {
  assert.equal(rulerStop(3), 2);
  assert.equal(rulerStop(7), 7);
  assert.equal(rulerStop(0), 0);
});
