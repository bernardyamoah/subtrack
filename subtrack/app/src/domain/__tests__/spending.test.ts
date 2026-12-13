/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseCredit, parseSms, shopReceipt } from '../sms-parser.ts';
import {
  applyRule,
  byCategory,
  byPlace,
  counted,
  couldBePlan,
  dedupe,
  dropUnread,
  isOwnService,
  isPerson,
  ownTransfers,
  brandCategory,
  knownService,
  categorise,
  refilable,
  SUBSCRIPTIONS,
  expensesFrom,
  inMonth,
  isGateway,
  mergeExpenses,
  nameFromReceipts,
  settleCash,
  titleCase,
  total,
  myAmount,
  type Expense,
} from '../spending.ts';
import type { Transaction } from '../types.ts';

const at = '2026-11-01T09:15:00Z';
const tx = (merchant: string, amount: number, extra: Partial<Transaction> = {}): Transaction => ({ amount, currency: 'GHS', merchant, date: '2026-11-01', source: 'mtnmomo', ...extra });

test('known places are filed, people go under Transfers, unknown shops wait to be sorted', () => {
  assert.equal(categorise('SHOPRITE ACCRA MALL', {}), 'groceries');
  assert.equal(categorise('KFC ACCRA MALL', {}), 'eating-out');
  assert.equal(categorise('BOLT', {}), 'transport');
  assert.equal(categorise('ECG PREPAID', {}), 'bills');
  assert.equal(categorise('MTN AIRTIME', {}), 'data');
  assert.equal(categorise('KOFI MENSAH', {}), 'transfers');
  assert.equal(categorise('FRANKO TRADING ENTERPRISE', {}), 'to-sort');
});

test('your rules win over what we know', () => {
  assert.equal(categorise('KOFI MENSAH', { 'KOFI MENSAH': 'rent' }), 'rent');
  assert.equal(categorise('MELCOM', { MELCOM: 'family' }), 'family');
});

test('a payment and its fees become two entries, with stable ids', () => {
  const list = expensesFrom([tx('SHOPRITE', 186, { reference: '7790', fee: 1.75 })], {});
  assert.deepEqual(
    list.map((e) => [e.id, e.category, e.amount, e.name]),
    [
      ['sms-mtnmomo-7790', 'groceries', 186, 'Shoprite'],
      ['sms-mtnmomo-7790-fee', 'fees', 1.75, 'Fees & E-levy'],
    ],
  );
  assert.equal(expensesFrom([tx('NETFLIX', 15, { currency: 'USD' })], {}).length, 0);
});

test('merging keeps your edits, skips removed entries, newest first', () => {
  const mine: Expense = { id: 'a', date: '2026-10-30', amount: 50, category: 'giving', name: 'Church', source: 'mtnmomo', origin: 'sms', edited: true };
  const incoming: Expense[] = [
    { ...mine, category: 'to-sort' },
    { id: 'b', date: '2026-11-01', amount: 20, category: 'transport', name: 'Bolt', source: 'mtnmomo', origin: 'sms' },
    { id: 'c', date: '2026-10-31', amount: 9, category: 'fees', name: 'Fees', source: 'mtnmomo', origin: 'sms' },
  ];
  const merged = mergeExpenses([mine], incoming, ['c']);
  assert.deepEqual(
    merged.map((e) => [e.id, e.category]),
    [
      ['b', 'transport'],
      ['a', 'giving'],
    ],
  );
});

test('"always file here" moves that merchant, but not ones you set yourself', () => {
  const base = { date: '2026-11-01', amount: 500, name: 'Kofi Mensah', source: 'mtnmomo' as const, origin: 'sms' as const, merchant: 'KOFI MENSAH' };
  const list: Expense[] = [
    { ...base, id: '1', category: 'to-sort' },
    { ...base, id: '2', category: 'family', edited: true },
    { ...base, id: '3', category: 'to-sort', merchant: 'AMA' },
  ];
  assert.deepEqual(
    applyRule(list, 'KOFI MENSAH', 'rent').map((e) => e.category),
    ['rent', 'family', 'to-sort'],
  );
});

test('month totals and the category split', () => {
  const list = expensesFrom([tx('SHOPRITE', 100), tx('BOLT', 30), tx('MELCOM', 50, { date: '2026-10-20' })], {});
  const nov = inMonth(list, '2026-11');
  assert.equal(total(nov), 130);
  assert.deepEqual(
    byCategory(list).map((c) => [c.category, c.amount, c.count]),
    [
      ['groceries', 150, 2],
      ['transport', 30, 1],
    ],
  );
});

