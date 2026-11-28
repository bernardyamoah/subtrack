/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { looksLikeReceipt, parseEmail } from '../email-parser.ts';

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

// Shapes from real 2026 mail (Ghana), with names, accounts, phones and references changed.
const stanbic = (line: string) => ({
  from: 'Stanbic Bank Ghana <stanbicbank.ealerts@stanbic.com>',
  subject: 'Stanbic Bank Ghana',
  receivedAt: '2026-11-24T17:36:33.000Z',
  body: ['Dear CUSTOMER NAME,', '', line, '', 'Please contact the customer contact centre on + 233 302 000 000 for queries.', '', 'Regards,', '', 'Stanbic Bank Ghana', '', 'Disclaimer and confidentiality note:', 'Please notify the sender immediately if it has unintentionally reached you.'].join('\n'),
});

test('bank alert emails read like the bank texts: card purchases and fees count, transfers and money in do not', () => {
  const pos = stanbic('A reserved purchase of GHS 384.54,Account Number: XX1234 has been completed via POS Temu on 24/11/26 17:22:41 .');
  assert.ok(looksLikeReceipt(pos.subject, pos.from));
  assert.deepEqual(
    (({ amount, currency, merchant, date, source }) => ({ amount, currency, merchant, date, source }))(parseEmail(pos)!),
    { amount: 384.54, currency: 'GHS', merchant: 'TEMU', date: '2026-11-24', source: 'gmail' },
  );
  assert.equal(parseEmail(stanbic('A reserved purchase of USD 24.00,Account Number: XX1234 has been completed via POS ANTHROPIC CLA on 05/06/26 23:53:02 .'))?.currency, 'USD');
  const fee = parseEmail(stanbic('Your Account XX1234 has been debited with GHS 8.58 on 16/11/26 17:44:29.Ref:FEE: INSTANT PA. Your available balance is GHS 2738.00.'));
  assert.equal(fee?.merchant, 'BANK FEE');
  assert.equal(fee?.amount, 8.58);
  assert.equal(parseEmail(stanbic('Your Account XX1234 has been debited with GHS 180.00 on 11/11/26 16:49:01.Ref:M26111100000000. Your available balance is GHS 3727.68.')), null);
  assert.equal(parseEmail(stanbic('Your Account XX1234 has been credited with GHS 2500.00 on 30/10/26 17:42:40.Ref:Settlement. Your available balance is GHS 5287.41.')), null);
});

test('gateway receipts name the shop, not the gateway', () => {
  const e = { from: 'Paystack <noreply@paystack.com>', subject: 'Receipt from Golly Express [abc123xyz]', body: 'If you have any issues with payment, kindly reply to this email\nGolly Express received your payment of\nGHS 72.17\nTransaction Details\nReference\nabc123xyz', receivedAt: at };
  assert.ok(looksLikeReceipt(e.subject, e.from));
  const tx = parseEmail(e);
  assert.equal(tx?.merchant, 'GOLLY EXPRESS');
  assert.equal(tx?.amount, 72.17);
});

test('label and figure on separate lines; a quantity is not a price; "Private" is not VAT', () => {
  assert.equal(parseEmail({ from: 'Droppy <receipts+acct_1@stripe.com>', subject: 'Your Droppy receipt [#1175-8043]', body: 'Receipt from Droppy\nAmount paid\n€4.31\n\nDate paid\nAug 29, 2026', receivedAt: at })?.amount, 4.31);
  const tx = parseEmail({ from: 'Sample Ventures Private Limited <invoice+statements@stripe.com>', subject: 'Your receipt from Sample Ventures Private Limited #2013-1491', body: 'Receipt from Sample Ventures Private Limited $16.00 Paid September 22, 2026\nReceipt #2013-1491 Pro plan Qty 1 $16.00 Total $16.00 Amount paid $16.00', receivedAt: at });
  assert.equal(tx?.amount, 16);
  assert.equal(tx?.currency, 'USD');
});

