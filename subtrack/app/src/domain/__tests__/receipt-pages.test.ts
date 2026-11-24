/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PAGE_BUDGET, pageFile, paginate, type ReceiptMeasure, type SectionMeasure } from '../receipt-pages.ts';

// A Till roll month: day parts (label 16, lines 32 apart by 6), the head with its rule, the column line, the end.
const day = (rows: number): SectionMeasure => ({ head: 16, gap: 6, rows: Array.from({ length: rows }, () => 32) });
const till = (sections: SectionMeasure[]): ReceiptMeasure => {
  const body = sections.reduce((n, s, i) => n + s.head + s.rows.reduce((a, b) => a + b, 0) + s.gap * s.rows.length + (i ? 14 : 0), 0);
  const head = 110;
  const cols = 26;
  const end = [120, 60, 120];
  return { kind: 'tillroll', single: 48 + 8 + 38 + head + cols + body + 300, head, cols, sections, end, stub: 0 };
};

test('a receipt that fits stays one image', () => {
  const pages = paginate(till([day(2), day(1)]));
  assert.equal(pages.length, 1);
  assert.equal(pages[0].count, 1);
  assert.deepEqual(pages[0].slices, [
    { section: 0, from: 0, to: 2 },
    { section: 1, from: 0, to: 1 },
  ]);
});

test('a long month splits into balanced pages within the budget', () => {
  const m = till([day(3), day(1), day(3), day(3), day(1), day(2), day(2), day(1), day(1), day(1), day(6)]);
  assert.ok(m.single > PAGE_BUDGET);
  const pages = paginate(m);
  assert.ok(pages.length >= Math.ceil(m.single / PAGE_BUDGET));
  for (const p of pages) {
    assert.ok(p.height <= PAGE_BUDGET, `page ${p.index + 1} is ${p.height}`);
    assert.ok(p.slices.length > 0, 'every page has rows');
  }
  assert.ok(pages[0].first && !pages[0].last);
  assert.ok(pages[pages.length - 1].last);
  // Every row lands on exactly one page, in order.
  const seen = pages.flatMap((p) => p.slices.flatMap((s) => Array.from({ length: s.to - s.from }, (_, i) => `${s.section}:${s.from + i}`)));
  assert.deepEqual(
    seen,
    m.sections.flatMap((s, si) => s.rows.map((_, r) => `${si}:${r}`)),
  );
  // About even: no page is under half the tallest.
  const hs = pages.map((p) => p.height);
  assert.ok(Math.min(...hs) > Math.max(...hs) / 2, hs.join(', '));
});

test('day boundaries are used when they can hold every page', () => {
  const pages = paginate(till([day(5), day(5), day(5), day(5), day(5)]));
  assert.ok(pages.length > 1);
  for (const p of pages) for (const s of p.slices) assert.equal(s.to - s.from, 5, 'no day is split');
});

test('a day too long for a page splits between rows and repeats its head', () => {
  const pages = paginate(till([day(30)]));
  assert.ok(pages.length > 1);
  for (const p of pages) {
    assert.equal(p.slices.length, 1);
    assert.equal(p.slices[0].section, 0);
    assert.ok(p.height <= PAGE_BUDGET);
  }
});

test('Statement pages count the foot and the stub', () => {
  const sections = Array.from({ length: 8 }, () => ({ head: 16, gap: 12, rows: [34, 34, 34] }));
  const m: ReceiptMeasure = { kind: 'statement', single: 1800, head: 70, cols: 41, sections, end: [200, 100], stub: 230 };
  const pages = paginate(m);
  assert.ok(pages.length >= 3);
  for (const p of pages) assert.ok(p.height <= PAGE_BUDGET);
});

test('a closing block too tall for the last page flows over at its pieces', () => {
  // By category and Paid from with many lines: 748 dp, more than a page can hold beside a row.
  const sections = [day(1), day(1), day(2), day(2), day(3), day(1), day(1), day(1), day(2), day(1), day(1), day(2), day(2), day(1), day(1), day(1), day(3), day(1), day(3), day(4)];
  const m: ReceiptMeasure = { kind: 'tillroll', single: 2877, head: 131, cols: 26, sections, end: [420, 170, 158], stub: 0 };
  const pages = paginate(m);
  assert.ok(pages.length > 1);
  for (const p of pages) assert.ok(p.height <= PAGE_BUDGET, `page ${p.index + 1} is ${p.height}`);
  const last = pages[pages.length - 1];
  assert.equal(last.end.to, 3);
  // Every closing piece is on exactly one page, in order.
  const pieces = pages.flatMap((p) => Array.from({ length: p.end.to - p.end.from }, (_, i) => p.end.from + i));
  assert.deepEqual(pieces, [0, 1, 2]);
});

test('a closing block that fits stays whole on the last page', () => {
  const pages = paginate(till([day(5), day(5), day(5), day(5), day(5)]));
  for (const p of pages.slice(0, -1)) assert.equal(p.end.to - p.end.from, 0);
  assert.deepEqual(pages[pages.length - 1].end, { from: 0, to: 3 });
});

test('page files are numbered so galleries sort them', () => {
  assert.equal(pageFile('subtrack-spending-2026-11.png', 0, 1), 'subtrack-spending-2026-11.png');
  assert.equal(pageFile('subtrack-spending-2026-11.png', 0, 3), 'subtrack-spending-2026-11-1.png');
  assert.equal(pageFile('subtrack-spending-2026-11.png', 2, 3), 'subtrack-spending-2026-11-3.png');
});
