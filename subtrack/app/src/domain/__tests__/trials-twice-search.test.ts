/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { looksLikeTrial, parseEmail, parseTrial, type Email } from '../email-parser.ts';
import { parseSms } from '../sms-parser.ts';
import { applyRefunds, chargeGroups, chargedTwice, expensesFrom, idFor, legacyId, matchesSearch, mergeExpenses, twiceLabel, type Expense } from '../spending.ts';
import { activeTrials, onTrial, trialDetection } from '../trials.ts';
import type { Transaction } from '../types';

// Trial emails as services send them (names and numbers changed).
const netflixStart: Email = {
  from: 'Netflix <info@account.netflix.com>',
  subject: 'Your free trial has started',
  body: "Welcome to Netflix!\nYour free trial ends on December 5, 2026.\nAfter your trial, you'll be charged GHS 75.00 per month unless you cancel.",
  receivedAt: '2026-11-27T10:00:00Z',
};
const playStart: Email = {
  from: 'Google Play <googleplay-noreply@google.com>',
  subject: 'Your free trial of Calm has started',
  body: "You've started a free trial.\nCalm Premium (Calm: Sleep & Meditation)\nYour subscription will start on Dec 4, 2026\nPrice: GHS 49.99/month",
  receivedAt: '2026-11-27T09:00:00Z',
};
const lengthOnly: Email = { from: 'Headspace <hello@headspace.com>', subject: 'Your 7-day free trial has started', body: 'Thanks for starting your 7-day free trial. Enjoy!', receivedAt: '2026-11-27T08:00:00Z' };

test('a trial email gives the service, the day it ends and the price after it', () => {
  const n = parseTrial(netflixStart);
  assert.deepEqual([n?.merchant, n?.ends, n?.amount, n?.currency], ['NETFLIX', '2026-12-05', 75, 'GHS']);
  const p = parseTrial(playStart);
  assert.deepEqual([p?.merchant, p?.ends, p?.amount, p?.currency], ['CALM', '2026-12-04', 49.99, 'GHS']);
  // Only its length: it ends that many days after the email.
  const h = parseTrial(lengthOnly);
  assert.deepEqual([h?.merchant, h?.ends, h?.amount], ['HEADSPACE', '2026-12-04', undefined]);
  // A trial starting isn't a charge, though it names a price.
  for (const e of [netflixStart, playStart, lengthOnly]) assert.equal(parseEmail(e), null, e.subject);
  assert.ok(looksLikeTrial(netflixStart.subject) && looksLikeTrial(playStart.subject));
});

test('adverts, receipts after a trial and cancellations', () => {
  const advert: Email = { from: 'Spotify <no-reply@spotify.com>', subject: 'Start your free trial today', body: 'Try 1 month of Premium free. Cancel anytime.', receivedAt: '2026-11-20T00:00:00Z' };
  assert.equal(parseTrial(advert), null);
  assert.equal(looksLikeTrial(advert.subject), false);
  // After the trial, the receipt is a charge, not a trial.
  const after: Email = { from: 'Netflix <info@account.netflix.com>', subject: 'Your Netflix receipt', body: "Your free trial has ended.\nAmount paid: GHS 75.00\nYour next payment is on January 5, 2027.", receivedAt: '2026-12-05T08:00:00Z' };
  assert.equal(parseTrial(after), null);
  assert.equal(parseEmail(after)?.amount, 75);
  const cancel = parseTrial({ from: 'Netflix <info@account.netflix.com>', subject: 'Your free trial has been cancelled', body: "You won't be charged.", receivedAt: '2026-11-29T10:00:00Z' });
  assert.equal(cancel?.cancelled, true);
});

test('one trial per service, still running, unless you cancelled it after', () => {
  const start = parseTrial(netflixStart)!;
  const reminder = parseTrial({ ...netflixStart, subject: 'Your free trial ends soon', body: 'Your free trial ends on December 5, 2026.', receivedAt: '2026-12-02T10:00:00Z' })!;
  const both = activeTrials([reminder, start], '2026-11-28');
  assert.equal(both.length, 1);
  assert.equal(both[0].amount, 75); // the price came with the first email
  const cancel = parseTrial({ ...netflixStart, subject: 'Your free trial has been cancelled', body: "You won't be charged.", receivedAt: '2026-11-29T10:00:00Z' })!;
  assert.deepEqual(activeTrials([start, cancel], '2026-11-28'), []);
  // Over: not offered.
  assert.deepEqual(activeTrials([start], '2026-12-06'), []);
  const d = trialDetection(both[0]);
  assert.deepEqual([d.nextCharge, d.amount, d.cycle, d.source], ['2026-12-05', 75, 'monthly', 'gmail']);
  assert.equal(onTrial({ trialEnds: '2026-12-05' }, '2026-12-05'), true);
  assert.equal(onTrial({ trialEnds: '2026-12-05' }, '2026-12-06'), false);
});

const RATE = 15.5;
const stanbic = (usd: string, time: string, at: string, place = 'topuplive') => ({ sender: 'Stanbic', body: `A reserved purchase of USD ${usd}, AccNr: XX0000 has been completed via  POS ${place} on 27/11/26 ${time}.Balance:GHS 4,000.00.Help:+ 233 302 000 000`, receivedAt: at });
const log = (texts: { sender: string; body: string; receivedAt: string }[]) => expensesFrom(texts.map((t) => parseSms(t.sender, t.body, t.receivedAt)).filter((t): t is Transaction => t !== null), {}, RATE);

