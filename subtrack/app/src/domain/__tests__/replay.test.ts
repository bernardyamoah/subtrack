/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { shouldReplay } from '../replay.ts';

test('the entrance plays on a first mount, a new month and a return to the app on Home', () => {
  assert.equal(shouldReplay({ kind: 'mount', played: false }), true);
  assert.equal(shouldReplay({ kind: 'mount', played: true }), false);
  assert.equal(shouldReplay({ kind: 'month' }), true);
  assert.equal(shouldReplay({ kind: 'foreground', onHome: true }), true);
  assert.equal(shouldReplay({ kind: 'foreground', onHome: false }), false);
});

test('coming back to Home replays from another tab only', () => {
  assert.equal(shouldReplay({ kind: 'route', from: '/calendar', to: '/' }), true);
  assert.equal(shouldReplay({ kind: 'route', from: '/insights', to: '/' }), true);
  assert.equal(shouldReplay({ kind: 'route', from: '/settings', to: '/' }), true);
  // A pushed screen, a sheet over Home, or leaving Home: no replay.
  assert.equal(shouldReplay({ kind: 'route', from: '/sub/abc', to: '/' }), false);
  assert.equal(shouldReplay({ kind: 'route', from: '/add', to: '/' }), false);
  assert.equal(shouldReplay({ kind: 'route', from: '/', to: '/calendar' }), false);
  assert.equal(shouldReplay({ kind: 'route', from: null, to: '/' }), false);
});
