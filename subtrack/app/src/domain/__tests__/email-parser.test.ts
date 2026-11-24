/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseEmail } from '../email-parser.ts';

const at = '2026-10-04T09:12:00.000Z';

test('reads a known service receipt in dollars', () => {
  const tx = parseEmail({ from: 'Netflix <info@account.netflix.com>', subject: 'Your payment receipt', body: 'Plan: Standard\nTotal: $7.99\nNext billing date: 4 Nov 2026', receivedAt: at });
  assert.deepEqual(tx, { amount: 7.99, currency: 'USD', merchant: 'NETFLIX', date: '2026-10-04', at, source: 'gmail' });
});

test('reads cedi amounts, with the figure before or after the currency', () => {
  assert.equal(parseEmail({ from: 'Spotify <no-reply@spotify.com>', subject: 'Your Spotify Premium receipt', body: 'Amount paid GH₵ 25.00', receivedAt: at })?.amount, 25);
  assert.equal(parseEmail({ from: 'DStv <noreply@multichoice.com>', subject: 'Payment received', body: 'Amount: 1,250.00 GHS', receivedAt: at })?.amount, 1250);
});

test('prefers the total line over other figures', () => {
  const tx = parseEmail({ from: 'OpenAI <noreply@tm.openai.com>', subject: 'Your ChatGPT Plus receipt', body: 'Subtotal $20.00\nTax $0.00\nAmount paid $20.00', receivedAt: at });
  assert.equal(tx?.merchant, 'CHATGPT');
  assert.equal(tx?.amount, 20);
});

test('names Google services from the product in the receipt', () => {
  const tx = parseEmail({ from: 'Google Play <googleplay-noreply@google.com>', subject: 'Your Google Play Order Receipt', body: 'Google One 100 GB (Google One)\nTotal: GH₵25.00/month', receivedAt: at });
  assert.equal(tx?.merchant, 'GOOGLEONE');
});

test('skips refunds, failures, reminders and offers', () => {
  for (const subject of ['Your refund is on its way', 'Payment failed', 'Your subscription will renew soon', 'Reminder: payment due', '50% off your next order']) {
    assert.equal(parseEmail({ from: 'Netflix <info@netflix.com>', subject, body: 'Total $7.99', receivedAt: at }), null, subject);
  }
});

test('skips emails that are not about money', () => {
  assert.equal(parseEmail({ from: 'Ama <ama@gmail.com>', subject: 'Lunch on Friday?', body: 'See you at 1', receivedAt: at }), null);
  assert.equal(parseEmail({ from: 'Canva <no-reply@canva.com>', subject: 'Your invoice', body: 'Thanks for being with us', receivedAt: at }), null);
});

test('counts ride app memberships, not every ride', () => {
  assert.equal(parseEmail({ from: 'Bolt <receipts@bolt.eu>', subject: 'Your Bolt ride receipt', body: 'Total GHS 32.50', receivedAt: at }), null);
  assert.equal(parseEmail({ from: 'Bolt <receipts@bolt.eu>', subject: 'Your Bolt Plus receipt', body: 'Total GHS 30.00', receivedAt: at })?.merchant, 'BOLT PLUS');
});

test('keeps the sender name for receipts from services we do not know', () => {
  assert.equal(parseEmail({ from: '"Kente Fit" <billing@kentefit.com.gh>', subject: 'Membership receipt', body: 'Amount GHS 150', receivedAt: at })?.merchant, 'KENTE FIT');
});

test('marks plans the receipt calls yearly', () => {
  assert.equal(parseEmail({ from: 'Duolingo <no-reply@duolingo.com>', subject: 'Your Super Duolingo receipt', body: 'Super Duolingo · 12 months\nTotal: GHS 480.00', receivedAt: at })?.yearly, true);
  assert.equal(parseEmail({ from: 'Netflix <info@netflix.com>', subject: 'Your payment receipt', body: 'Total $7.99', receivedAt: at })?.yearly, undefined);
});

test('reads pound and euro receipts, in either number style', () => {
  const gbp = parseEmail({ from: 'Spotify <no-reply@spotify.com>', subject: 'Your Spotify Premium receipt', body: 'Total paid £11.99', receivedAt: at });
  assert.equal(gbp?.amount, 11.99);
  assert.equal(gbp?.currency, 'GBP');
  const eur = parseEmail({ from: 'Netflix <info@account.netflix.com>', subject: 'Votre reçu de paiement', body: 'Montant payé : 13,49 €\nPayment receipt', receivedAt: at });
  assert.equal(eur?.amount, 13.49);
  assert.equal(eur?.currency, 'EUR');
  assert.equal(parseEmail({ from: 'DStv <noreply@multichoice.com>', subject: 'Payment received', body: 'Amount: 1.250,00 €', receivedAt: at })?.amount, 1250);
});
