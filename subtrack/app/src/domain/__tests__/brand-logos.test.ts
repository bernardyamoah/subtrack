/// <reference types="node" />
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import { brands } from '../../data/brands.ts';

// hasLogo is "the slug is a key of brandImages" (brand-images.ts needs Metro's require for the PNGs, so it's read as text).
const root = new URL('../../../', import.meta.url);
const registered = new Set([...readFileSync(new URL('src/data/brand-images.ts', root), 'utf8').matchAll(/^\s+(\w+): require\('@\/assets\/brands\/(\w+)\.png'\)/gm)].map((m) => m[1]));
const files = new Set(
  readdirSync(new URL('assets/brands/', root))
    .filter((f) => f.endsWith('.png'))
    .map((f) => f.slice(0, -4)),
);

test('every brand with a logo file has hasLogo true', () => {
  const missing = brands.filter((b) => files.has(b.slug) && !registered.has(b.slug)).map((b) => b.slug);
  assert.deepEqual(missing, []);
  assert.ok(registered.has('gearup'));
});

test('every logo file is registered', () => {
  // check.png sits in the folder but isn't a logo (nothing requires it).
  assert.deepEqual(
    [...files].filter((f) => !registered.has(f) && f !== 'check'),
    [],
  );
});
