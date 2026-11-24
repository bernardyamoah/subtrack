import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseBankAlert, payeeOf } from '../bank-alert.ts';
import { looksLikeReceipt, parseEmail } from '../email-parser.ts';

// GTBank Ghana's GeNS alert, with the name, account, phone and balances changed.
const gtb = {
  from: '<gh.gens@gtbank.com>',
  subject: 'Transaction Notification',
  receivedAt: '2026-11-23T08:42:30.000Z',
  body: [
    'Dear CUSTOMER NAME',
    'Guaranty Trust Bank electronic Notification Service(GeNS)',
    'We wish to inform you that a DEBIT transaction occurred on your account with us.',
    'Transaction Notification',
    '  Account Number                                            : 1********0000',
    '  Transaction Location                                      :',
    '  Description                                               : CREDIT WALLET-233200000000/100000000001/123 REF:201000000000-R000000000000001012',
    '  Amount                                                    : GHS 101',
    '  Value Date                                                : 2026-11-23',
    '  Remarks                                                   :',
    '  Time of Transaction                                       : 8:42:05 AM',
    '  Document Number                                           : 2211084202095204009',
    '  Current Balance                                               : GHS 1000.00',
  ].join('\n'),
};

test('a GTBank debit alert email is a payment', () => {
  assert.ok(looksLikeReceipt(gtb.subject));
  const t = parseEmail(gtb);
  assert.deepEqual(t, { amount: 101, currency: 'GHS', merchant: 'MOBILE MONEY TRANSFER', date: '2026-11-23', at: gtb.receivedAt, source: 'gmail', reference: '2211084202095204009' });
});

test('a credit alert is not a payment, and the balance is never the amount', () => {
  const credit = { ...gtb, body: gtb.body.replace('a DEBIT transaction', 'a CREDIT transaction') };
  assert.equal(parseBankAlert(credit), null);
  const noAmount = { ...gtb, body: gtb.body.replace(/.*Amount .*\n/, '') };
  assert.equal(parseBankAlert(noAmount), null);
});

test('the payee is the words before the references', () => {
  assert.equal(payeeOf('POS PURCHASE SHOPRITE ACCRA MALL/REF:12345'), 'POS PURCHASE SHOPRITE ACCRA MALL');
  assert.equal(payeeOf('NETFLIX.COM 4471 REF 99'), 'NETFLIX.COM');
  assert.equal(payeeOf('233200000000/123'), undefined);
});
