/// <reference types="node" />
// Provisional fixtures modelled on the formats used in the designs. Replace and
// extend with real (redacted) MoMo and bank messages before trusting the parser.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { normaliseMerchant, parseCashOut, parseSms } from '../sms-parser.ts';

const at = '2026-10-22T09:15:00Z';

test('MTN MoMo payment', () => {
  const t = parseSms('MobileMoney', 'Payment made for GHS 129.00 to APPLE.COM/BILL. Current Balance: GHS 873.20. Transaction ID: 61377412.', at);
  assert.deepEqual(t, {
    amount: 129,
    currency: 'GHS',
    merchant: 'APPLE',
    date: '2026-10-22',
    at,
    source: 'mtnmomo',
    reference: '61377412',
  });
});

test('MoMo with thousands separator', () => {
  const t = parseSms('MobileMoney', 'Payment made for GHS 1,320.00 to CANVA PTY. Current Balance: GHS 50.00.', at);
  assert.equal(t?.amount, 1320);
  assert.equal(t?.merchant, 'CANVA');
});

test('Ecobank card debit with date in body', () => {
  const t = parseSms('Ecobank', 'Your card ending 4471 was debited GHS 140.00 at NETFLIX.COM on 05-OCT-26.', at);
  assert.equal(t?.amount, 140);
  assert.equal(t?.merchant, 'NETFLIX');
  assert.equal(t?.date, '2026-10-05');
  assert.equal(t?.source, 'ecobank');
});

test('USD card charge keeps its currency', () => {
  const t = parseSms('Stanbic', 'Your card ending 2290 was debited USD 20.00 at OPENAI *CHATGPT SUBSCR on 18/10/2026.', at);
  assert.equal(t?.currency, 'USD');
  assert.equal(t?.merchant, 'CHATGPT');
  assert.equal(t?.date, '2026-10-18');
});

test('MultiChoice becomes DStv', () => {
  const t = parseSms('MobileMoney', 'Payment made for GHS 420.00 to MULTICHOICE GHANA. Current Balance: GHS 1,212.50.', at);
  assert.equal(t?.merchant, 'DSTV');
});

test('ignores unknown senders (personal messages)', () => {
  assert.equal(parseSms('+233241234567', 'Paid GHS 50 to Kofi for lunch', at), null);
});

test('ignores credits and one-time codes', () => {
  assert.equal(parseSms('MobileMoney', 'You have received GHS 200.00 from AMA MENSAH. Current Balance: GHS 400.00.', at), null);
  assert.equal(parseSms('Ecobank', 'Your OTP is 482913. Do not share it.', at), null);
});

test('normaliseMerchant strips noise', () => {
  assert.equal(normaliseMerchant('ACME STREAMING LTD'), 'ACME STREAMING');
  assert.equal(normaliseMerchant('SHOP.COM/PAY'), 'SHOP');
});

// Real wordings from an MTN MoMo and Stanbic inbox (Nov 2026), with names, amounts, balances
// and IDs replaced. One test per wording the parser has to understand.
const real = (sender: string, body: string) => parseSms(sender, body, at);

test('MoMo "Payment for … to X .Current Balance" (the most common wording)', () => {
  const t = real('MobileMoney', 'Payment for GHS12.00 to KOFI ADDO .Current Balance: GHS 310.50. Transaction Id: 71234567890. Fee charged: GHS0.00,Tax Charged 0.Download the MoMo App for a Faster & Easier Experience. Click here: https://bit.ly/x');
  assert.equal(t?.amount, 12);
  assert.equal(t?.merchant, 'KOFI ADDO');
  assert.equal(t?.reference, '71234567890');
  const two = real('MobileMoney', 'Payment for GHS40.00 to SHOP RITE ACCRA ..Current Balance: GHS 270.50. Transaction Id: 71234567891. Fee charged: GHS0.00,Tax Charged 0.Download the MoMo App');
  assert.equal(two?.merchant, 'SHOP RITE ACCRA');
  const via = real('MobileMoney', 'Payment for GHS85.00 to MELCOM MINI DANSOMAN for Payswitch instore service .Current Balance: GHS 185.50. Transaction Id: 71234567892. Fee charged: GHS0.00,Tax Charged 0.');
  assert.equal(via?.merchant, 'MELCOM MINI DANSOMAN');
  const colon = real('MobileMoney', 'Payment for GHS20.00 to ePayment: GHS 165.50. Transaction Id: 71234567893. Fee charged: GHS0.00,Tax Charged 0.');
  assert.equal(colon?.merchant, 'EPAYMENT');
});