test('Google Play: the total, not the price after a trial; a free trial is no charge; apps are named', () => {
  const play = (body: string) => parseEmail({ from: 'Google Play <googleplay-noreply@google.com>', subject: 'Your Google Play Order Receipt from Jan 5, 2026', body, receivedAt: at });
  const one = play('You will be automatically charged GH₵95.00/month for 3 months, then\nGH₵290.00/month starting Apr 5, 2026.\n\nItem Price\n\nGoogle AI Pro (2 TB) (Google One) (by Google LLC) GH₵95.00/month\n\nTotal: GH₵95.00/month\n\n(Includes VAT of GH₵17.07)');
  assert.equal(one?.merchant, 'GOOGLEONE');
  assert.equal(one?.amount, 95);
  assert.equal(play('You will be automatically\ncharged the subscription cost (currently GH₵560.00/year) at the end of your\ntrial unless cancelled.\n\nItem Price\n\nStrava Subscription (1 Year) (Strava: Run, Bike, Walk) GH₵0.00\n\nTotal: GH₵0.00'), null);
  const strava = play('Item Price\n\nStrava Subscription (1 Year) (Strava: Run, Bike, Walk) GH₵560.00/year\n\nTotal: GH₵560.00/year');
  assert.equal(strava?.merchant, 'STRAVA');
  assert.equal(strava?.yearly, true);
});

test('orders: the total over the subtotal; order confirmations count', () => {
  const tx = parseEmail({ from: 'Loaded Sales <support@loaded.com>', subject: 'Order #01200000000 - From Loaded', body: 'Hi, Thank you for your purchase!\nEarned\t3 Koins\nSubtotal\t£2.89\nTotal\t£2.89', receivedAt: at });
  assert.equal(tx?.amount, 2.89);
  assert.equal(tx?.currency, 'GBP');
  assert.ok(looksLikeReceipt('Your Temu order confirmation (#PO-000-0000)'));
  assert.ok(looksLikeReceipt('Order confirmed'));
});

test('not payments: policy notices, shipping, account warnings, newsletters, zero invoices', () => {
  assert.equal(looksLikeReceipt('Important Security Update: Payment Policy Changes for Orders Over 2,000 GHS', 'shop <no-reply@shop.com>'), false);
  assert.equal(parseEmail({ from: 'shop <no-reply@shop.com>', subject: 'Payment for large orders', body: 'We now need a deposit for orders over GHS 2,000.', receivedAt: at }), null);
  for (const subject of ['Dear, Your Order Has Been Shipped!', 'Action required: your billing account 0000 has been suspended.', 'Your Strava subscription benefits are ending soon', 'Finish your X Subscription setup', 'Made a purchase from any of these sellers?']) {
    assert.equal(looksLikeReceipt(subject), false, subject);
  }
  assert.equal(parseEmail({ from: 'ByteByteGo <bytebytego@substack.com>', subject: 'How Card Networks Process Payments at Scale', body: 'Total volume $1,000,000', receivedAt: at }), null);
  assert.equal(parseEmail({ from: 'notifications@github.com', subject: '[org/repo] fix billing status (PR #52)', body: 'Amount paid $20.00', receivedAt: at }), null);
  assert.equal(parseEmail({ from: 'Cloudflare <noreply@notify.cloudflare.com>', subject: 'Your invoice is available', body: '- Invoice ID: IN-0000\n- Amount: $0.00', receivedAt: at }), null);
  // An unknown sender needs a figure named as what was paid.
  assert.equal(parseEmail({ from: 'Ama <ama@gmail.com>', subject: 'Paid you back for lunch', body: 'Sent GHS 50 on MoMo, thanks!', receivedAt: at }), null);
});

test('a yearly upsell in the footer does not make a monthly plan yearly; a bare address is named by its domain', () => {
  const tx = parseEmail({ from: 'billing@kentefit.com.gh', subject: 'Membership receipt', body: 'Monthly membership\nAmount GHS 150\n\n\n\nSwitch to annual and save 20%', receivedAt: at });
  assert.equal(tx?.yearly, undefined);
  assert.equal(tx?.merchant, 'KENTEFIT');
});

test('a Google Play in-app purchase is named by the game, not the item', () => {
  const play = (item: string, total: string) => ({
    from: 'Google Play <googleplay-noreply@google.com>',
    subject: 'Your Google Play Order Receipt from Nov 20, 2026',
    body: `Google Play\nThank you\nOrder number: GPA.0000-0000-0000-00000\nItem Price\n${item} ${total}\nTotal: ${total}\nPayment method:\nVisa-0000`,
    receivedAt: '2026-11-20T10:00:00.000Z',
  });
  assert.equal(parseEmail(play('100 Diamonds (Free Fire MAX) (by Garena International I Private Limited)', 'GH₵15.00'))?.merchant, 'FREE FIRE MAX');
  assert.equal(parseEmail(play('Strava Subscription (1 Year) (Strava: Run, Bike, Walk)', 'GH₵560.00'))?.merchant, 'STRAVA');
  assert.equal(parseEmail(play('Minecraft (by Mojang)', 'GH₵90.00'))?.merchant, 'MINECRAFT');
});