test('the parser reads transfers and fees, and skips cash-outs', () => {
  const sent = parseSms('MobileMoney', 'Payment made for GHS 500.00 to KOFI MENSAH. Current Balance: GHS 320.00. Fee charged: GHS 2.50. E-levy: GHS 5.00. Transaction ID: 7782.', at);
  assert.equal(sent?.merchant, 'KOFI MENSAH');
  assert.equal(sent?.fee, 7.5);
  const sent2 = parseSms('T-CASH', 'You have sent GHS 50.00 to AMA OWUSU. Your new balance is GHS 100.00.', at);
  assert.equal(sent2?.amount, 50);
  assert.equal(sent2?.merchant, 'AMA OWUSU');
  assert.equal(parseSms('MobileMoney', 'Cash Out made for GHS 200.00 to AGENT KWAME VENTURES. Current Balance: GHS 80.00.', at), null);
});

test('names read like the place, initialisms kept', () => {
  assert.equal(titleCase('SHOPRITE ACCRA MALL'), 'Shoprite Accra Mall');
  assert.equal(titleCase('KFC ACCRA MALL'), 'KFC Accra Mall');
  assert.equal(titleCase('ECG PREPAID'), 'ECG Prepaid');
  assert.equal(titleCase('MTN AIRTIME'), 'MTN Airtime');
  assert.equal(titleCase('AMA OWUSU'), 'Ama Owusu');
  assert.equal(titleCase('CHURCH OF PENTECOST'), 'Church of Pentecost');
});

test('airtime "to MTN" is data, pushes are transfers, gateways are flagged', () => {
  assert.equal(categorise('MTN', {}), 'data');
  assert.equal(categorise('BANKPUSH', {}), 'transfers');
  assert.equal(categorise('DIRECTPAY MTN PUSH', {}), 'transfers');
  assert.equal(categorise('EXPRESSPAY FUEL', {}), 'transport');
  assert.equal(categorise('PETRA SECURITIES ACHIEVE', {}), 'savings');
  assert.equal(isGateway('PAYSTACK'), true);
  assert.equal(isGateway('MERCHANT 593209'), true);
  assert.equal(isGateway('KOFI ADDO'), false);
});

test('a Payswitch receipt names the shop behind a gateway payment', () => {
  const receipt = shopReceipt('Payswitch', 'Your payment of GHS85.00 to Melcom - Melcom Mini Dansoman (20001234) on 2026-10-20 14:22:01 is successful. Transaction ID is 991');
  assert.deepEqual(receipt, { amount: 85, date: '2026-10-20', shop: 'MELCOM MINI DANSOMAN' });
  assert.equal(shopReceipt('Payswitch', 'Your payment of GHS40.00 to M12 Mel Dansoman Mini - GCB BA (20001234) on 2026-10-21 09:00:00 is successful.')?.shop, 'MEL DANSOMAN MINI');
  const [named, other] = nameFromReceipts([tx('OVA', 85, { date: '2026-10-20' }), tx('OVA', 85, { date: '2026-10-22' })], [receipt!]);
  assert.equal(named.merchant, 'MELCOM MINI DANSOMAN');
  assert.equal(other.merchant, 'OVA');
});

test('dollar charges convert at the rate given, and wait without one', () => {
  const usd = tx('ANTHROPIC CLA', 20, { currency: 'USD', reference: 'u1' });
  assert.equal(expensesFrom([usd], {}).length, 0);
  const [e] = expensesFrom([usd], {}, 15.5);
  assert.equal(e.amount, 310);
  assert.equal(e.usd, 20);
});

test('cash: withdrawals count, and cash you log comes off them', () => {
  const base = { source: 'mtnmomo' as const, origin: 'sms' as const, category: 'cash', name: 'Cash withdrawal' };
  const list: Expense[] = [
    { id: 'lunch', date: '2026-11-05', amount: 50, category: 'eating-out', name: 'Eating out', source: 'cash', origin: 'manual' },
    { ...base, id: 'w2', date: '2026-11-04', amount: 100 },
    { ...base, id: 'w1', date: '2026-11-02', amount: 30 },
    { ...base, id: 'oct', date: '2026-10-30', amount: 200 },
  ];
  const settled = settleCash(list);
  assert.deepEqual(
    settled.map((e) => [e.id, e.amount]),
    [
      ['lunch', 50],
      ['w2', 80],
      ['oct', 200],
    ],
  );
  assert.equal(total(inMonth(settled, '2026-11')), 130); // the 130 taken out, however it was spent
  assert.equal(categorise('CASH WITHDRAWAL', {}), 'cash');
});

