/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rollCells, rollDir } from '../number-roll.ts';

const changed = (prev: string, next: string) => rollCells(prev, next).filter((c) => c.changed).map((c) => c.ch).join('');

test('rollCells lines characters up from the right', () => {
  assert.equal(changed('GH₵ 659', 'GH₵ 650'), '0');
  assert.equal(changed('GH₵ 59', 'GH₵ 260'), '260');
  assert.equal(changed('GH₵ 1,234', 'GH₵ 1,234'), '');
  // A shorter figure: the separator moves, everything to its left changes.
  assert.equal(changed('GH₵ 1,234', 'GH₵ 934'), '9');
  assert.deepEqual(rollCells('₵5', '₵15').map((c) => c.key), ['p0', 'n1', 'n0']);
  assert.equal(changed('12,99 €', '13,00 €'), '300');
  assert.equal(changed('GH₵ ••••', 'GH₵ 85'), '85');
});

test('rollDir reads the number, not the text', () => {
  assert.equal(rollDir('GH₵ 59', 'GH₵ 260'), 1);
  assert.equal(rollDir('GH₵ 1,000', 'GH₵ 999'), -1);
  assert.equal(rollDir('GH₵ 85', 'GH₵ 85'), 0);
  assert.equal(rollDir('−GH₵ 10', 'GH₵ 5'), 1);
  assert.equal(rollDir('12,99 €', '13,00 €'), 1);
});
