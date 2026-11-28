/// <reference types="node" />
// Provisional fixtures modelled on the formats used in the designs. Replace and
// extend with real (redacted) MoMo and bank messages before trusting the parser.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { normaliseMerchant, parseBalance, parseCashOut, parseSms, senderPatterns } from '../sms-parser.ts';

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

test('MoMo "OVA" is a word, not the payee', () => {
  const store = real('MobileMoney', 'Payment for GHS42.00 to OVA for Payswitch instore service .Current Balance: GHS 118.20 Transaction Id: 71234567895 Fee charged: GHS0Tax Charged 0Download the MoMo App for a Faster & Easier Experience.');
  assert.equal(store?.merchant, 'PAYSWITCH IN-STORE');
  assert.equal(store?.amount, 42);
  const tekpay = real('MobileMoney', 'Payment for GHS15.00 to TekPay OVA.Current Balance: GHS 103.20 Transaction Id: 71234567896 Fee charged: GHS0Tax Charged 0Download the MoMo App for a Faster & Easier Experience.');
  assert.equal(tekpay?.merchant, 'TEKPAY');
  const bundle = real('MobileMoney', 'Payment for GHS50.00 to Broadband Bundle OVA.Current Balance: GHS 53.20 Transaction Id: 71234567897 Fee charged: GHS0Tax Charged 0Download the MoMo App for a Faster & Easier Experience.');
  assert.equal(bundle?.merchant, 'BROADBAND BUNDLE');
  // Money in through an OVA is not a payment.
  assert.equal(real('MobileMoney', 'Payment received for GHS 200.00 from Transfer-To Remittance OVA .  Current Balance: GHS 253.20 . Available Balance: GHS 253.20 Reference: Claim payment from MOMO. Transaction ID: 71234567898.'), null);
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

// Beyond Ghana. Public samples (GitHub fixtures and forum posts, see the research notes); names and
// numbers the sources left in are swapped for JOHN DOE / 07… placeholders, everything else verbatim.
const pay = (sender: string, body: string, home?: string) => parseSms(sender, body, at, home);
const pick = (t: ReturnType<typeof parseSms>) => t && { amount: t.amount, currency: t.currency, merchant: t.merchant, date: t.date, source: t.source };

test('Kenya M-PESA: send money, paybill, till, airtime', () => {
  const sent = pay('MPESA', 'SJ94J7IV2W Confirmed. Ksh2,000.00 sent to JOHN DOE 0712345678 on 9/10/24 at 9:18 PM. New M-PESA balance is Ksh35,061.37. Transaction cost, Ksh33.00. Amount you can transact within the day is 488,710.00. Thank you for being our valued customer, we appreciate you.');
  assert.deepEqual(pick(sent), { amount: 2000, currency: 'KES', merchant: 'JOHN DOE', date: '2024-10-09', source: 'mpesa' });
  assert.equal(sent?.fee, 33);
  assert.equal(sent?.reference, 'SJ94J7IV2W');
  assert.deepEqual(pick(pay('MPESA', 'RJ88X73LT0 Confirmed. Ksh100.00 sent to DTB Account for account 170731 on 8/10/23 at 4:02 PM New M-PESA balance is Ksh0.00. Transaction cost, Ksh0.00.Amount you can transact within the day is 499,900.00. Pay your water/KPLC bill conveniently using M-PESA APP or use Paybill option on Lipa Na M-PESA.')), { amount: 100, currency: 'KES', merchant: 'DTB ACCOUNT', date: '2023-10-08', source: 'mpesa' });
  assert.equal(pay('MPESA', 'RKS5N3G1WP Confirmed. Ksh20.00 sent to Safaricom Limited for account on 28/11/23 at 10:35 PM. New M-PESA balance is Ksh5,321.73. Transaction cost, Ksh0.00.')?.merchant, 'SAFARICOM');
  const till = pay('MPESA', 'RLK8P74ZIE Confirmed. Ksh250.00 paid to JOHN DOE.. on 20/12/23 at 4:14 PM.New M-PESA balance is Ksh1,142.42. Transaction cost, Ksh0.00. Amount you can transact within the day is 499,560.00. To move money from bank to M-PESA, dial *334#>Withdraw>From bank to MPESA');
  assert.deepEqual(pick(till), { amount: 250, currency: 'KES', merchant: 'JOHN DOE', date: '2023-12-20', source: 'mpesa' });
  assert.equal(pay('MPESA', 'TKA1B2C3D4 confirmed.You bought Ksh200.00 of airtime on 31/10/25 at 2:01 PM.New M-PESA balance is Ksh77,777.77. Transaction cost, Ksh0.00.')?.merchant, 'AIRTIME');
});

test('Kenya M-PESA: money in and Fuliza overdrafts are not spending', () => {
  assert.equal(pay('MPESA', 'RLB7TZGONF Confirmed.You have received Ksh4,000.00 from KCB 1 501901 on 11/12/23 at 12:06 PM New M-PESA balance is Ksh4,000.00.  Separate personal and business funds through Pochi la Biashara on *334#.'), null);
  assert.equal(pay('MPESA', 'SD38YVVQ1A Confirmed. Fuliza M-PESA amount is Ksh 1443.39. Interest charged Ksh 14.44. Total Fuliza M-PESA outstanding amount is Ksh 1457.83 due on 03/05/24.'), null);
  assert.deepEqual(parseBalance('MPESA', 'SJ94J7IV2W Confirmed. Ksh2,000.00 sent to JOHN DOE 0712345678 on 9/10/24 at 9:18 PM. New M-PESA balance is Ksh35,061.37. Transaction cost, Ksh33.00.', at), { source: 'mpesa', amount: 35061.37, at });
});

test('Kenya Airtel Money', () => {
  assert.deepEqual(pick(pay('AirtelMoney', 'P3RAIQM1E4N. Ksh 20 sent to JANE DOE 254722000111 on 16/09/26 11:20 AM. Bal:Ksh 170.0')), { amount: 20, currency: 'KES', merchant: 'JANE DOE', date: '2026-09-16', source: 'airtelmoney' });
  assert.equal(pay('AirtelMoney', 'U3RAGOD5ZEU. Ksh 200 received from JOHN DOE 254733000222 on 15/09/26 10:28 AM. Bal:Ksh 390.0'), null);
});

test('Tanzania M-Pesa, English and Swahili', () => {
  const kikoba = pay('M-Pesa', 'DFF9B1DSI4 Confirmed. Tsh5,000.00 sent to M-KOBA for account i2ZCoANa3yFQGHNN on 15/6/26 at 7:53 pm Total fee Tsh0.00 (M-Pesa fee Tsh0.00 + Government Levy Tsh0.00). Balance is Tsh493.36.');
  assert.deepEqual(pick(kikoba), { amount: 5000, currency: 'TZS', merchant: 'M KOBA', date: '2026-06-15', source: 'mpesa' });
  const shop = pay('M-Pesa', 'DES9B14S4R Confirmed. Tsh7,000.00 paid to LIPA KIBUGUMO PHARMACY on 28/5/26 at 4:48 pm and charged Tsh500.00.New M-Pesa balance is Tsh9,583.36.');
  assert.deepEqual(pick(shop), { amount: 7000, currency: 'TZS', merchant: 'LIPA KIBUGUMO PHARMACY', date: '2026-05-28', source: 'mpesa' });
  assert.equal(shop?.fee, 500);
  assert.deepEqual(pick(pay('M-Pesa', '7A50371P7K2 Imethibitishwa. Tsh100.00 imetumwa kwa AZAMPAY TANZANIA LIMITED kwenye akaunti namba 212990865560 tarehe 5/1/20 saa 4:28 PM. salio lako la M-Pesa ni Tsh2,100.80.')), { amount: 100, currency: 'TZS', merchant: 'AZAMPAY TANZANIA', date: '2020-01-05', source: 'mpesa' });
  assert.equal(pay('M-Pesa', '7A51371PXPH Imethibitishwa umenunua Tsh100.00 ya muda wa maongezi saa 4:33 PM Tarehe 5/1/20. Salio lako jipya la akaunti ya M-Pesa ni Tsh1,800.80.')?.merchant, 'AIRTIME');
  assert.equal(pay('M-Pesa', 'DFJ9B1FX2B confirmed. You have received a payment of Tsh4,000.00 from 922756 - TIPS-SELCOM MF on 19/6/26 at 10:38 pm. New M-Pesa balance is Tsh4,000.36'), null);
});

test('Tanzania Tigo Pesa / Mixx by Yas', () => {
  const t = pay('TIGOPESA(smsfp)', 'You have paid TSh 131,000 to DIAPERS AND WIPES SUPPLIERS. Charges TSh 2,000. VAT TSh 305. Trnx ID: 63425443091. 19/08/23 11:20. Your New balance is TSh 467,372. Thank you for using Tigo Pesa.');
  assert.deepEqual(pick(t), { amount: 131000, currency: 'TZS', merchant: 'DIAPERS AND WIPES SUPPLIERS', date: '2023-08-19', source: 'tigopesa' });
  assert.equal(t?.reference, '63425443091');
  assert.equal(t?.fee, 2000);
  assert.deepEqual(pick(pay('MixxByYas', 'Txn successful, Amt TSh 150,000 sent to Malipo ya Serikali (001001), Control No 994944606117. New Bal TSh 206. Charges TSh 2,000. TxnID: 26592309810022. 29/05/26 21:35.')), { amount: 150000, currency: 'TZS', merchant: 'MALIPO YA SERIKALI', date: '2026-05-29', source: 'tigopesa' });
  assert.equal(pay('MixxByYas', 'Transfer Successful. New balance is TSh 15,000. You have received TSh 15,000 from CRDB; JOHN DOE with TxnId: 26452334860211. 003_19ec6e42e888a9a7. 14/06/26 19:08. Every Transaction is a Winning Goal!'), null);
});

test('Uganda MTN MoMo and Airtel Money', () => {
  assert.deepEqual(pick(pay('MTNMobMoney', 'You have sent UGX 41410 to JOHN DOE, 256771234567 on 2026-06-27 16:56:59, fee: 0. Reason: . New balance: 8953. ID :41669823701.')), { amount: 41410, currency: 'UGX', merchant: 'JOHN DOE', date: '2026-06-27', source: 'mtnmomo' });
  const bank = pay('MTNMobMoney', "Y'ello. You have transferred UGX UGX 25,000 to TEST BANK LIMITED. TX Charge  UGX 1500.00. Your new balance: UGX UGX 6,017.74. Transaction ID:35298248926.");
  assert.deepEqual(pick(bank), { amount: 25000, currency: 'UGX', merchant: 'TEST BANK', date: '2026-10-22', source: 'mtnmomo' });
  assert.equal(bank?.fee, 1500);
  assert.equal(pay('MTNMobMoney', 'You have received UGX 100000 from Centenary Bank . on 2026-06-27 09:25:41. fee:0. Reason: . New balance: UGX 102113.'), null);
  const cash = parseCashOut('MTNMobMoney', 'You have withdrawn UGX 50,000 on 2026-06-27 09:35:56. Fee: UGX 1,500, Tax: UGX 250. New balance: UGX 50,363.01. Download MoMo App http://bit.ly/3KGlEJJ to get 500MBs', at);
  assert.equal(cash?.amount, 50000);
  assert.equal(cash?.currency, 'UGX');

  const paid = pay('AirtelMoney', 'PAID UGX 5,000 to TEST MERCHANT Charge UGX 0, TID 145891386684. Bal UGX 1,750 Date: 26-April-2026 10:13.');
  assert.deepEqual(pick(paid), { amount: 5000, currency: 'UGX', merchant: 'TEST MERCHANT', date: '2026-04-26', source: 'airtelmoney' });
  assert.equal(paid?.reference, '145891386684');
  assert.deepEqual(pick(pay('AirtelMoney', 'SENT.TID 152542550739. UGX 500 to JOHN DOE  256701234567. Fee UGX 100. Bal UGX 63,732. Date 26-July-2026 14:37.')), { amount: 500, currency: 'UGX', merchant: 'JOHN DOE', date: '2026-07-26', source: 'airtelmoney' });
  assert.equal(pay('AirtelMoney', 'Cash deposit of UGX 10,000 from SARAH. Balance UGX 10,037. Trans ID:152346928830. Date 23-July-2026 18:31.'), null);
});

test('Rwanda MTN MoMo and Airtel Money', () => {
  assert.deepEqual(pick(pay('M-Money', 'TxId: 73214484437. Your payment of 1,000 RWF to Jane Smith 12845 has been completed at 2024-05-10 16:31:39. Your new balance: 1,000 RWF. Fee was 0 RWF.Kanda*182*16# wiyandikishe muri poromosiyo ya BivaMoMotima, ugire amahirwe yo gutsindira ibihembo bishimishije.')), { amount: 1000, currency: 'RWF', merchant: 'JANE SMITH', date: '2024-05-10', source: 'mtnmomo' });
  const sent = pay('M-Money', '*165*S*10000 RWF transferred to Samuel Carter (250791666666) from 36521838 at 2024-05-11 20:34:47 . Fee was: 100 RWF. New balance: 28300 RWF. Kugura ama inite cg interineti kuri MoMo, Kanda *182*2*1# .*EN#');
  assert.deepEqual(pick(sent), { amount: 10000, currency: 'RWF', merchant: 'SAMUEL CARTER', date: '2024-05-11', source: 'mtnmomo' });
  assert.equal(sent?.fee, 100);
  assert.equal(pay('M-Money', 'TxId:31250055105*S*Your payment of 7,380 RWF to Aline 209683 was completed at 2026-10-15 14:37:58.  Balance: 1,319 RWF. Fee 0 RWF.*EN#')?.merchant, 'ALINE');
  assert.equal(pay('M-Money', 'You have received 2000 RWF from Jane Smith (*********013) on your mobile money account at 2024-05-10 16:30:51. Message from sender: . Your new balance:2000 RWF. Financial Transaction Id: 76662021700.'), null);

  assert.deepEqual(pick(pay('AirtelMoney', '*161*TXN ID (MP240613.0750.D09011)*S*Payment of RWF 1000 to Future Dynamic Innovations FDI Ltd - 20231 successful.Your NEW BALANCE is RWF 1640. *EN#')), { amount: 1000, currency: 'RWF', merchant: 'FUTURE DYNAMIC INNOVATIONS FDI', date: '2024-06-13', source: 'airtelmoney' });
  assert.equal(pay('AirtelMoney', '*151*Txn ID CI240415.2137.A06010*R* You have received RWF 500 from Jean Uwimana 250788123456 in MTN RWANDA.Your NEW BALANCE isRWF 3320. *EN#'), null);
});

test('Zambia Airtel Money', () => {
  assert.deepEqual(pick(pay('AirtelMoney', 'Txn. ID : LP250621.2127.B61142. Payment to AMMOBILE Account NA of ZMW 2.00 is successful. Your Airtel Money balance is ZMW 7210.66')), { amount: 2, currency: 'ZMW', merchant: 'AMMOBILE', date: '2025-06-21', source: 'airtelmoney' });
  assert.deepEqual(pick(pay('AirtelMoney', 'Money sent to JOHN DOE on 0971234567.Amount ZMW 26.00. Your bal is ZMW 3567.08.TID: PP250623.2202.A10693.')), { amount: 26, currency: 'ZMW', merchant: 'JOHN DOE', date: '2025-06-23', source: 'airtelmoney' });
});

test('Nigeria: bank debit alerts name the payee from the description', () => {
  const gtb = pay('GTBank', 'Acct: 01×××××648 ,COMM+VAT= 26.88 | Amt: NGN6,736.00 DR | Desc: USSD from 08012345678 TO BLUE RIDGE MICROFINANCE B | Avail Bal: NGN5,364.42 | Date: 01-Jan-2022 19:22');
  assert.deepEqual(pick(gtb), { amount: 6736, currency: 'NGN', merchant: 'BLUE RIDGE MICROFINANCE B', date: '2022-01-01', source: 'gtbank' });
  assert.equal(gtb?.fee, 26.88);
  assert.deepEqual(pick(pay('AccessBank', 'Debit | Amt:NGN10,050.00 | Acc:150******377 | Desc:099MJKL213070KR4/Fundstrf for BLUE RIDGE MICROFINANCE BANK | Time:03/11/2021 | Avail Bal:NGN9,340.00 | Total:NGN9,340.00')), { amount: 10050, currency: 'NGN', merchant: 'BLUE RIDGE MICROFINANCE BANK', date: '2021-11-03', source: 'accessbank' });
  assert.deepEqual(pick(pay('ZenithBank', 'Acct:221**180 | DT:22/12/2021:5:55:44AM | TRF FRM JOHN DOE TO BL | DR Amt:9,011.00 | Bal:9,411.63 | REF:1401771778')), { amount: 9011, currency: 'NGN', merchant: 'BL', date: '2021-12-22', source: 'zenith' });
  assert.deepEqual(pick(pay('FirstBank', 'Your Acct 303XXXX016 Has Been Debited with NGN7,875.00 On 25-JUN-2021 14:46:20 By FIP:MB:ZIB/BLUE RIDGE MICROFI/FBNMOBILE:. Bal: NGN430.30CR')), { amount: 7875, currency: 'NGN', merchant: 'BLUE RIDGE MICROFI', date: '2021-06-25', source: 'firstbank' });
  assert.deepEqual(pick(pay('UBA', 'Txn: Debit | Ac:2XX..20X | Amt:NGN 500.00 | Des:Web Pur @ -BET9JA/1129063617 PSTK LAN | Date:15-May-2021 09:16 | Bal:NGN 764.77 | Download /newUBAapp')), { amount: 500, currency: 'NGN', merchant: 'BET9JA', date: '2021-05-15', source: 'uba' });
  assert.deepEqual(pick(pay('UnionBank', 'Acct: **7828 | DR: NGN1,000.00, COM+VAT:107.5 | Desc: UnionMobile/QT PYMT Benin Electricity Distribution Com | DT: 04/APR/2022 00:37:53')), { amount: 1000, currency: 'NGN', merchant: 'BENIN ELECTRICITY DISTRIBUTION COM', date: '2022-04-04', source: 'unionbank' });
});

test('Nigeria: credits, and a balance ending in CR, are not debits', () => {
  assert.equal(pay('FirstBank', 'Your Acct 312XXXX518 Has Been Credited with NGN24,000.00 On 23-FEB-2022 15:28:26 By FIP: FCM/JOHN DOE/Employee Salary. Bal:NGN1,900,645.25CR'), null);
  assert.equal(pay('GTBank', 'Acct: ******** | Amt: 3,000.00 CR | Desc: |Transfer from JOHN DOE to |Online to GTBank Plc|JOHN DOE ok|STERLING|I | Avail Bal: 3,600.74'), null);
});

test("Orange Money: Cameroon, Côte d'Ivoire, Burkina Faso, Guinea", () => {
  assert.deepEqual(pick(pay('OrangeMoney', 'Paiement de CAMPOST reussi par 655000111 MBARGA TCHOUA. ID transaction:MP261020.1639.A03674, Montant:110000 FCFA. Solde: 193265.85 FCFA.', 'XAF')), { amount: 110000, currency: 'XAF', merchant: 'CAMPOST', date: '2026-10-20', source: 'orangemoney' });
  assert.equal(pay('OrangeMoney', 'Orange Money CANAL+ Paiement Orange Money reussi. Montant : 10700 FCFA Frais : 0 FCFA  ID : MP260623.1633.D56935 Nouveau solde : 45233.53 FCFA', 'XAF')?.merchant, 'CANAL');
  assert.equal(pay('OrangeMoney', 'Rechargement reussi. Montant de la transaction: 5000 FCFA, ID transaction: RC261005.0820.A23934, Frais: 0 FCFA, Commission: 0 FCFA, Nouveau solde: 92469.42 FCFA')?.merchant, 'AIRTIME');
  assert.deepEqual(pick(pay('OrangeMoney', 'Transfert de 3500.00 F vers JOHN DOE 0700000000 . Frais : 0.00F. Ref : PP261015.1208.C05734. Solde:0.00 F. Vos paiements sont a 0F. Orange Money CI vous remercie.', 'XOF')), { amount: 3500, currency: 'XOF', merchant: 'JOHN DOE', date: '2026-10-15', source: 'orangemoney' });
  assert.deepEqual(pick(pay('OrangeMoney', 'Cher client, vous avez transfere 25,000.00 FCFA au numero 70000000,JOHN DOE. Votre solde est de  18002.3502 FCFA. ID Trans: PP260407.0042.95787716. Pour toute reclamation contactez par appel le 127 ou whatsapp 07000121. Orange Money BF')), { amount: 25000, currency: 'XOF', merchant: 'JOHN DOE', date: '2026-04-07', source: 'orangemoney' });
  const gn = pay('OrangeMoney', 'Bonjour,vous venez d efectuar un paiement de 100000.00GNF chez SOCIETE PAY CARD.Frais 1000.00GNF, Nouveau Solde 1380250.00GNF, Ref :MP261001.2105.A67342. Orange Money vous remercie.');
  assert.deepEqual(pick(gn), { amount: 100000, currency: 'GNF', merchant: 'SOCIETE PAY CARD', date: '2026-10-01', source: 'orangemoney' });
  assert.equal(gn?.fee, 1000);
  // Money in.
  assert.equal(pay('OrangeMoney', 'Transfert de 1000.00F recu de JOHN DOE 0700000000. Ref :PP261015.1221.B08341. Solde : 215128.00F. Vos transferts et paiements sont a 0F. OMCI vous remercie.'), null);
  assert.equal(pay('OrangeMoney', 'Depot effectue par 658000222 NJOYA TRADING to 655000111 MBARGA TCHOUA. Informations detaillees: Montant de transaction : 32400 FCFA, ID transaction : CI261021.0751.A38404, Nouveau Solde : 225665.85 FCFA.'), null);
  assert.equal(pay('OrangeMoney', 'Vous avez recu 1,800.00 FCFA du 57652730,MARIE CLAIRE. Le solde de votre compte est de 94271.9101 FCFA Trans ID: PP260316.2147.19371398.'), null);
});

test('MTN MoMo in French: Cameroon and Congo', () => {
  assert.deepEqual(pick(pay('MobileMoney', 'Votre paiement de 1500 XAF a MTNC AIRTIME a ete effectue le 2026-09-02 07:22:56. Votre nouveau solde: 569 XAF. Frais: 0 XAF. Message: -. Transaction Id: 36175989917.')), { amount: 1500, currency: 'XAF', merchant: 'MTNC AIRTIME', date: '2026-09-02', source: 'mtnmomo' });
  const sent = pay('MobileMoney', "Transfert de 45544 FCFA effectue avec succes a PAUL EBOT AYUK (237678000666) le 2026-10-10 15:24:11. FRAIS 95 FCFA. transaction Id: 34319965108. Reference: . Nouveau solde est: 11713 FCFA. C'est la Rentrée...MoMo Te Gère !", 'XAF');
  assert.deepEqual(pick(sent), { amount: 45544, currency: 'XAF', merchant: 'PAUL EBOT AYUK', date: '2026-10-10', source: 'mtnmomo' });
  assert.equal(sent?.fee, 95);
  assert.equal(pay('MobileMoney', 'Vous avez paye 320 FCFA pour leap. Frais: 0 FCFA.Solde: 493 FCFA. ID: 1234567890.Vous avez gagne 0points pour la promo Sepela na MoMo Ed2.', 'XAF')?.merchant, 'LEAP');
  assert.equal(pay('MobileMoney', 'Vous avez envoye 1552 FCFA a JEAN PAUL MOUKALA 242060000000 le 2026-10-03 23:27:12. Solde: 12398 FCFA. ID: 1234567890', 'XAF')?.merchant, 'JEAN PAUL MOUKALA');
  assert.equal(pay('MobileMoney', "Vous avez recu 2054 XAF de BERTRAND ALICE KAMGA NOUMBI (237679000555) sur votre compte mobile money à 2026-10-14 19:19:58. Message de l'expéditeur: . Votre nouveau solde: 21321 XAF. FRAIS: FCFA 0. Financial Transaction Id: 34802350320."), null);
});

test('Moov Money, Mixx by Yas Togo, Airtel Congo', () => {
  const moov = pay('MoovMoney', '15/10/2026 à 12:11:18\nVous avez envoye 5 200 FCFA du 0100000000 - REVENDEUR/DGC vers le 2250700000000 - JOHN DOE.\nCommission de la transaction 16 FCFA.\nRef: DJF788N6OD \nVotre nouveau solde MOOV MONEY est de 101 532 FCFA.');
  assert.deepEqual(pick(moov), { amount: 5200, currency: 'XOF', merchant: 'JOHN DOE', date: '2026-10-15', source: 'moovmoney' });
  assert.equal(moov?.fee, 16);
  assert.equal(parseBalance('MoovMoney', moov ? '15/10/2026 à 12:11:18\nVous avez envoye 5 200 FCFA du 0100000000 - REVENDEUR/DGC vers le 2250700000000 - JOHN DOE.\nVotre nouveau solde MOOV MONEY est de 101 532 FCFA.' : '', at)?.amount, 101532);
  assert.deepEqual(pick(pay('MixxByYas', 'Vous avez payé 14 574 FCFA a CEET (reference: 01001, string), le 24-05-24 06:14. Frais: 0 FCFA. Nouveau solde: 12 345 FCFA. Ref: 9876543210.')), { amount: 14574, currency: 'XOF', merchant: 'CEET', date: '2024-05-24', source: 'tigopesa' });
  assert.deepEqual(pick(pay('AirtelMoney', 'Ref: MP260816.1126.A00003. Paiement de CFA 2500.00 a CANAL PLUS. Pour 100000000000M2500M  Frais: CFA 125.00. Solde: CFA 69.25.', 'XAF')), { amount: 2500, currency: 'XAF', merchant: 'CANAL PLUS', date: '2026-08-16', source: 'airtelmoney' });
  assert.equal(pay('AirtelMoney', 'Trans.ID:CI260812.0956.A00001 Vous avez recu 1500.00 CFA du 060000000 de 1000000. Solde actuel: 1569.25 CFA.'), null);
});

test('India: senders with operator prefixes and suffixes', () => {
  for (const s of ['VM-HDFCBK', 'AX-ICICIT-S', 'JD-SBIUPI', 'JDSBICRD', 'AD-INDUSIND-S', 'VK-CANBNK-S', 'Kotak Mahindra Bank']) assert.ok(parseSms(s, 'x', at) === null && senderPatterns.some((p) => new RegExp(p, 'i').test(s)), s);
});

test('India: UPI, card, AutoPay and NACH debits', () => {
  const cases: [string, string, string, number][] = [
    ['VM-HDFCBK', 'Sent Rs.1,250.50 From HDFC Bank A/C *1234 To PRIYA SHARMA On 22/10/26 Ref 429800001111 Not You? Call 18002586161/SMS BLOCK UPI to 7308080808', 'PRIYA SHARMA', 1250.5],
    ['VM-HDFCBK', 'Rs.300.00 debited from a/c **1234 on 21-10-26 to VPA amit.v@okicici(UPI Ref No 429800002222). Not you? Call on 18002586161 to report', 'AMIT V', 300],
    ['VM-HDFCBK', 'UPI Mandate: Sent Rs.199.00 from HDFC Bank A/c 1234 To ACME Stores 01/01/26 Ref 334455667788', 'ACME STORES', 199],
    ['VM-HDFCBK', 'AutoPay (E-mandate) Successful! For ACME Current Txn Amt: Rs.649.00 Date:01/01/26 Via: E-mandate on HDFC Bank Debit Card xx1234 TnC', 'ACME', 649],
    ['VM-HDFCBK', 'Spent Rs.572.25 On HDFC Bank Card 0000 At ..SAMPLE CAFE HOUSE On 2026-11-22:08:26:20.Not You? To Block+Reissue Call 0000000000/SMS BLOCK CC 0000 to 0000000000', 'SAMPLE CAFE HOUSE', 572.25],
    ['VM-HDFCBK', 'ALERT:Rs.120.00 spent via Debit Card xx1234 at ACME on Aug 1 26 9:00AM without PIN/OTP.Not you?Call 18001234567.', 'ACME', 120],
    ['ICICIB', 'ICICI Bank Acct XX051 debited for Rs 180.00 on 10-Nov-25; DINDUGAL ORIGIN credited. UPI:568069174081. Call 18002662 for dispute. SMS BLOCK 051 to 9215676766. 06:33 PM', 'DINDUGAL ORIGIN', 180],
    ['JM-ICICIT-S', 'INR 500.00 spent using ICICI Bank Card XX5678 on 06-Sep-25 on Swiggy. Avl Limit: INR 1,50,000.00.', 'SWIGGY', 500],
    ['AX-ICICIT-S', 'Your account has been debited with Rs 649.00 towards Netflix Entertainment Ser for AutoPay MERCHANTMANDATE. RRN 421723106963. Avl Bal Rs 10,000.00-ICICI Bank', 'NETFLIX', 649],
    ['AX-ICICIT-S', 'ICICI Bank Acc XX710 debited Rs. 4,500.00 on 10-Nov-26 InfoACH*BAJAJ FINSERV EMI.Avl Bal Rs. 50,000.00.To dispute call 0000000000', 'BAJAJ FINSERV EMI', 4500],
    ['JD-SBIUPI', 'Dear UPI user A/C X5678 debited by 450.0 on date 24Oct26 trf to RAHUL KUMAR Refno 429812340000. If not u? call 1800111109. -SBI', 'RAHUL KUMAR', 450],
    ['JD-SBICRD-S', 'Rs.499.00 spent on your SBI Credit Card ending with 1234 at JIOPOSTPAID on 15/11/26. Trxn. not done by you? Report at https://sbicard.com/Dispute', 'JIOPOSTPAID', 499],
    ['VMSBIDCM', 'Dear Customer, Payment of Rs 199 for ACME e-mandate SiHubId Ab12Cd34 has been processed successfully on your SBI Debit card ending 1234.', 'ACME', 199],
    ['AX-AXISBK-S', 'Debit INR 349.00 A/c no. XX7788 24-10-26 08:15:42 UPI/P2M/429811114444/BLINKIT Not you? SMS BLOCKUPI Cust ID to 919951860002 Axis Bank', 'BLINKIT', 349],
    ['AX-AXISBK-S', 'Spent INR 1568 using Axis Bank Credit Card no. XX1234 on 24-10-26 11:07:10 IST at BLINKIT. Avl limit: INR 50999.49. Not you? SMS BLOCK 1234 to +919951860002.', 'BLINKIT', 1568],
    ['JD-KOTAKB-S', 'Sent Rs.15.00 from Kotak Bank AC X1234 to paytmqr288005050101t74afkchmxjd@paytm on 14-10-25.UPI Ref 1234567890. Not you, https://kotak.com/KBANKT/Fraud', 'UPI PAYMENT', 15],
    ['TX-KOTAKB-S', 'INR 20 spent on Kotak Credit Card x5236 on 23-JAN-2026 at UPI-638903921672-CORN. Avl limit INR 73733.02 Fraud? https://www.kotak.bank.in/KBANKT/querytxn', 'CORN', 20],
    ['VM-BOBCRD-S', 'ALERT: INR 1,500.00 is spent on your BOBCARD ending 1234 at AMAZON on 25-11-2024 10:30:00. Available credit limit is Rs 42,981.46 -Bank of Baroda', 'AMAZON', 1500],
    ['VM-PNBSMS-S', 'A/c X0000 debited INR 125.00 Dt 01-01-26 12:00:00 to Swiggy thru UPI:000000000001..Bal INR 9000.00-PNB', 'SWIGGY', 125],
    ['VK-CANBNK-S', 'Dear Customer, Acct XXX123 Dr. INR 260.00 on 06/07/26 to SAMPLE MART; UPI: 123456789012; Bal INR 12,345.67.Not you? SMS BLOCKUPI to XXXXXXXXXX-CanaraBank', 'SAMPLE MART', 260],
    ['JM-IDFCFB-S', 'Your A/c XX4614 debited by Rs. 1,172.06 on 15/01/26; REDBUS credited. RRN 060649915527. Available balance Rs. 9,134.15. Team IDFC FIRST Bank', 'REDBUS', 1172.06],
    ['BM-IDFCBK-S', 'Your A/C XXXXXXX2211 is debited by INR 899.00 on 24/10/26 21:10. New Bal :INR 4,101.00. UPI Ref 429877771111 to netflix@ybl. -IDFC FIRST Bank', 'NETFLIX', 899],
    ['CP-YESBNK-S', 'INR 404.36 spent on YES BANK Card X3349 @UPI_C N S FUEL PORT 24-08-2025 06:17:25 pm. Avl Lmt INR 211,476.24. SMS BLKCC 3349 to 9840909000 if not you', 'C N S FUEL PORT', 404.36],
    ['AD-INDUSIND-S', 'INR 1,250.00 spent on IndusInd Card XX1234 on 14-06-2026 04:21:45 pm at INSTAMART. Avl Lmt: INR 48,750.00. To dispute, call 18602677777/SMS BLOCK 1234 to 5676757', 'INSTAMART', 1250],
    ['VM-PAYTMB', 'Paid Rs.85 to Chai Point from Paytm Payments Bank a/c XX9900. UPI Ref:429888881111. For queries visit paytm.com/care', 'CHAI POINT', 85],
    ['JD-PHONPE-S', "You've paid Rs.14.36 via PhonePe wallet for SAMPLE KIRANA STORE. Not you? Call us on 022-00000000. Remaining balance: Rs.0. To top-up click https://phone.pe/PHONPE/ws", 'SAMPLE KIRANA STORE', 14.36],
  ];
  for (const [sender, body, merchant, amount] of cases) {
    const t = pay(sender, body);
    assert.equal(t?.merchant, merchant, body);
    assert.equal(t?.amount, amount, body);
    assert.equal(t?.currency, 'INR', body);
  }
  // A foreign card spend keeps its currency.
  assert.equal(pay('BM-IDFCBK-S', 'Transaction Successful! USD 99.99 spent on your IDFC FIRST Bank Credit Card ending XX5678 at NETFLIX on 15-MAR-2025 at 10:00 AM Avbl Limit: INR 25000.00')?.currency, 'USD');
  assert.equal(pay('JD-SBIUPI', 'Dear UPI user A/C X5678 debited by 450.0 on date 24Oct26 trf to RAHUL KUMAR Refno 429812340000. If not u? call 1800111109. -SBI')?.date, '2026-10-24');
});

test('India: money in and debits announced ahead of time are not spending', () => {
  const notSpent: [string, string][] = [
    ['VM-HDFCBK', 'Rs.450.00 credited to HDFC Bank A/c XX1234 on 25-10-26 from VPA rahul@okaxis (UPI 429987654321)'],
    ['JD-KOTAKB-S', 'Received Rs.250.00 in your Kotak Bank AC X3333 from john.doe@oksbi on 14-10-25.UPI Ref 2222222222. Not you, https://kotak.com/KBANKT/Fraud'],
    ['AX-ICICIT-S', 'ICICI Bank Account XX566 credited:Rs. 18,832.00 on 28-Feb-25. Info INF*000169831922*IQBO SAL FE. Available Balance is Rs. 28,076.14.'],
    ['AX-ICICIT-S', 'Your account will be debited with Rs 649.00 on 03-Oct-25 towards Netflix Entertainment Ser for AutoPay MERCHANTMANDATE, RRN 421723106963-ICICI Bank.'],
    ['VM-HDFCBK', 'E-Mandate!\nRs.3821.00 will be deducted on 02/03/26, 00:00:00\nFor Rentomojo mandate\nUMN 6cc417efb7894c0593866a09c8716737@ybl\nMaintain Balance\n-HDFC Bank'],
    ['JD-SBIUPI', 'Dear UPI User, UPI AutoPay for ACME Stores debit of Rs.499.00 is scheduled on .05/01/26 acme@okhdfcbank. Please ensure sufficient balance in your account. -SBI'],
  ];
  for (const [sender, body] of notSpent) assert.equal(pay(sender, body), null, body);
});

// Ads from the wallets and banks themselves (anonymised, modelled on Ghana's): never a payment, even when they name
// an amount and a way to pay. Bernard: "the parser picks up promotional message and thinks its a transaction".
test('promotional texts are not payments', () => {
  const ads: [string, string][] = [
    ['MobileMoney', "Y'ello! Make a payment of GHS 10 or more with MoMo Pay and get 5% cashback. Dial *170# to start."],
    ['MobileMoney', 'Win up to GHS 1,000 every week when you pay with MoMo. The more you pay, the more chances. Hurry!'],
    ['T Cash', 'Buy any bundle of GHS 10 with Telecel Cash and get 2GB bonus data. Valid till 30th Nov.'],
    ['T Cash', 'Send money to any network this weekend and pay GHS 0 fees on transfers up to GHS 100.'],
    ['AT Money', 'Pay your ECG bill of GHS 50 or more with AT Money and get GHS 5 back. Promo ends Sunday.'],
    ['Ecobank', 'Get 20% off at Shoprite when you pay with your Ecobank card this December. Ts&Cs apply.'],
    ['CalBank', 'Dear Customer, enjoy zero fees on transfers to mobile money this festive season. Visit www.calbank.net'],
    ['MobileMoney', 'Your payment of GHS 20.00 could earn you a free ride! Pay for Bolt with MoMo today.'],
    ['Stanbic', 'Shop now and spend GHS 200 with your Stanbic card to win a trip to Dubai. Learn more: https://stanbic.example/promo'],
  ];
  for (const [sender, body] of ads) assert.equal(real(sender, body), null, body);
});

test('a real payment with an advert after it is still a payment', () => {
  const t = real('MobileMoney', 'Payment made for GHS 20.00 to BOLT. Current Balance: GHS 873.20. Transaction ID: 61377413. Get 5% cashback when you pay with MoMo Pay. Dial *170#.');
  assert.equal(t?.merchant, 'BOLT');
  assert.equal(t?.amount, 20);
});

test('a wallet text with an amount but no shop and no receipt marks is not a payment', () => {
  assert.equal(real('MobileMoney', 'Make your payment of GHS 5 today and enjoy more with MoMo.'), null);
  assert.equal(real('T Cash', 'Your purchase of GHS 10 airtime gives you 20% more this weekend only.'), null);
  // A real one with no payee still counts, named after the wallet, because it reads as a receipt.
  assert.equal(real('MobileMoney', 'Payment of GHS 5.00 was successful. Current Balance: GHS 80.00. Transaction ID: 7713.')?.merchant, 'MTN MOMO PAYMENT');
});

// The two the app counted on Bernard's phone (Stanbic Visa ads, April and May 2026; names taken out).
test('bank card ads with a spend target are not payments', () => {
  assert.equal(real('Stanbic', 'Dear Customer, \nFrom a Visa card payment to a seat at the 2026 FIFA World Cup - spend GHS 6,000 across 3 international transactions, online or via POS, for a chance to win, thanks to Visa.'), null);
  assert.equal(real('Stanbic', 'Dear Customer,\nImagine viewing the FIFA World Cup live? Use your Stanbic Visa card for at least 3 international (online/POS) transactions totalling GHS6,000+ by May 22 and stand the chance to win an all-expense paid trip to watch the world cup! Tap, Spend & Win'), null);
});