test('a rescan drops text entries no longer read as spending, inside the days it read', () => {
  const e = (id: string, date: string, extra: Partial<Expense> = {}): Expense => ({ id, date, amount: 10, category: 'other', origin: 'sms', ...extra }) as Expense;
  const current = [e('kept', '2026-10-05'), e('incoming', '2026-10-06'), e('edited', '2026-10-07', { edited: true }), e('old', '2025-01-01'), e('manual-1', '2026-10-08', { origin: 'manual' })];
  const left = dropUnread(current, [e('kept', '2026-10-05')], '2026-01-01').map((x) => x.id);
  assert.deepEqual(left, ['kept', 'edited', 'old', 'manual-1']);
});

test('a read of the texts never drops mail entries, and a read of the mail never drops text entries', () => {
  const e = (id: string, source: string, extra: Partial<Expense> = {}): Expense => ({ id, date: '2026-10-05', amount: 10, category: 'other', origin: 'sms', source, ...extra }) as Expense;
  const current = [e('text', 'stanbic'), e('mail', 'gmail'), e('mail-edited', 'gmail', { edited: true }), e('mail-kept', 'gmail')];
  assert.deepEqual(
    dropUnread(current, [], '2026-01-01').map((x) => x.id),
    ['mail', 'mail-edited', 'mail-kept'],
  );
  assert.deepEqual(
    dropUnread(current, [{ id: 'mail-kept' }], '2026-01-01', true).map((x) => x.id),
    ['text', 'mail-edited', 'mail-kept'],
  );
});

test('money moved between your own accounts is not spending', () => {
  // Bank → own MoMo: the bank's debit and the wallet's credit, minutes apart.
  const outs = [
    { id: 'bank-out', amount: 500, source: 'stanbic', at: '2026-10-10T09:00:00Z' },
    { id: 'to-kofi', amount: 500, source: 'mtnmomo', at: '2026-10-10T09:05:00Z' },
    { id: 'late', amount: 300, source: 'ecobank', at: '2026-10-10T08:00:00Z' },
  ];
  const ins = [
    { amount: 500, source: 'mtnmomo', at: '2026-10-10T09:02:00Z' },
    { amount: 300, source: 'mtnmomo', at: '2026-10-10T12:00:00Z' }, // hours later: not the same money
  ];
  // The wallet's own payment to Kofi is the same source as the credit, so it isn't paired.
  assert.deepEqual([...ownTransfers(outs, ins)], ['bank-out']);
  assert.equal(isOwnService('BANKPUSH'), true);
  assert.equal(isOwnService('DIRECTPAY MTN PUSH'), true);
  assert.equal(isOwnService('SHOPRITE'), false);
});

test('credits are read for pairing; refunds and codes are not', () => {
  assert.deepEqual(parseCredit('MobileMoney', 'Payment received for GHS 500.00 from STANBIC BANK Current Balance: GHS 900.00.', '2026-10-10T09:02:00Z'), { amount: 500, source: 'mtnmomo', at: '2026-10-10T09:02:00Z' });
  assert.equal(parseCredit('Stanbic', 'Your account 1234 has been credited with GHS 350.00.', 'x')?.amount, 350);
  assert.equal(parseCredit('MobileMoney', 'Your payment of GHS 20.00 to SHOPRITE has been reversed.', 'x'), null);
  assert.equal(parseCredit('MobileMoney', 'Payment made for GHS 20.00 to KOFI MENSAH.', 'x'), null);
});

test('people are told apart from businesses, gateways and services', () => {
  for (const name of ['JENNIFER SAMUEL', 'THEOPHILUS MIAKOH YAMOAH', 'ERNESTINA AMA AKYERIFUAH YAMOAH', 'EVA OKYERE']) assert.equal(isPerson(name), true, name);
  for (const name of ['MEL DANSOMAN MINI', 'CASH LOG EMPIRE', 'ZENITH MOMO POS', 'POS INV', 'LP TOPUPLIVE C', 'PREPEEZ TECH', 'YOUTUBE PREMIUM', 'STANBIC BANK', 'NETFLIX', 'OTHER NETWORKS']) assert.equal(isPerson(name), false, name);
});

