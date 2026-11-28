/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { planReminders } from '../reminder-plan.ts';

const netflix = { id: 'n', brand: 'netflix', name: 'Netflix', amount: 140, cycle: 'monthly', nextCharge: '2026-11-05', source: 'ecobank', sourceLabel: 'Ecobank card', category: 'streaming' } as never;
const money = (n: number) => `GH₵ ${n}`;
const now = new Date(2026, 10, 1, 9);

test('2 days before at 8am: says who, when, how much and from where', () => {
  const [r, ...rest] = planReminders([netflix], () => ({ on: true, daysBefore: 2, hour: 8, onTheDay: false }), now, money);
  assert.equal(rest.length, 0);
  assert.equal(r.title, 'Netflix charges in 2 days');
  assert.equal(r.body, 'GH₵ 140 leaves Ecobank card on Thu 5 Nov.');
  assert.deepEqual(r.at, new Date(2026, 10, 3, 8));
});

test('"also on the day" adds a second nudge on the charge day', () => {
  const rs = planReminders([netflix], () => ({ on: true, daysBefore: 1, hour: 18, onTheDay: true }), now, money);
  assert.deepEqual(
    rs.map((r) => r.title),
    ['Netflix charges tomorrow', 'Netflix charges today'],
  );
});

test('reminder off, or a time already passed: nothing scheduled', () => {
  assert.equal(planReminders([netflix], () => ({ on: false, daysBefore: 2, hour: 8, onTheDay: false }), now, money).length, 0);
  assert.equal(planReminders([netflix], () => ({ on: true, daysBefore: 7, hour: 8, onTheDay: false }), now, money).length, 0);
});

test('a free trial gets one nudge the day before it ends, even with the plan reminder off', () => {
  const trial = { ...(netflix as object), trialEnds: '2026-11-05' } as never;
  const [r, ...rest] = planReminders([trial], () => ({ on: false, daysBefore: 2, hour: 8, onTheDay: true }), now, money);
  assert.equal(rest.length, 0);
  assert.equal(r.title, 'Netflix trial ends tomorrow');
  assert.match(r.body, /^Then .+ a month from /);
  // Trial reminders off in Settings: the plan's own reminder applies.
  assert.equal(planReminders([trial], () => ({ on: false, daysBefore: 2, hour: 8, onTheDay: false }), now, money, false).length, 0);
  // Once the trial is over (the next charge moved on), it's an ordinary plan again.
  assert.match(planReminders([{ ...(trial as object), trialEnds: '2000-01-01' } as never], () => ({ on: true, daysBefore: 2, hour: 8, onTheDay: false }), now, money)[0].title, /charges in 2 days/);
});
