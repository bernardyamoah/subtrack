/// <reference types="node" />
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';

import { BANKS } from '../banks.ts';
import { normaliseMerchant } from '../sms-parser.ts';
import { categorise, couldBePlan } from '../spending.ts';
import { VENDORS, vendorFor } from '../vendors.ts';

const slug = (descriptor: string) => vendorFor(normaliseMerchant(descriptor))?.slug;

test('shops, food, fuel and bills get their own logo from how they appear on a payment', () => {
  assert.equal(slug('Temu'), 'temu'); // Stanbic: "… via POS Temu on 24/11/26"
  assert.equal(slug('MELCOM SPINTEX'), 'melcom');
  assert.equal(slug('SHOPRITE ACCRA MALL'), 'shoprite');
  assert.equal(slug('KFC ACCRA MALL'), 'kfc');
  assert.equal(slug('SHELL TEMA MOTORWAY'), 'shell');
  assert.equal(slug('GOIL KASOA'), 'goil');
  assert.equal(slug('ECG PREPAID'), 'ecg');
  assert.equal(slug('PAYPAL *STEAM GAMES'), 'paypal');
  assert.equal(slug('GOLLY EXPRESS'), 'golly');
  // An Amazon shop purchase is Amazon, not Prime Video.
  assert.equal(slug('AMAZON.COM*2K4AB'), 'amazon');
  assert.equal(slug('AMZN MKTP US'), 'amazon');
  assert.equal(normaliseMerchant('AMAZON PRIME VIDEO'), 'PRIMEVIDEO');
});

test('the specific name wins over the general one', () => {
  assert.equal(slug('UBER EATS'), 'ubereats');
  assert.equal(slug('UBER TRIP'), 'uber');
  assert.equal(slug('BOLT FOOD'), 'bolt');
  assert.equal(vendorFor('BOLT FOOD')?.category, 'eating-out');
  assert.equal(vendorFor('BOLT')?.category, 'transport');
  assert.equal(slug('TELECEL CASH'), 'telecelcash');
  assert.equal(slug('TELECEL'), 'telecel');
  assert.equal(slug('MTN MOMO'), 'mtnmomo');
  assert.equal(slug('MTN'), 'mtn');
  assert.equal(slug('AT MONEY'), 'atmoney');
});

test('broadband paid by card or MoMo shows the network it went to', () => {
  // Stanbic: "… via POS Telecel Ghana on 20/11/26"; MoMo: "Payment for GHS299.00 to FBB Installation".
  assert.equal(slug('Telecel Ghana'), 'telecel');
  assert.equal(slug('FBB Installation'), 'telecel');
  assert.equal(categorise('FBB INSTALLATION', {}), 'data');
});

test('names people type or read match too', () => {
  assert.equal(vendorFor('Melcom Spintex')?.slug, 'melcom');
  assert.equal(vendorFor("McDonald's")?.slug, 'mcdonalds');
  assert.equal(vendorFor("Domino's Pizza")?.slug, 'dominos');
  assert.equal(vendorFor('Booking.com')?.slug, 'booking');
});

test('memberships stay with the subscription table; near misses are not guessed', () => {
  assert.equal(vendorFor('UBER ONE'), undefined);
  assert.equal(vendorFor('BOLT PLUS'), undefined);
  assert.equal(vendorFor('SHELLY ADJEI'), undefined);
  assert.equal(vendorFor('BOOKING FEE'), undefined);
  assert.equal(vendorFor('AT HOME STORES'), undefined);
  assert.equal(vendorFor('KWAME MENSAH'), undefined);
});

test('a vendor with one obvious use files there; gateways and marketplaces do not', () => {
  assert.equal(categorise('MELCOM SPINTEX', {}), 'groceries');
  assert.equal(categorise('PIZZA HUT OSU', {}), 'eating-out');
  assert.equal(categorise('YANGO', {}), 'transport');
  assert.equal(categorise('TEMU', {}), 'to-sort');
  assert.equal(categorise('PAYSTACK', {}), 'to-sort');
  // Your own rule still comes first.
  assert.equal(categorise('MELCOM SPINTEX', { 'MELCOM SPINTEX': 'family' }), 'family');
  assert.equal(couldBePlan('KFC ACCRA MALL'), false);
});

test('game purchases and in-game top-ups file under Games, never as a plan', () => {
  assert.equal(slug('TOPUP LIVE'), 'topuplive');
  assert.equal(slug('ROBLOX CORPORATION'), 'roblox');
  assert.equal(slug('PUBG MOBILE UC'), 'pubgmobile');
  assert.equal(slug('STEAM GAMES'), 'steam');
  for (const m of ['TOPUP LIVE', 'CARRY1ST', 'STEAM GAMES', 'EPIC GAMES', 'FREE FIRE', 'MIDASBUY']) {
    assert.equal(categorise(m, {}), 'games', m);
    assert.equal(couldBePlan(m), false, m);
  }
});

test('banks and wallets anywhere get their logo', () => {
  const cases: [string, string][] = [
    ['EQUITY BANK KENYA', 'equity'],
    ['KCB', 'kcb'],
    ['I&M BANK', 'imbank'],
    ['CO-OPERATIVE BANK', 'coopbank'],
    ['CAPITEC', 'capitec'],
    ['STANDARD BANK', 'stanbic'],
    ['GTCO', 'gtbank'],
    ['OPAY', 'opay'],
    ['MONIEPOINT MFB', 'moniepoint'],
    ['MONZO', 'monzo'],
    ['BARCLAYS BANK', 'barclays'],
    ['U.S. BANK', 'usbank'],
    ['UNION BANK OF INDIA', 'unionbankindia'],
    ['CENTRAL BANK OF INDIA', 'centralbankindia'],
    ['BANK OF INDIA', 'bankofindia'],
    ['UNION BANK', 'unionbank'],
    ['BNP PARIBAS FORTIS', 'bnpfortis'],
    ['BNP PARIBAS', 'bnpparibas'],
    ['M-PESA', 'mpesa'],
  ];
  for (const [name, want] of cases) assert.equal(vendorFor(name)?.slug, want, name);
});

test('ordinary names that share a word with a bank are not guessed', () => {
  for (const name of ['LYDIA MENSAH', 'CITI FM', 'LLOYDS PHARMACY', 'FORTIS HOSPITAL', 'EQUITY INSURANCE', 'WAVE SALON', 'CHASE MENSAH', 'BOB MARLEY', 'DISCOVERY HEALTH', 'NATIONWIDE INSURANCE', 'FEDERAL EXPRESS', 'STERLING PHARMACY']) {
    assert.equal(vendorFor(name), undefined, name);
  }
});

test('every vendor, bank and wallet in the glossary has its logo on disk', () => {
  for (const v of [...VENDORS, ...BANKS]) assert.ok(existsSync(new URL(`../../../assets/brands/${v.slug}.png`, import.meta.url)), `${v.slug}.png`);
});
