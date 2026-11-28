/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { looksLikeReceipt, parseEmail } from '../email-parser.ts';

// Bank alert emails from banks in Ghana, Nigeria, Kenya, South Africa, India, the UK, the US and
// Europe, with names, accounts and references changed. Where a shape comes from: [real] a real
// 2026 email; [sms] the bank's real text wording (tested in sms-parser), as its emails repeat it;
// [guess] built from the bank's usual alert wording, not checked against a real email.

const at = '2026-11-01T13:05:00.000Z';
const mail = (from: string, subject: string, body: string) => ({ from, subject, body, receivedAt: at });
const read = (e: ReturnType<typeof mail>) => {
  assert.ok(looksLikeReceipt(e.subject, e.from), `not fetched: ${e.from} / ${e.subject}`);
  const t = parseEmail(e);
  return t && { amount: t.amount, currency: t.currency, merchant: t.merchant, source: t.source };
};
const debit = (amount: number, currency: string, merchant: string) => ({ amount, currency, merchant, source: 'gmail' });

const ALERTS: [string, ReturnType<typeof mail>, ReturnType<typeof debit>][] = [
  // Ghana.
  ['Stanbic [real]', mail('Stanbic Bank Ghana <stanbicbank.ealerts@stanbic.com>', 'Stanbic Bank Ghana', 'Dear CUSTOMER NAME,\n\nA reserved purchase of GHS 56.30,Account Number: XX1234 has been completed via POS MELCOM MINI on 20/10/26 14:22:01 .\n\nPlease contact the customer contact centre on + 233 302 000 000 for queries.'), debit(56.3, 'GHS', 'MELCOM MINI')],
  ['GTBank Ghana GeNS [real]', mail('<gh.gens@gtbank.com>', 'Transaction Notification', 'We wish to inform you that a DEBIT transaction occurred on your account with us.\n  Account Number    : 1********0000\n  Description       : POS PURCHASE @ MELCOM ACHIMOTA/REF:000111\n  Amount            : GHS 250.00\n  Value Date        : 2026-11-01\n  Current Balance   : GHS 1000.00'), debit(250, 'GHS', 'MELCOM ACHIMOTA')],
  ['Ecobank Ghana [guess]', mail('Ecobank <ealerts@ecobank.com>', 'Ecobank Transaction Alert', 'Dear Customer,\nAccount Number\t1441XXXXX123\nTransaction Type\tDebit\nAmount\tGHS 50.00\nDescription\tPOS PURCHASE AT SHOPRITE ACHIMOTA\nValue Date\t01-NOV-2026\nAvailable Balance\tGHS 1,000.00'), debit(50, 'GHS', 'SHOPRITE ACHIMOTA')],
  ['Absa Ghana [guess]', mail('Absa Bank Ghana <alerts@absa.africa>', 'Absa Debit Alert', 'Dear Customer,\nDebit of GHS 120.00 on account ...1234 at KFC OSU on 01/11/26. Available balance GHS 880.00.'), debit(120, 'GHS', 'KFC OSU')],
  ['Fidelity Ghana [guess]', mail('Fidelity Bank <ealerts@fidelitybank.com.gh>', 'Fidelity Bank Alert', 'Your account 1050XXXX123 has been debited with GHS 75.00 for POS Purchase at PIZZA INN OSU on 01-11-2026. Avail Bal: GHS 925.00'), debit(75, 'GHS', 'PIZZA INN OSU')],
  ['CalBank [guess]', mail('CalBank <alerts@calbank.net>', 'CalBank Transaction Alert', 'GHS 200.00 has been debited from your account ****1234 at GAME ACCRA MALL on 01/11/2026. Avail Bal: GHS 900.00.'), debit(200, 'GHS', 'GAME ACCRA MALL')],
  // Nigeria.
  ['GTBank Nigeria GeNS [guess, same GeNS layout]', mail('GTBank <gens@gtbank.com>', 'GeNS Transaction Alert [Debit: NGN5,000.00]', 'We wish to inform you that a DEBIT transaction occurred on your account with us.\nAccount Number : 0123***789\nDescription : POS/WEB PURCHASE @ SHOPRITE LEKKI\nAmount : NGN 5,000.00\nValue Date : 01-NOV-2026\nCurrent Balance : NGN 10,000.00'), debit(5000, 'NGN', 'SHOPRITE LEKKI')],
  ['Access [guess]', mail('Access Bank <alerts@accessbankplc.com>', 'Debit Alert', 'Account Number\t069****123\nTransaction Type\tDEBIT\nAmount\tNGN 4,400.00\nNarration\tWEB PURCHASE NETFLIX.COM\nValue Date\t01-Nov-2026\nAvailable Balance\tNGN 20,000.00'), debit(4400, 'NGN', 'NETFLIX.COM')],
  ['Zenith [guess]', mail('Zenith Bank <ebusiness@zenithbank.com>', 'Zenith Bank Transaction Alert', 'Account Number\t21XXXXX345\nCurrency\tNGN\nTransaction Type\tDebit\nDescription\tNIP TRF TO JOHN DOE\nDebit Amount\t5,000.00\nAvailable Balance\t12,345.67'), debit(5000, 'NGN', 'JOHN DOE')],
  ['UBA [sms]', mail('UBA <alerts@ubagroup.com>', 'UBA Transaction Alert', 'Txn: Debit | Ac:2XX..20X | Amt:NGN 500.00 | Des:Web Pur @ -BET9JA/1129063617 PSTK LAN | Date:15-May-2026 09:16 | Bal:NGN 764.77'), debit(500, 'NGN', 'BET9JA')],
  ['First Bank [sms]', mail('FirstBank <firstcontact@firstbanknigeria.com>', 'FirstBank Transaction Alert', 'Your Acct 303XXXX016 Has Been Debited with NGN7,875.00 On 25-JUN-2026 14:46:20 By FIP:MB:ZIB/BLUE RIDGE MICROFI/FBNMOBILE:. Bal: NGN430.30CR'), debit(7875, 'NGN', 'BLUE RIDGE MICROFI')],
  // Kenya.
  ['Equity [guess]', mail('Equity Bank <alerts@equitybank.co.ke>', 'Transaction Alert', 'Dear Customer,\nKES 1,250.00 has been debited from your account ****1234 at NAIVAS WESTLANDS on 01-11-2026 13:05. Ref: ABC123. Available balance KES 10,000.00.'), debit(1250, 'KES', 'NAIVAS WESTLANDS')],
  ['KCB [guess]', mail('KCB Bank <alerts@kcbgroup.com>', 'KCB Transaction Alert', 'Dear Customer, your KCB account ending 5678 has been debited KES 2,500.00 for payment to CARREFOUR TRM on 01/11/2026. Avail. Bal KES 7,500.00.'), debit(2500, 'KES', 'CARREFOUR TRM')],
  // South Africa.
  ['FNB [guess]', mail('FNB <inContact@fnb.co.za>', 'FNB inContact', 'FNB :-) R523.40 paid from Cheq a/c..123456 @ Checkers Hyper Sandton. Avail R4,321.00. 01Nov 13:05'), debit(523.4, 'ZAR', 'CHECKERS HYPER SANDTON')],
  ['Standard Bank [guess]', mail('Standard Bank <alerts@standardbank.co.za>', 'Transaction notification', 'Standard Bank: Purchase of R250.00 at WOOLWORTHS ROSEBANK from acc ..1234 on 01/11/26 13:05. Available balance R1,000.00.'), debit(250, 'ZAR', 'WOOLWORTHS ROSEBANK')],
  // India.
  ['HDFC [sms]', mail('HDFC Bank InstaAlerts <alerts@hdfcbank.net>', 'You have done a UPI txn. Check details!', 'Dear Customer,\n\nRs.300.00 has been debited from account **1234 to VPA amit.v@okicici on 21-10-26. Your UPI transaction reference number is 429800002222.'), debit(300, 'INR', 'AMIT V')],
  ['ICICI [sms]', mail('ICICI Bank <credit_cards@icicibank.com>', 'Transaction alert for your ICICI Bank Credit Card', 'Dear Customer,\nINR 500.00 spent using ICICI Bank Card XX5678 on 06-Sep-26 on Swiggy. Avl Limit: INR 1,50,000.00.'), debit(500, 'INR', 'SWIGGY')],
  ['SBI Card [sms]', mail('SBI Card <onlinesbicard@sbicard.com>', 'Transaction Alert from SBI Card', 'Rs.499.00 spent on your SBI Credit Card ending with 1234 at JIOPOSTPAID on 15/11/26.'), debit(499, 'INR', 'JIOPOSTPAID')],
  // UK, US, Europe.
  ['Monzo [guess]', mail('Monzo <help@monzo.com>', 'You spent £4.50 at Pret A Manger', 'You spent £4.50 at Pret A Manger using your card ending 1234.'), debit(4.5, 'GBP', 'PRET A MANGER')],
  ['Revolut [guess]', mail('Revolut <no-reply@revolut.com>', 'Card payment', 'You paid €12,40 to Lidl with your card ending 4321.'), debit(12.4, 'EUR', 'LIDL')],
  ['Chase [guess]', mail('Chase <no.reply.alerts@chase.com>', 'Your $25.00 transaction with AMAZON MKTPL', 'You made a $25.00 transaction\nAccount\tChase Freedom (...1234)\nDate\tNov 1, 2026 at 10:15 AM ET\nMerchant\tAMAZON MKTPL\nAmount\t$25.00'), debit(25, 'USD', 'AMAZON MKTPL')],
  ['Barclays [guess]', mail('Barclays <alerts@barclays.co.uk>', 'Barclays alert: payment from your account', 'A payment of £45.00 to THAMES WATER was made from your account ending 1234 on 01 Nov.'), debit(45, 'GBP', 'THAMES WATER')],
];