test('only plausible plans are offered as subscriptions', () => {
  for (const m of ['JENNIFER SAMUEL', 'OVA', 'PAYSTACK', 'ZEEPAYCOT', 'POS INV', 'TIGO PUSH', 'STANBIC BANK', 'BANK FEE', 'CHOPSHOP', 'PETRA SECURITIES ACHIEVE', 'GRACE MOUNTAIN MINISTRY']) assert.equal(couldBePlan(m), false, m);
  for (const m of ['PREPEEZ TECH', 'MTN DATA BUNDLE', 'SOME GYM CLUB LTD']) assert.equal(couldBePlan(m), true, m);
});

test('the AI sorter is told a rough pattern, never exact amounts or dates', async () => {
  const { hintFor, band } = await import('../ai-hint.ts');
  assert.equal(band(12), 'under GHS 20');
  assert.equal(band(64), 'GHS 50-100');
  assert.equal(band(1500), 'over GHS 1000');
  const items = [
    { date: '2026-09-25', amount: 72, source: 'mtnmomo' as const },
    { date: '2026-10-17', amount: 118, source: 'mtnmomo' as const },
    { date: '2026-11-03', amount: 64, source: 'mtnmomo' as const },
  ];
  assert.equal(hintFor(items), '3 payments, about monthly, usually GHS 50-100, paid by MoMo');
  assert.equal(hintFor([{ date: '2026-10-20', amount: 61, source: 'stanbic' }]), '1 payment, once, GHS 50-100, paid by card');
});

test('only the note you typed is taken from a text, when it is words', async () => {
  const { noteOf, withNotes } = await import('../ai-hint.ts');
  assert.equal(noteOf('Payment made for GHS 500.00 to KOFI. Current Balance: GHS 9. Reference: rent nov. Transaction ID: 7782.'), 'rent nov');
  assert.equal(noteOf('Payment made for GHS 64.00 to MEL. Reference: 1. Transaction ID: 712.'), undefined);
  assert.equal(noteOf('Payment made for GHS 20.00 to X. Reference: payment. Transaction ID: 1.'), undefined);
  assert.equal(withNotes('2 payments, once, GHS 50-100, paid by MoMo', ['provisions', 'provisions', undefined]), '2 payments, once, GHS 50-100, paid by MoMo, note provisions');
});

test('one transaction is one entry, however it was keyed', () => {
  const e = (id: string, extra: Partial<Expense> = {}): Expense => ({ id, date: '2026-10-10', amount: 54, category: 'transfers', merchant: 'EVA OKYERE', name: 'Eva Okyere', source: 'mtnmomo', origin: 'sms', ...extra }) as Expense;
  // The same text, keyed the old way (no transaction number) and the new way.
  const old = e('sms-mtnmomo-2026-10-10-EVA_OKYERE-54', { category: 'family', edited: true, note: 'school' });
  const now = e('sms-mtnmomo-91268087844', { ref: '91268087844' });
  const left = dedupe([old, now, e('sms-mtnmomo-2026-10-10-EVA_OKYERE-54-fee', { merchant: undefined, category: 'fees' })]);
  assert.deepEqual(
    left.map((x) => x.id),
    ['sms-mtnmomo-91268087844'],
  );
  // Your filing on the old copy moves to the one that stays.
  assert.equal(left[0].category, 'family');
  assert.equal(left[0].note, 'school');
  // Two real payments (different transaction numbers) both stay.
  const two = dedupe([e('a', { ref: '91268000001' }), e('b', { ref: '91268000002' })]);
  assert.equal(two.length, 2);
  // An old short reference isn't a transaction number.
  assert.equal(dedupe([e('x', { ref: '1' }), e('y', { ref: '91268087844' })]).length, 1);
  // Typed-in entries are never folded.
  assert.equal(dedupe([e('m1', { origin: 'manual' }), e('m2', { origin: 'manual' })]).length, 2);
});

