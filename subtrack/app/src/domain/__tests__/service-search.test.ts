/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { asName, edits, searchServices } from '../service-search.ts';

const items = [
  { slug: 'netflix', name: 'Netflix', category: 'streaming', popular: true },
  { slug: 'showmax', name: 'Showmax', category: 'streaming' },
  { slug: 'shopify', name: 'Shopify', category: 'ai-work' },
  { slug: 'youtube', name: 'YouTube Premium', category: 'streaming', popular: true },
  { slug: 'youtubemusic', name: 'YouTube Music', category: 'music' },
  { slug: 'primevideo', name: 'Prime Video', category: 'streaming', popular: true },
  { slug: 'chatgpt', name: 'ChatGPT Plus', category: 'ai-work', popular: true },
  { slug: 'spotify', name: 'Spotify', category: 'music', popular: true },
  { slug: 'boomplay', name: 'Boomplay', category: 'music' },
  { slug: 'gym', name: 'Bodyworx Gym', category: 'health' },
  { slug: 'applemusic', name: 'Apple Music', category: 'music' },
];
const opts = {
  aliases: { youtube: ['yt'], youtubemusic: ['yt music'], primevideo: ['amazon prime', 'amazon'], chatgpt: ['gpt', 'openai'] },
  categoryWords: { music: ['music', 'songs'], streaming: ['streaming', 'tv'] },
};
const names = (q: string) => searchServices(items, q, opts).hits.map((h) => h.item.slug);

test('the start of a name beats the inside of one', () => {
  assert.deepEqual(names('sho').slice(0, 2).sort(), ['shopify', 'showmax']);
  assert.ok(!names('sho').includes('netflix'));
  assert.equal(names('flix')[0], 'netflix');
});

test('aliases find what people call a service', () => {
  assert.equal(names('yt')[0], 'youtube');
  assert.equal(names('amazon prime')[0], 'primevideo');
  assert.equal(names('gpt')[0], 'chatgpt');
});

test('a category word lists its services', () => {
  const music = names('music');
  assert.ok(['spotify', 'boomplay', 'youtubemusic', 'applemusic'].every((s) => music.includes(s)));
  // A name that says "Music" ranks above the ones only filed under it.
  assert.ok(music.indexOf('applemusic') < music.indexOf('spotify'));
});

test('one letter off still finds it, for words of four letters or more', () => {
  assert.equal(names('spotfy')[0], 'spotify');
  assert.equal(names('nteflix')[0], 'netflix');
  assert.deepEqual(names('spo')[0], 'spotify');
  assert.deepEqual(names('xyz'), []);
});

test('the matched letters are marked for bold', () => {
  const hit = searchServices(items, 'max', opts).hits.find((h) => h.item.slug === 'showmax')!;
  assert.deepEqual(hit.mark, [4, 7]);
});

test('no match: did you mean looks at each word', () => {
  const r = searchServices(items, 'kwesi gym', opts);
  assert.deepEqual(r.hits, []);
  assert.deepEqual(r.near.map((i) => i.slug), ['gym']);
});

test('a typed name reads as a name', () => {
  assert.equal(asName('kwesi  gym '), 'Kwesi Gym');
  assert.equal(asName('MTN extra'), 'MTN Extra');
  assert.equal(edits('ab', 'ba'), 1);
});
