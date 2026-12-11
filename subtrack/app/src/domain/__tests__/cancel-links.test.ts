/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { brandBySlug } from '../../data/brands.ts';
import { cancelLink, cancelLinkLabel, cancelLinks } from '../../data/cancel-links.ts';

test('every cancel link belongs to a real brand and is https (or the MTN text)', () => {
  for (const [slug, url] of Object.entries(cancelLinks)) {
    assert.ok(brandBySlug(slug), `${slug} is not a brand`);
    assert.ok(slug === 'mtn' ? url.startsWith('sms:') : url.startsWith('https://'), `${slug}: ${url}`);
  }
});

test('labels read as a domain or the text to send', () => {
  assert.equal(cancelLinkLabel(cancelLink('netflix')!), 'netflix.com');
  assert.equal(cancelLinkLabel(cancelLink('mtn')!), 'Text STOP to 138');
  assert.equal(cancelLink('nope'), undefined);
});
