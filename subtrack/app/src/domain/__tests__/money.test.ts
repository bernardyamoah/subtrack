/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cedi, cediShort, parseTyped, setMasked, setShowDollars, shownAs } from '../money.ts';

test('amounts show in cedis by default', () => {
  setShowDollars(null);
  assert.equal(cedi(1863), 'GH₵ 1,863');
  assert.equal(cediShort(834), '₵834');
});

test('in dollars: converted at the rate, cents under $100', () => {
  setShowDollars(11.67);
  assert.equal(cedi(24), 'US$ 2.06');
  assert.equal(cedi(1863), 'US$ 160');
  assert.equal(cediShort(834), '$71.47');
  assert.equal(shownAs().prefix, 'US$ ');
  setShowDollars(null);
});

test('hidden amounts keep the currency but hide the figure', () => {
  setMasked(true);
  assert.equal(cedi(500), 'GH₵ ••••');
  setShowDollars(11.67);
  assert.equal(cediShort(500), '$••••');
  setShowDollars(null);
  setMasked(false);
});

test('small amounts keep their pesewas; whole and large amounts stay whole', () => {
  setShowDollars(null);
  assert.equal(cedi(0.5), 'GH₵ 0.50');
  assert.equal(cedi(12.5), 'GH₵ 12.50');
  assert.equal(cedi(45), 'GH₵ 45');
  assert.equal(cedi(1863.4), 'GH₵ 1,863');
});

test('a typed amount reads whichever decimal mark it uses', () => {
  assert.equal(parseTyped('12,5'), 12.5);
  assert.equal(parseTyped('1,250'), 1250);
  assert.equal(parseTyped('1.250,50'), 1250.5);
  assert.equal(parseTyped('12.50'), 12.5);
  assert.equal(parseTyped('1,250.50'), 1250.5);
  assert.equal(parseTyped('60'), 60);
  assert.ok(Number.isNaN(parseTyped('')));
});
