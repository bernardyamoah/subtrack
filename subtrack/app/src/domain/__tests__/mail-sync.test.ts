/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { afterPage, mailQuery, mergeMail } from '../mail-sync.ts';

const mail = (subject: string, receivedAt: string, from = 'Netflix <info@netflix.com>') => ({ from, subject, body: 'Amount GHS 140.00', receivedAt });

test('the first pass asks for everything; later checks ask only for mail since the last one, less two days', () => {
  assert.ok(!/newer_than|after:/.test(mailQuery(null)));
  const q = mailQuery('2026-11-02T10:00:00.000Z');
  const since = Number(q.match(/^after:(\d+)/)![1]);
  assert.equal(since, Math.floor(Date.parse('2026-10-31T10:00:00.000Z') / 1000));
});

test('the search takes in bank alerts, orders and what Gmail files under Purchases', () => {
  const q = mailQuery(null);
  for (const term of ['category:purchases', 'debited', 'purchase', '"order confirmation"']) assert.ok(q.includes(term), term);
});

test('no count cap and no time floor: merging keeps everything, once, oldest first', () => {
  const kept = Array.from({ length: 1200 }, (_, i) => mail(`Receipt ${i}`, new Date(Date.UTC(2021, 0, 1 + i, 9)).toISOString()));
  const fresh = [mail('Receipt 0', kept[0].receivedAt), mail('Renewal', '2026-11-01T08:00:00.000Z')];
  const out = mergeMail(kept, fresh);
  assert.equal(out.length, 1201);
  assert.equal(out[0].subject, 'Receipt 0');
  assert.equal(out[out.length - 1].subject, 'Renewal');
});

test('a pass resumes from its page token and is done when Gmail has no next page', () => {
  const start = { backlog: null, done: false, estimate: 0, looked: 0 };
  const p1 = afterPage(start, 'tok2', 3200, 500);
  assert.deepEqual(p1, { backlog: 'tok2', done: false, estimate: 3200, looked: 500 });
  const p2 = afterPage(p1, undefined, 3200, 410);
  assert.equal(p2.done, true);
  assert.equal(p2.backlog, null);
  assert.equal(p2.looked, 910);
});
