/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { codeFor, countryForRegion, flagForCurrency, format, formatShort, oftenUsed, readNumber } from '../currency.ts';

test('Ghana is written exactly as before', () => {
  assert.equal(format(1863, 'GHS'), 'GH₵ 1,863');
  assert.equal(format(0.5, 'GHS'), 'GH₵ 0.50');
  assert.equal(format(45, 'GHS'), 'GH₵ 45');
  assert.equal(formatShort(834, 'GHS'), '₵834');
});

test('other currencies are written the way people there write them', () => {
  assert.equal(format(12.99, 'GBP'), '£12.99');
  assert.equal(format(1250, 'GBP'), '£1,250');
  assert.equal(format(12.99, 'EUR'), '12,99 €');
  assert.equal(format(4500, 'NGN'), '₦4,500');
  assert.equal(format(12.5, 'NGN'), '₦13');
  assert.equal(format(1200, 'KES'), 'KSh 1,200');
});

test('marks in messages map to currencies', () => {
  assert.equal(codeFor('GH₵'), 'GHS');
  assert.equal(codeFor('US$'), 'USD');
  assert.equal(codeFor('£'), 'GBP');
  assert.equal(codeFor('€'), 'EUR');
  assert.equal(codeFor('₦'), 'NGN');
  assert.equal(codeFor('KSh'), 'KES');
  assert.equal(codeFor('BTC'), null);
});

test('numbers read in either style', () => {
  assert.equal(readNumber('1,234.56'), 1234.56);
  assert.equal(readNumber('1.234,56'), 1234.56);
  assert.equal(readNumber('12,99'), 12.99);
  assert.equal(readNumber('1 234,56'), 1234.56);
  assert.equal(readNumber('1,234'), 1234);
});

test('the phone region picks the country; an unknown one falls back to Ghana', () => {
  assert.equal(countryForRegion('gb').currency, 'GBP');
  assert.equal(countryForRegion('FR').currency, 'EUR');
  assert.equal(countryForRegion('ZZ').code, 'GH');
});

test('often used currencies: most seen first, never home, filled from the list', () => {
  assert.deepEqual(oftenUsed(['USD', 'GBP', 'USD', 'GHS', undefined], 'GHS', 3), ['USD', 'GBP', 'EUR']);
  assert.deepEqual(oftenUsed([], 'GHS', 2), ['USD', 'GBP']);
});

test('each currency gets its country flag; shared CFA francs get none', () => {
  assert.equal(flagForCurrency('GHS'), 'GH');
  assert.equal(flagForCurrency('NGN'), 'NG');
  assert.equal(flagForCurrency('KES'), 'KE');
  assert.equal(flagForCurrency('GBP'), 'GB');
  assert.equal(flagForCurrency('EUR'), 'EU');
  assert.equal(flagForCurrency('USD'), 'US');
  assert.equal(flagForCurrency('XOF'), undefined);
});
