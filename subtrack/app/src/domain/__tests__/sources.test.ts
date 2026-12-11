/// <reference types="node" />
// sourceFor: finding the text or receipt a logged payment was read from.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseEmail } from '../email-parser.ts';
import { parseSms } from '../sms-parser.ts';
import { sourceFor, sourcesFor } from '../sources.ts';
import { idFor, legacyId, type Expense } from '../spending.ts';

const at = '2026-10-22T09:15:00Z';
const text = { sender: 'MobileMoney', body: 'Payment made for GHS 129.00 to APPLE.COM/BILL. Current Balance: GHS 873.20.', receivedAt: at };
const mail = { from: 'Netflix <info@account.netflix.com>', subject: 'Your payment receipt', body: 'Plan: Standard\nTotal: $7.99', receivedAt: at };
const smsId = idFor(parseSms(text.sender, text.body, text.receivedAt)!);
const mailId = idFor(parseEmail(mail)!);
const expense = (id: string, source: Expense['source'] = 'mtnmomo', origin: Expense['origin'] = 'sms'): Expense => ({ id, date: '2026-10-22', amount: 129, category: 'other', name: 'Apple', source, origin });

test('finds the text a payment was read from', () => {
  assert.deepEqual(sourceFor(expense(smsId), [text], []), { kind: 'sms', sender: 'MobileMoney', at, text: text.body });
});

test('matches entries saved under the older id without the time', () => {
  assert.notEqual(legacyId(smsId), smsId);
  assert.equal(sourceFor(expense(legacyId(smsId)), [text], [])?.kind, 'sms');
});

test('a fee entry points at its payment text', () => {
  assert.equal(sourceFor(expense(`${smsId}-fee`), [text], [])?.text, text.body);
});

test('a Gmail entry finds its receipt', () => {
  assert.deepEqual(sourceFor(expense(mailId, 'gmail'), [text], [mail]), { kind: 'email', sender: mail.from, at, text: mail.body, subject: mail.subject });
});

test('nothing when the message is gone or it was logged by hand', () => {
  assert.equal(sourceFor(expense(smsId), [], [mail]), undefined);
  assert.equal(sourceFor(expense(mailId, 'gmail'), [text], []), undefined);
  assert.equal(sourceFor(expense(smsId, 'cash', 'manual'), [text], []), undefined);
});

test('several payments in one sweep, each to its own message', () => {
  const found = sourcesFor([expense(smsId), expense(mailId, 'gmail'), expense('sms-mtnmomo-gone')], [text], [mail]);
  assert.deepEqual([...found.keys()], [smsId, mailId]);
});
