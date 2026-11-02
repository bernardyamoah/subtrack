/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { brandForMerchant } from '../../data/brands.ts';
import { normaliseMerchant } from '../sms-parser.ts';

const slug = (descriptor: string) => brandForMerchant(normaliseMerchant(descriptor))?.slug;

test('statement descriptors map to the brand people recognise', () => {
  assert.equal(slug('NETFLIX.COM'), 'netflix');
  assert.equal(slug('MULTICHOICE GHANA'), 'dstv');
  assert.equal(slug('GOOGLE *YOUTUBE PREMIUM'), 'youtube');
  assert.equal(slug('OPENAI *CHATGPT SUBSCR'), 'chatgpt');
  assert.equal(slug('SPOTIFY P2F3A1'), 'spotify');
  assert.equal(slug('AMAZON PRIME VIDEO'), 'primevideo');
  assert.equal(slug('MTN DATA BUNDLE'), 'mtn');
  assert.equal(slug('TELECEL BROADBAND'), 'telecel');
  assert.equal(slug('BODYWORX GYM'), 'gym');
});

test('ambiguous and unknown merchants are not guessed', () => {
  assert.equal(slug('APPLE.COM/BILL'), undefined); // iCloud, Apple TV+ or Music
  assert.equal(slug('KFC ACCRA MALL'), undefined);
  assert.equal(slug('MTN'), undefined); // airtime, not a data plan
});
