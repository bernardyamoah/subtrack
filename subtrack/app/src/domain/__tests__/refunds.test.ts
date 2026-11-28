/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { looksLikeRefund, parseEmail, parseRefund, type Email } from '../email-parser.ts';
import { parseRefundSms, parseSms } from '../sms-parser.ts';
import { applyRefunds, expensesFrom, notAlreadyLogged, type Expense } from '../spending.ts';
import type { Transaction } from '../types';

// A day of game top-ups, as they really came (names and numbers changed): two card charges by text,
// the bank's email for the first, and the shop's emails. The first order was refunded to the
// shop balance; a second order (paid from that balance) was refunded too; the last went through.
const stanbic = (usd: string, time: string, at: string) => ({ sender: 'Stanbic', body: `A reserved purchase of USD ${usd}, AccNr: XX0000 has been completed via  POS topuplive on 27/11/26 ${time}.Balance:GHS 4,000.00.Help:+ 233 302 000 000`, receivedAt: at });
const texts = [stanbic('8.46', '14:20:15', '2026-11-27T14:20:18Z'), stanbic('8.43', '17:31:44', '2026-11-27T17:31:47Z')];
const bankMail: Email = { from: 'stanbicbank.ealerts@stanbic.com', subject: 'Stanbic Bank Ghana', body: 'Dear CUSTOMER,\n\nA reserved purchase of USD 8.46,Account Number: XX0000 has been completed via POS topuplive on 27/11/26 14:20:15 .\n\nPlease contact the customer contact centre on + 233 302 000 000 for queries.', receivedAt: '2026-11-27T14:26:30Z' };
const toBalance: Email = { from: 'TOPUPLIVE <system@dm.topuplive.com>', subject: 'The order has been refunded to TOPUPlive Balance', body: 'Hi 000000,\nA refund for your order auto1a2b3c4d5e has been initiated. The funds will be credited back to your TOPUPlive Balance. Please log in to the platform to track the status of your refund.\nRefund Details:https://www.topuplive.com/balance/', receivedAt: '2026-11-27T15:48:07Z' };
const failed: Email = { from: 'TOPUPLIVE <system@dm.topuplive.com>', subject: 'Transaction Failed - Invalid Account ID', body: 'Dear 000000,\nYour recent Topuplive order auto9f8e7d6c5b was automatically refunded because of an invalid account ID.\nPlease ensure you enter the correct account ID when placing your order again.', receivedAt: '2026-11-27T17:28:49Z' };
const initiated: Email = { from: 'TOPUPLIVE <noreply@market.topuplive.com>', subject: 'Refund Initiated for Your Order', body: "Hi 000000 ,\nA refund for your order auto9f8e7d6c5b has been successfully processed. The funds are expected to be credited back to your account within 7 business days.\nWe've sent a coupon for 5% OFF (up to $3) to your TOPUPlive account, which you can use on your next top-up.", receivedAt: '2026-11-27T17:29:32Z' };
const confirmed: Email = { from: 'TOPUPLIVE <system@dm.topuplive.com>', subject: 'Order confirmed', body: 'Hi 【000000】,\nThank you for your purchase on TOPUP Live.\nWe are glad to inform you that your order [order id: auto0a1b2c3d4e] has been successfully [Completed].', receivedAt: '2026-11-27T17:32:36Z' };

const RATE = 15.5;
const fromTexts = () => expensesFrom(texts.map((t) => parseSms(t.sender, t.body, t.receivedAt)).filter((t): t is Transaction => t !== null), {}, RATE);
const counted = (list: Expense[]) => list.filter((e) => !e.refunded).map((e) => e.usd);

test('a refund email names the shop and the order; two emails about one order are one refund', () => {
  const a = parseRefund(toBalance);
  assert.equal(a?.merchant, 'TOPUPLIVE');
  assert.equal(a?.key, 'TOPUPLIVE|auto1a2b3c4d5e');
  assert.equal(parseRefund(failed)?.key, parseRefund(initiated)?.key);
  assert.equal(parseRefund(initiated)?.amount, undefined); // "5% OFF (up to $3)" is a coupon, not the refund
  // …and none of them is a charge.
  for (const e of [toBalance, failed, initiated, confirmed]) assert.equal(parseEmail(e), null, e.subject);
  assert.equal(parseRefund(confirmed), null);
  assert.equal(parseRefund(bankMail), null);
  assert.ok(looksLikeRefund(toBalance.subject) && looksLikeRefund(initiated.subject));
});

