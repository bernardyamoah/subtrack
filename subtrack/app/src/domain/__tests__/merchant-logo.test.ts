/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { brandForMerchant, logoForMerchant } from '../../data/brands.ts';

test('spending merchants get their logo', () => {
  assert.equal(logoForMerchant('POS Google GearUP'), 'gearup');
  assert.equal(logoForMerchant('Google GearUP'), 'gearup');
  assert.equal(logoForMerchant('KFC Circle K2'), 'kfc');
  assert.equal(logoForMerchant('Melcom Mini'), 'melcom');
  assert.equal(logoForMerchant('Google Google'), 'googleone');
  assert.equal(logoForMerchant('Spotify'), 'spotify');
});

test('people and unknown shops get no logo', () => {
  assert.equal(logoForMerchant('Kwame Mensah'), undefined);
  assert.equal(logoForMerchant('Ama Serwaa'), undefined);
  assert.equal(logoForMerchant(''), undefined);
});

test('plan detection stays strict', () => {
  assert.equal(brandForMerchant('GOOGLE GEARUP'), undefined);
  assert.equal(brandForMerchant('KFC CIRCLE K2'), undefined);
});