test('MoMo "Payment made for … to X: GHS …" with fee and tax', () => {
  const t = real('MobileMoney', 'Payment made for GHS 150.00 to AMA OWUSU: GHS 210.00 . Available Balance: GHS 210.00. Reference: ben. Transaction ID: 71234567894. Fee charged: GHS0.75 Tax charged: 0.');
  assert.equal(t?.amount, 150);
  assert.equal(t?.merchant, 'AMA OWUSU');
  assert.equal(t?.fee, 0.75);
});

test('MoMo "Your payment of … to X has been completed at …"', () => {
  const t = real('MobileMoney', 'Your payment of GHS 60.00 to ECG PREPAID has been completed at 2026-10-04 12:10:44. Your new balance: GHS 90.00. Fee was GHS 0.00 Tax was GHS -. Reference: -. Financial Transaction Id: 71234567895.');
  assert.equal(t?.amount, 60);
  assert.equal(t?.merchant, 'ECG PREPAID');
  assert.equal(t?.date, '2026-10-04');
  const at2 = real('MobileMoney', 'Your payment of GHS 25.00 to MTN AIRTIME at 2026-10-05 08:01:02. Your new balance: GHS 65.00. Fee was GHS 0.00 Tax was GHS 0.00. Reference: ben. Financial Transaction Id: 71234567896.');
  assert.equal(at2?.merchant, 'MTN AIRTIME');
});

test('MoMo direct debits (savings plans) count, with the business name', () => {
  const t = real('DirectDebit', 'Your Mobile Money wallet has been debited directly.\nBusiness Name: Petra Securities Achieve\nAmount Debited: GHS 100.00\nService Description: Type:DirectDebitDeposit|FundCode:FD1');
  assert.equal(t?.amount, 100);
  assert.equal(t?.merchant, 'PETRA SECURITIES ACHIEVE');
  assert.equal(t?.source, 'mtnmomo');
});

test('Stanbic card purchases name the shop; USD ones keep their currency', () => {
  const t = real('Stanbic', 'A reserved purchase of GHS 56.30, AccNr: XX1234 has been completed via POS MELCOM MINI on 20/10/26 14:22:01.Balance:GHS 900.00.Help:+233 302 000 000');
  assert.equal(t?.amount, 56.3);
  assert.equal(t?.merchant, 'MELCOM MINI');
  assert.equal(t?.date, '2026-10-20');
  const usd = real('Stanbic', 'A reserved purchase of USD 20.00, AccNr: XX1234 has been completed via  POS ANTHROPIC CLA on 21/10/26 09:00:00.Balance:GHS 600.00.Help:+233 302 000 000');
  assert.equal(usd?.currency, 'USD');
  assert.equal(usd?.merchant, 'ANTHROPIC CLA');
});

test('not spending: money in, refunds, cash withdrawals, own transfers, promos', () => {
  assert.equal(real('MobileMoney', 'Payment received for GHS 50.00 from AMA OWUSU Current Balance: GHS 260.00 . Available Balance: GHS 260.00. Reference: 1. Transaction ID: 712. TRANSACTION FEE: 0'), null);
  assert.equal(real('MobileMoney', 'Hello, MTN . (cis) has successfully refunded GHS 5.00 to your mobile money account at 2026-10-01 10:00:00. Your new balance:65 GHS.'), null);
  assert.equal(real('Stanchart', 'GHS 200.00 was withdrawn from Acc ending 1234. Your available balance is now GHS 50.00'), null);
  assert.equal(real('MobileMoney', 'Deposit made to your bank account number: ****1234. Current Mobile Money Balance: GHS GHS 20.00. Transaction ID: 712.'), null);
  assert.equal(real('T Cash', 'Shop, pay and browse more! Enjoy FREE 500MB data reward when you make payment of GHs5 or more to any Merchant number. Dial *110# now and select option 2 to start transacting!'), null);
  assert.equal(real('Stanbic', 'Your OTP for Mobile Money is 123456. Help: 0302. STANBIC BANK'), null);
});

test('Stanbic fees are a payment (to the bank); other bare debits are not guessed', () => {
  const fee = real('Stanbic', 'Your Acc XX1234 has been debited with GHS 1.00 on 20/10/26 10:00:00. Ref : FEE: INSTANT PA.Balance: GHS 900.00. Helpline:+233 302');
  assert.equal(fee?.merchant, 'BANK FEE');
  assert.equal(fee?.amount, 1);
  assert.equal(real('Stanbic', 'Your Acc XX1234 has been debited with GHS 300.00 on 20/10/26 10:00:00. Ref : M5512.Balance: GHS 600.00. Helpline:+233 302'), null);
});