test('a refund email that says how much, and ones that only talk about refunds', () => {
  const back = parseRefund({ from: 'Spotify <no-reply@spotify.com>', subject: 'Your refund is on its way', body: 'Hi,\nWe refunded $5.99 to your card ending 0000.', receivedAt: '2026-09-28T10:00:00Z' });
  assert.deepEqual([back?.merchant, back?.amount, back?.currency], ['SPOTIFY', 5.99, 'USD']);
  const not = (subject: string, body: string) => assert.equal(parseRefund({ from: 'Shop <hello@shop.com>', subject, body, receivedAt: '2026-11-01T00:00:00Z' }), null, subject);
  not('Our refund policy has changed', 'We updated our refund policy. Refunds are processed within 7 days.');
  not('We received your refund request', 'Your refund request for order 12345 is being reviewed.');
  not('Refund declined', 'Your refund for order 12345 was declined.');
  assert.equal(looksLikeRefund('Our refund policy has changed'), false);
});

test("a dollar charge the bank both texts and emails is one entry", () => {
  const sms = fromTexts();
  const mail = [bankMail].map(parseEmail).filter((t): t is Transaction => t !== null);
  assert.equal(mail.length, 1);
  assert.deepEqual(notAlreadyLogged(mail, sms), []);
  // A cedi receipt of a different amount on the same day is still new.
  assert.equal(notAlreadyLogged([{ ...mail[0], currency: 'GHS', amount: 50 }], sms).length, 1);
});

test('each refund cancels the charge it gave back, once; the charge that went through stays', () => {
  const refunds = [toBalance, failed, initiated].map(parseRefund).filter((r) => r !== null);
  const once = applyRefunds(fromTexts(), refunds);
  // 8.46 went back to the shop balance. The second order was paid from that balance: no card charge before
  // its refund, so the 8.43 charge three minutes later isn't touched.
  assert.deepEqual(counted(once), [8.43]);
  assert.deepEqual(applyRefunds(once, refunds), once);
  // Read again with the next check's mail: nothing more is cancelled.
  assert.deepEqual(counted(applyRefunds(once, [...refunds, ...refunds])), [8.43]);
});

test("a refund from one shop never cancels another shop's charge, or your own entries", () => {
  const list: Expense[] = [
    { id: 'a', date: '2026-11-27', at: '2026-11-27T10:00:00Z', amount: 50, category: 'groceries', merchant: 'MELCOM SPINTEX', name: 'Melcom', source: 'stanbic', origin: 'sms' },
    { id: 'b', date: '2026-11-27', at: '2026-11-27T11:00:00Z', amount: 50, category: 'games', merchant: 'TOPUPLIVE', name: 'Topuplive', source: 'stanbic', origin: 'manual' },
  ];
  const r = parseRefund(toBalance)!;
  assert.deepEqual(applyRefunds(list, [r]), list);
  // Too long ago: a refund with no amount only reaches back two weeks.
  const old: Expense = { ...list[0], id: 'c', date: '2026-10-01', at: '2026-10-01T10:00:00Z', merchant: 'TOPUPLIVE' };
  assert.equal(applyRefunds([old], [r])[0].refunded, undefined);
});

test('a reversal text cancels the payment it reverses, on that account', () => {
  const body = 'Your payment of GHS 20.00 to KWIK SHOP has been reversed. Transaction Id: 55512345678. Your new balance is GHS 120.00.';
  assert.equal(parseSms('MobileMoney', body, '2026-11-20T12:00:00Z'), null);
  const r = parseRefundSms('MobileMoney', body, '2026-11-20T12:00:00Z');
  assert.deepEqual([r?.source, r?.amount, r?.currency, r?.merchant], ['mtnmomo', 20, 'GHS', 'KWIK SHOP']);
  const pay = (id: string, source: Expense['source'], merchant: string): Expense => ({ id, date: '2026-11-20', at: '2026-11-20T11:00:00Z', amount: 20, category: 'to-sort', merchant, name: merchant, source, origin: 'sms' });
  const list = [pay('card', 'stanbic', 'KWIK SHOP'), pay('momo', 'mtnmomo', 'KWIK SHOP'), pay('other', 'mtnmomo', 'AMA MENSAH')];
  assert.deepEqual(applyRefunds(list, [r!]).filter((e) => e.refunded).map((e) => e.id), ['momo']);
  // Asked for, or failed: nothing came back.
  assert.equal(parseRefundSms('MobileMoney', 'Your reversal request for GHS 20.00 has been received.', '2026-11-20T12:00:00Z'), null);
  assert.equal(parseRefundSms('MobileMoney', 'Reversal of GHS 20.00 failed.', '2026-11-20T12:00:00Z'), null);
});