test('the same transaction number is one payment even if its name changed', async () => {
  const e = (id: string, merchant: string): Expense => ({ id, date: '2026-10-03', amount: 186, category: 'to-sort', merchant, name: merchant, source: 'mtnmomo', origin: 'sms', ref: '71000123' }) as Expense;
  assert.equal(dedupe([e('old', 'OVA'), e('new', 'SHOPRITE ACCRA MALL')]).length, 1);
});

test('a split payment counts as your share in every total', () => {
  const e = (id: string, amount: number, extra: Partial<Expense> = {}): Expense => ({ id, date: '2026-11-21', amount, category: 'groceries', name: 'Melcom', source: 'mtnmomo', origin: 'sms', ...extra });
  const list = [e('a', 142, { share: 71 }), e('b', 42, { category: 'transport', name: 'Bolt' }), e('c', 30, { refunded: 'r1' })];
  assert.equal(myAmount(list[0]), 71);
  assert.equal(myAmount(list[1]), 42);
  assert.equal(total(list.slice(0, 2)), 113);
  assert.deepEqual(
    byCategory(list.slice(0, 2)).map((x) => [x.category, x.amount]),
    [
      ['groceries', 71],
      ['transport', 42],
    ],
  );
  assert.equal(byPlace(list.slice(0, 1))[0].amount, 71);
  // The counted log: refunds out, the share as the amount (what days, Safe to spend and Insights read).
  const c = counted(list);
  assert.deepEqual(
    c.map((x) => [x.id, x.amount]),
    [
      ['a', 71],
      ['b', 42],
    ],
  );
  assert.equal(total(c), 113);
  // Undo split: back to the full amount.
  assert.equal(total(counted([e('a', 142)])), 142);
});

test('a split survives dedupe, and counted() keeps the full amount as charged', () => {
  const e = (id: string, extra: Partial<Expense> = {}): Expense => ({ id, date: '2026-11-21', at: '2026-11-21T14:22:00Z', amount: 142, category: 'groceries', merchant: 'MELCOM', name: 'Melcom', source: 'mtnmomo', origin: 'sms', ...extra });
  const once = dedupe([e('a', { ref: '7712345' }), e('b', { ref: '7712345', share: 71, edited: true })]);
  assert.deepEqual(
    once.map((x) => [x.id, x.share]),
    [['a', 71]],
  );
  assert.deepEqual(
    counted(once).map((x) => [x.amount, x.charged]),
    [[71, 142]],
  );
});

test('a split cash withdrawal settles against logged cash by your share', () => {
  const out: Expense = { id: 'w', date: '2026-11-21', amount: 200, share: 100, category: 'cash', name: 'Cash', source: 'mtnmomo', origin: 'sms' };
  const logged: Expense = { id: 'm', date: '2026-11-21', amount: 60, category: 'groceries', name: 'Market', source: 'cash', origin: 'manual' };
  const list = counted([out, logged]);
  assert.equal(total(list), 100);
  assert.deepEqual(
    list.map((e) => [e.id, e.amount, myAmount(e)]),
    [
      ['w', 40, 40],
      ['m', 60, 60],
    ],
  );
});

test('a known service files under its brand, not Transfers, even when it reads like a name', () => {
  assert.equal(categorise('GOOGLE GEARUP', {}), SUBSCRIPTIONS);
  assert.equal(categorise('GOOGLE GEARUP', { 'GOOGLE GEARUP': 'games' }), 'games');
  // People and Google's catch-all stay as they were.
  assert.equal(categorise('KWAME MENSAH', {}), 'transfers');
  assert.equal(brandCategory('GOOGLE SOMETHING'), undefined);
  // Our own Transfers guess for a known service is looked at again; your filing never is.
  assert.equal(refilable({ category: 'transfers', merchant: 'GOOGLE GEARUP' }), true);
  assert.equal(refilable({ category: 'transfers', merchant: 'GOOGLE GEARUP', edited: true }), false);
  assert.equal(refilable({ category: 'transfers', merchant: 'KWAME MENSAH' }), false);
  // A person who shares a brand's first word stays a person, and isn't moved.
  assert.equal(categorise('CLAUDE ADJEI', {}), 'transfers');
  assert.equal(refilable({ category: 'transfers', merchant: 'CLAUDE ADJEI' }), false);
  // Read from a text, they aren't filed as that brand's plan either; the brand's own name still is.
  assert.equal(knownService('CLAUDE ADJEI'), undefined);
  assert.equal(knownService('NETFLIX')?.slug, 'netflix');
});
