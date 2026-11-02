/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nextAfter, ordered, stepLabel } from '../onboarding-flow.ts';

test('SMS: sms → use AI → scan, steps 1 and 2 of 2', () => {
  const c = ordered(['sms']);
  assert.equal(stepLabel(c, 'sms'), 'Step 1 of 2');
  assert.equal(stepLabel(c, 'ai'), 'Step 2 of 2');
  assert.deepEqual(nextAfter(c, [], 'sources'), { to: 'source', source: 'sms' });
  assert.deepEqual(nextAfter(c, ['sms'], 'sms'), { to: 'ai' });
  assert.deepEqual(nextAfter(c, ['sms'], 'ai'), { to: 'scan' });
});

test('AI already on: no AI step, straight to the scan', () => {
  const c = ordered(['sms']);
  assert.equal(stepLabel(c, 'sms', false), 'Step 1 of 1');
  assert.deepEqual(nextAfter(c, ['sms'], 'sms', false), { to: 'scan' });
});

test('nothing connected in the end: Home, no AI step, no scan', () => {
  assert.deepEqual(nextAfter(ordered(['sms']), [], 'sms'), { to: 'home' });
  assert.deepEqual(nextAfter(ordered([]), [], 'sources'), { to: 'home' });
});

test('texts and Gmail: sms → gmail → use AI → scan, steps 1 to 3 of 3', () => {
  const c = ordered(['gmail', 'sms']);
  assert.deepEqual(c, ['sms', 'gmail']);
  assert.equal(stepLabel(c, 'sms'), 'Step 1 of 3');
  assert.equal(stepLabel(c, 'gmail'), 'Step 2 of 3');
  assert.equal(stepLabel(c, 'ai'), 'Step 3 of 3');
  assert.deepEqual(nextAfter(c, ['sms'], 'sms'), { to: 'source', source: 'gmail' });
  assert.deepEqual(nextAfter(c, ['sms'], 'gmail'), { to: 'ai' });
  // Texts skipped, Gmail connected: still asked, then a scan.
  assert.deepEqual(nextAfter(c, ['gmail'], 'gmail'), { to: 'ai' });
  assert.deepEqual(nextAfter(c, ['gmail'], 'ai'), { to: 'scan' });
});

test('everything already set up: no source steps, only what is left', () => {
  // Texts allowed and Gmail connected before: neither is asked again.
  assert.deepEqual(nextAfter([], ['sms', 'gmail'], 'sources'), { to: 'ai' });
  assert.equal(stepLabel([], 'ai'), 'Step 1 of 1');
  // AI on too: straight to the scan.
  assert.deepEqual(nextAfter([], ['sms', 'gmail'], 'sources', false), { to: 'scan' });
  // Only Gmail done: the texts step, then AI.
  assert.deepEqual(nextAfter(['sms'], ['gmail'], 'sources'), { to: 'source', source: 'sms' });
  assert.deepEqual(nextAfter(['sms'], ['gmail'], 'sms'), { to: 'ai' });
});