for (const [bank, e, want] of ALERTS) {
  test(`bank alert: ${bank}`, () => assert.deepEqual(read(e), want));
}

test('an unknown bank is read when it calls itself one and names your account', () => {
  const body = 'Dear Customer, your account ****9876 has been debited with USD 18.00 at CORNER SHOP on 01/11/2026.';
  assert.deepEqual(read(mail('Sample Bank <alerts@samplebank.example>', 'Debit alert', body)), debit(18, 'USD', 'CORNER SHOP'));
  // Without your account or card in it, an alert-looking mail from a stranger isn't trusted.
  assert.equal(parseEmail(mail('Deals <alerts@deals.example>', 'Purchase alert', 'You spent $10.00 at CORNER SHOP.')), null);
});

test('money in, balances, codes, statements and bank adverts stay out', () => {
  assert.equal(parseEmail(mail('KCB Bank <alerts@kcbgroup.com>', 'KCB Transaction Alert', 'Dear Customer, your KCB account ending 5678 has been credited with KES 10,000.00 from JOHN DOE on 01/11/2026.')), null);
  assert.equal(parseEmail(mail('FNB <inContact@fnb.co.za>', 'FNB inContact', 'FNB :-) R1,000.00 received into Cheq a/c..123456 from J DOE. Avail R5,321.00.')), null);
  assert.equal(parseEmail(mail('Stanbic Bank Ghana <stanbicbank.ealerts@stanbic.com>', 'Stanbic Bank Ghana', 'Your Account XX1234 has been credited with GHS 2500.00 on 30/10/26 17:42:40.Ref:Settlement. Your available balance is GHS 5287.41.')), null);
  // The balance is never the amount.
  assert.equal(read(mail('Equity Bank <alerts@equitybank.co.ke>', 'Transaction Alert', 'Your available balance is KES 9,000.00 after a debit of KES 500.00 at JAVA HOUSE from account ****1234.'))?.amount, 500);
  assert.equal(parseEmail(mail('HDFC Bank <alerts@hdfcbank.net>', 'OTP for your transaction', 'Your OTP for the transaction of Rs.500.00 at AMAZON is 123456.')), null);
  assert.equal(parseEmail(mail('HDFC Bank <alerts@hdfcbank.net>', 'Transaction alert', 'Your OTP for the transaction of Rs.500.00 at AMAZON is 123456. Do not share it.')), null);
  assert.equal(parseEmail(mail('Absa <estatements@absa.co.za>', 'Your Absa e-Statement is ready', 'Closing balance R1,234.00. Purchases R560.00 at various merchants.')), null);
  assert.equal(parseEmail(mail('Standard Chartered <ghstandardchartered@sc.com>', 'Careful- it just might be', 'Get 10% cashback on every purchase of GHS 100 or more at Shoprite with your card ending 1234.')), null);
  assert.equal(parseEmail(mail('Standard Chartered <ghstandardchartered@sc.com>', 'Save More. Earn More. Grow More.', 'Open a savings account with GHS 50 today.')), null);
  // A bare transfer, with no payee, stays unguessed (it may be between your own accounts).
  assert.equal(parseEmail(mail('Stanbic Bank Ghana <stanbicbank.ealerts@stanbic.com>', 'Stanbic Bank Ghana', 'Your Account XX1234 has been debited with GHS 180.00 on 11/11/26 16:49:01.Ref:M26111100000000. Your available balance is GHS 3727.68.')), null);
});

test('receipts from a service we know are never read as a bank alert', () => {
  const t = parseEmail(mail('Spotify <no-reply@spotify.com>', 'Your Spotify Premium receipt', 'Card ending 1234 was charged\nTotal paid £11.99'));
  assert.equal(t?.merchant, 'SPOTIFY');
  assert.equal(t?.amount, 11.99);
});
