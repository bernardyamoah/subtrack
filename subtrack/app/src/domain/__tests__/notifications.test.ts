/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fromAlert, mergeAlerts, withoutTextTwins } from '../notifications.ts';
import { parseSms } from '../sms-parser.ts';

const momo = (text: string, at: string, title = 'MoMo') => ({ app: 'MTN MoMo', packageName: 'com.mtn.momo', title, text, postedAtMs: Date.parse(at) });

test('a MoMo app alert reads like a MobileMoney text and parses to the same payment', () => {
  const a = fromAlert(momo('Payment made for GHS 42.00 to BOLT. Current Balance: GHS 310.00. Transaction ID: 61000001.', '2026-11-02T08:20:00.000Z'));
  assert.ok(a);
  assert.equal(a.sender, 'MobileMoney');
  const tx = parseSms(a.sender, a.body, a.receivedAt);
  assert.ok(tx);
  assert.equal(tx.amount, 42);
  assert.equal(tx.merchant, 'BOLT');
  assert.equal(tx.source, 'mtnmomo');
});

test('alerts from other apps, or with nothing in them, are not kept', () => {
  assert.equal(fromAlert({ app: 'WhatsApp', packageName: 'com.whatsapp', title: 'Ama', text: 'Paid GHS 50 to Kofi', postedAtMs: 0 }), null);
  assert.equal(fromAlert(momo('   ', '2026-11-02T08:20:00.000Z')), null);
});

test('an alert for a payment the texts already carry is the same payment, not a second one', () => {
  const text = { sender: 'MobileMoney', body: 'Payment made for GHS 42.00 to BOLT. Current Balance: GHS 310.00. Transaction ID: 61000001.', receivedAt: '2026-11-02T08:19:30.000Z' };
  const twin = fromAlert(momo('Payment made for GHS 42.00 to BOLT. Current Balance: GHS 310.00.', '2026-11-02T08:20:10.000Z'))!;
  const other = fromAlert(momo('Payment made for GHS 85.00 to KFC ACCRA MALL. Current Balance: GHS 225.00.', '2026-11-02T13:00:00.000Z'))!;
  assert.deepEqual(withoutTextTwins([twin, other], [text]).map((a) => a.body.slice(0, 30)), [other.body.slice(0, 30)]);
  const all = mergeAlerts([text], [twin, other]);
  assert.equal(all.length, 2);
  assert.equal(all[0], text);
});
