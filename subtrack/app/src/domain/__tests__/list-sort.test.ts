/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { sortRows } from '../list-sort.ts';

const rows = [
  { id: 'a', date: '2026-12-04', at: '2026-12-04T09:00', amount: 10 },
  { id: 'b', date: '2026-12-09', amount: 300 },
  { id: 'c', date: '2026-12-04', at: '2026-12-04T18:30', amount: 50 },
  { id: 'd', date: '2026-12-01', at: '2026-12-01T12:00', amount: 120 },
];
const ids = (g: { date: string | null; items: { id: string }[] }[]) => g.map((d) => [d.date, d.items.map((r) => r.id).join('')]);

test('newest first: latest day first, later time first within a day', () => {
  assert.deepEqual(ids(sortRows(rows, 'newest', (r) => r)), [
    ['2026-12-09', 'b'],
    ['2026-12-04', 'ca'],
    ['2026-12-01', 'd'],
  ]);
});

test('oldest first: earliest day first, earlier time first within a day', () => {
  assert.deepEqual(ids(sortRows(rows, 'oldest', (r) => r)), [
    ['2026-12-01', 'd'],
    ['2026-12-04', 'ac'],
    ['2026-12-09', 'b'],
  ]);
});

test('biggest first: one flat group by amount, and nothing in gives nothing out', () => {
  assert.deepEqual(ids(sortRows(rows, 'biggest', (r) => r)), [[null, 'bdca']]);
  assert.deepEqual(
    sortRows([], 'newest', (r: (typeof rows)[number]) => r),
    [],
  );
});