test('GhIPSS QR payments name the shop', () => {
  const t = real('MobileMoney', 'Dear CUSTOMER, your GHIPSS QR code payment of GHS 450.00 for HISENSE DANSOMAN 12 was successful at 2026-10-02. Your new balance: GHS 50.00. Fee: GHS 0.00 Tax charged: GHSGHS 0.00. Transaction Id: 7712. Thank you');
  assert.equal(t?.merchant, 'HISENSE DANSOMAN');
  assert.equal(t?.amount, 450);
});

test('adverts that mention a price are not payments', () => {
  assert.equal(real('Telecel', 'Big savings on any purchase of the Telecel 4G MiFi! Now only GHs150 (discounted from GHs250) with FREE 10GB data. Visit any Telecel retail shop.'), null);
  assert.equal(real('MobileMoney', 'Y\'ello Valued Customer! You qualify for XtraBalance. Use it for airtime and to purchase data, bill payments and transfers. Dial *170#'), null);
});

test('cash withdrawals are read apart from payments', () => {
  const momo = 'Cash Out made for GHS200.00 to AGENT KWAME VENTURES: GHS80.00 Financial Transaction Id: 71299. Cash-out fee is charged automatically from your MTN MoMo wallet.';
  assert.equal(real('MobileMoney', momo), null);
  assert.deepEqual(parseCashOut('MobileMoney', momo, at), { amount: 200, currency: 'GHS', merchant: 'CASH WITHDRAWAL', date: '2026-10-22', at, source: 'mtnmomo', reference: '71299' });
  assert.equal(parseCashOut('Stanchart', 'GHS 300.00 was withdrawn from Acc ending 1234. Your available balance is now GHS 50.00', at)?.amount, 300);
  assert.equal(parseCashOut('MobileMoney', 'Payment for GHS12.00 to KOFI ADDO .Current Balance: GHS 310.50.', at), null);
});

test('money coming in is never spending, even with an outgoing word in it', () => {
  const incoming: [string, string][] = [
    ['MobileMoney', 'Dear Customer, GHS 200.00 has been transferred to your account from KOFI MENSAH. Current Balance: GHS 900.00.'],
    ['Ecobank', 'Credit Alert! Acct: 1234XXXX Amt: GHS 500.00 Desc: PAYMENT FOR SCHOOL FEES Bal: GHS 1,200.00'],
    ['Stanbic', 'Your account 1234 has been credited with GHS 350.00. Desc: Transfer to Ama from Kofi'],
    ['GCB', 'CR: GHS 1,000.00 to Acct 1234 from EMPLOYER LTD on 01-NOV-26'],
    ['T-CASH', 'GHS 50.00 sent to you by ESI. Your new balance is GHS 80.00'],
    ['MobileMoney', 'Your payment of GHS 20.00 to SHOPRITE has been reversed. Current Balance: GHS 120.00'],
  ];
  for (const [sender, body] of incoming) assert.equal(parseSms(sender, body, at), null, body);
});

test('outgoing payments that mention your account still count', () => {
  assert.equal(parseSms('Ecobank', 'Your card ending 4471 was debited GHS 140.00 at NETFLIX.COM on 05-OCT-26.', at)?.amount, 140);
  assert.equal(parseSms('MobileMoney', 'Payment made for GHS 20.00 to KOFI MENSAH. Current Balance: GHS 100.00. Transaction ID: 61000000.', at)?.merchant, 'KOFI MENSAH');
});

test('Telecel Cash: a clock time is never the payee, and the payee is the person, not the number', () => {
  const sent = real('TelecelCash', '0000015061132227 Confirmed. You have sent GHS50.00 to 0241234567 - JOHN MENSAH on 2025-09-10 at 13:51:07. Your Telecel Cash balance is GHS654.03.');
  assert.equal(sent?.merchant, 'JOHN MENSAH');
  assert.equal(sent?.amount, 50);
  const forWhat = real('TelecelCash', '0000015061132227 Confirmed. You have paid GHS26.00 for airtime on 2026-11-09 at 09:21:07. Your Telecel Cash balance is GHS654.03.');
  assert.equal(forWhat?.merchant, 'AIRTIME');
  const bare = real('TelecelCash', '0000015061132227 Confirmed. Payment of GHS26.00 made on 2026-11-09 at 09:21:07.');
  assert.equal(bare?.merchant, 'TELECEL CASH PAYMENT');
  assert.equal(bare?.amount, 26);
});
