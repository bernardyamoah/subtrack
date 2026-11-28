/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cutList, namesOf, overlapTitle, yearlySaving } from '../cut-list.ts';
import type { Subscription } from '../types';

const plan = (id: string, name: string, category: Subscription['category'], amount: number, extra: Partial<Subscription> = {}): Subscription => ({ id, brand: id, name, amount, cycle: 'monthly', nextCharge: '2026-12-04', source: 'mtnmomo', sourceLabel: 'MTN MoMo', category, ...extra });

test('plans that do the same job are one overlap, with what keeping the cheapest saves', () => {
  const subs = [plan('netflix', 'Netflix', 'streaming', 140), plan('showmax', 'Showmax', 'streaming', 99), plan('prime', 'Prime Video', 'streaming', 70), plan('spotify', 'Spotify', 'music', 23), plan('mtn', 'MTN Data', 'internet', 150), plan('telecel', 'Telecel Broadband', 'internet', 299)];
  const cuts = cutList(subs, '2026-11-28');
  const o = cuts.filter((c) => c.kind === 'overlap');
  assert.equal(o.length, 1); // one music plan isn't an overlap; two internet plans aren't either
  const s = o[0] as Extract<(typeof cuts)[number], { kind: 'overlap' }>;
  assert.deepEqual(s.subs.map((x) => x.id), ['netflix', 'showmax', 'prime']);
  assert.equal(s.monthly, 309);
  assert.equal(s.yearly, 3708);
  assert.equal(s.upTo, 2868); // keep Prime (70): save 239 a month
  assert.equal(overlapTitle(s.category, 3), '3 streaming plans');
  assert.equal(namesOf(s.subs), 'Netflix, Showmax and Prime Video');
});

test('price rises and plans whose charges stopped coming', () => {
  const rise = plan('netflix', 'Netflix', 'streaming', 140, { charges: [{ date: '2026-09-04', amount: 120 }, { date: '2026-10-04', amount: 140 }, { date: '2026-11-04', amount: 140 }] });
  const quiet = plan('gym', 'Bodyworx Gym', 'health', 150, { charges: [{ date: '2026-08-20', amount: 150 }, { date: '2026-09-20', amount: 150 }] });
  const fine = plan('dstv', 'DStv', 'streaming', 420, { charges: [{ date: '2026-11-01', amount: 420 }] });
  const yearly = plan('icloud', 'iCloud', 'cloud', 300, { cycle: 'yearly', charges: [{ date: '2026-02-01', amount: 300 }] });
  const cuts = cutList([rise, quiet, fine, yearly], '2026-11-28');
  assert.deepEqual(cuts.map((c) => c.key), ['overlap-streaming', 'rise-netflix', 'quiet-gym']);
  assert.equal(yearlySaving(plan('x', 'X', 'other', 70)), 840);
  assert.equal(yearlySaving(plan('y', 'Y', 'other', 300, { cycle: 'yearly' })), 300);
  // Nothing to say: an empty list.
  assert.deepEqual(cutList([fine], '2026-11-28'), []);
});

test('in AI and work, only chat assistants overlap', () => {
  const subs = [plan('chatgpt', 'ChatGPT Plus', 'ai-work', 300), plan('claude', 'Claude Pro', 'ai-work', 300), plan('figma', 'Figma', 'ai-work', 200), plan('notion', 'Notion', 'ai-work', 150)];
  const [o] = cutList(subs, '2026-11-28');
  assert.equal(o.kind, 'overlap');
  assert.deepEqual(o.kind === 'overlap' && o.subs.map((s) => s.id), ['chatgpt', 'claude']);
  assert.equal(overlapTitle('ai-work', 2), '2 AI assistants');
  assert.deepEqual(cutList([plan('figma', 'Figma', 'ai-work', 200), plan('notion', 'Notion', 'ai-work', 150)], '2026-11-28'), []);
});
