/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseSms } from '../sms-parser.ts';
import { idFor, legacyId } from '../spending.ts';
import { tagTexts } from '../text-tags.ts';

const at = '2026-10-22T09:15:00Z';
const plan = { sender: 'MobileMoney', body: 'Payment made for GHS 129.00 to APPLE.COM/BILL. Current Balance: GHS 873.20. Transaction ID: 61377412.', receivedAt: at };
const shop = { sender: 'Ecobank', body: 'Your card ending 4471 was debited GHS 140.00 at MELCOM SPINTEX on 05-OCT-26.', receivedAt: at };
const unlogged = { sender: 'Ecobank', body: 'Your card ending 4471 was debited GHS 55.00 at KFC OSU on 06-OCT-26.', receivedAt: at };
const noise = { sender: 'MobileMoney', body: 'Dial *170# to check your balance. Thank you.', receivedAt: at };

test('text tags: plan charge, logged spending (older id too), unlogged and non-payments are ignored', () => {
  const shopId = legacyId(idFor(parseSms(shop.sender, shop.body, shop.receivedAt)!));
  const expenses = [
    { id: idFor(parseSms(plan.sender, plan.body, plan.receivedAt)!), subId: 'apple-1', brand: 'apple', name: 'Apple' },
    { id: shopId, name: 'Melcom' },
  ];
  const tags = tagTexts([plan, shop, unlogged, noise], expenses);
  assert.deepEqual(
    tags.map((t) => t.tag),
    ['plan', 'spending', 'ignored', 'ignored'],
  );
  assert.equal(tags[0].entry?.brand, 'apple');
  assert.equal(tags[2].entry, undefined);
});