test('the same charge at the same place minutes apart is flagged as twice', () => {
  const twice = log([stanbic('8.46', '14:20:15', '2026-11-27T14:20:18Z'), stanbic('8.46', '14:24:02', '2026-11-27T14:24:05Z')]);
  assert.equal(twice.length, 2);
  const pairs = chargedTwice(twice);
  assert.equal(pairs.get(twice[0].id)?.id, twice[1].id);
  assert.equal(pairs.get(twice[1].id)?.id, twice[0].id);
  // Far apart, a different amount, another place: not twice.
  assert.equal(chargedTwice(log([stanbic('8.46', '14:20:15', '2026-11-27T14:20:18Z'), stanbic('8.46', '14:40:02', '2026-11-27T14:40:05Z')])).size, 0);
  assert.equal(chargedTwice(log([stanbic('8.46', '14:20:15', '2026-11-27T14:20:18Z'), stanbic('8.43', '14:22:02', '2026-11-27T14:22:05Z')])).size, 0);
  assert.equal(chargedTwice(log([stanbic('8.46', '14:20:15', '2026-11-27T14:20:18Z'), stanbic('8.46', '14:22:02', '2026-11-27T14:22:05Z', 'steam games')])).size, 0);
  // You said it was meant, or one was refunded: not flagged.
  assert.equal(chargedTwice(twice.map((e, i) => (i ? { ...e, twiceOk: true } : e))).size, 0);
  assert.equal(chargedTwice(twice.map((e, i) => (i ? { ...e, refunded: 'k' } : e))).size, 0);
});

test('search matches names, places, notes, labels and amounts', () => {
  const e: Expense = { id: 'a', date: '2026-11-27', amount: 131.13, usd: 8.46, category: 'games', merchant: 'TOPUPLIVE', name: 'TopUp Live', source: 'stanbic', origin: 'sms', note: 'Diamonds for Kofi' };
  const labels = ['Games', 'Stanbic'];
  for (const q of ['topup', 'TOPUPLIVE', '8.46', '$8.46', '131', 'kofi', 'games stanbic', 'top 8']) assert.ok(matchesSearch(e, q, labels), q);
  for (const q of ['', 'netflix', '8.4', '132', 'games netflix']) assert.equal(matchesSearch(e, q, labels), false, q);
});

test('a refund you said was not for a charge is used up and the charge counts again', () => {
  const charges = log([stanbic('8.46', '14:20:15', '2026-11-27T14:20:18Z')]);
  const refund = { key: 'TOPUPLIVE|auto1', at: '2026-11-27T15:48:07Z', merchant: 'TOPUPLIVE' };
  const once = applyRefunds(charges, [refund]);
  assert.equal(once[0].refunded, 'TOPUPLIVE|auto1');
  const undone = once.map((e) => ({ ...e, refunded: undefined, notRefunded: e.refunded }));
  assert.equal(applyRefunds(undone, [refund])[0].refunded, undefined);
});

test('charges minutes apart gather into one group, with a label that counts them', () => {
  const three = log([stanbic('8.46', '14:20:15', '2026-11-27T14:20:18Z'), stanbic('8.46', '14:24:02', '2026-11-27T14:24:05Z'), stanbic('8.46', '14:28:40', '2026-11-27T14:28:43Z')]);
  const groups = chargeGroups(three);
  assert.equal(groups.size, 3);
  for (const e of three) assert.equal(groups.get(e.id)?.length, 3);
  assert.equal(twiceLabel(groups.get(three[0].id)!), '3 times in 8 min');
  const two = log([stanbic('8.46', '14:20:15', '2026-11-27T14:20:18Z'), stanbic('8.46', '14:24:02', '2026-11-27T14:24:05Z')]);
  assert.equal(twiceLabel(chargeGroups(two).get(two[0].id)!), 'Twice in 4 min');
  // A refund keeps the time it came.
  const back = applyRefunds(two.slice(0, 1), [{ key: 'k', at: '2026-11-27T15:48:07Z', merchant: 'TOPUPLIVE' }]);
  assert.equal(back[0].refundedAt, '2026-11-27T15:48:07Z');
});

test('two same card charges minutes apart stay two entries; old entries of the same text stay one', () => {
  const two = log([stanbic('8.46', '14:20:15', '2026-11-27T14:20:18Z'), stanbic('8.46', '14:24:02', '2026-11-27T14:24:05Z')]);
  assert.notEqual(two[0].id, two[1].id);
  const merged = mergeExpenses([], two, []);
  assert.equal(merged.length, 2);
  assert.equal(chargedTwice(merged).size, 2);
  // Read again: nothing new.
  assert.equal(mergeExpenses(merged, two, []).length, 2);
  // An entry saved by an older version (id without the time) is the same payment as the new read of its text.
  const old = { ...two[0], id: legacyId(two[0].id) };
  assert.equal(mergeExpenses([old], two, []).length, 2);
  assert.equal(mergeExpenses([old], two.slice(0, 1), []).length, 1);
  // One you removed back then stays removed.
  assert.equal(mergeExpenses([], two.slice(0, 1), [legacyId(two[0].id)]).length, 0);
  // Receipts from mail keep the old id: two emails about one order stay one payment.
  assert.equal(idFor({ amount: 5, currency: 'USD', merchant: 'SHOP', date: '2026-11-27', at: '2026-11-27T10:00:00Z', source: 'gmail' }), 'sms-gmail-2026-11-27-SHOP-5');
});
