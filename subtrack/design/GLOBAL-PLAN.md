# subtrack beyond Ghana: plan

Goal: anyone, anywhere, can install subtrack. They get their own currency everywhere, and automatic detection where their country's payments leave a trace on the phone.

## What's already in our favour
- Every on-screen amount goes through one formatter (`cedi()` / `cediShort()` in `domain/money.ts`, about 90 call sites in 30 files). Changing the currency there changes it everywhere.
- Detection is already split into sources: texts, app notifications, Gmail receipts and manual entry. A new country adds patterns to a source; it doesn't need a new pipeline.
- Ghanaian installs keep working unchanged: their home currency is GHS, so no stored amount has to be converted.

## Phase 1: home currency (the foundation; nothing else works without it)
1. **Home currency per user.** Any ISO currency, suggested from the phone's region, and changeable later in Settings › Currency. Every stored amount is in the home currency (today it's always cedis).
2. **Formatting.** `cedi()` becomes `money()`, which uses the home currency's symbol, decimals and number style ("£12.99", "12,99 €", "₦4,500", "KSh 1,200", "GH₵ 140"). The old "show in US dollars" switch becomes "show in another currency", at today's rate.
3. **Exchange rates.** Today the app only fetches the dollar rate. It fetches a table based on the home currency instead (open.er-api `latest/{HOME}`, once a day). Any foreign charge is converted at capture, with the original amount kept (as `$7.99` is kept today).
4. **Readers.** Text, notification and receipt readers learn $, £, €, ₦, KSh and GH₵ (and their ISO codes), in both number styles: 1,234.56 and 1.234,56. `Transaction.currency` becomes any ISO code.
5. **Onboarding.** One quiet step after Welcome: "Where are you?", with the country already picked from the phone's region. Country decides the home currency and which detection pack switches on. Design in Pencil first (new frame 02b, plus Settings › Currency 19d reworked).
6. **Copy.** Remove the Ghana-only wording ("MoMo and bank texts" becomes "payment texts and alerts" outside Ghana); the website follows.

## Phase 2: detection packs, one per market (each can run in parallel once Phase 1 has landed)
Each pack has: sender and app patterns, message wordings with tests from real samples, a known-shops table for auto-filing, and any local quirks.
- **Nigeria and Kenya (texts):** M-Pesa, Airtel Money, Opay, Moniepoint, GTBank, Access, Zenith, First Bank, Equity and KCB. ₦ and KSh.
- **UK and US (app notifications and Gmail):** Monzo, Revolut, Starling, Barclays, HSBC, Lloyds, Chase, Bank of America, Wells Fargo, Cash App, Venmo, PayPal, Amex. £ and $. Texts are rare in these markets; notifications are the main source.
- **France and eurozone (app notifications and Gmail):** BNP, Société Générale, Crédit Agricole, Boursorama, Revolut, N26, Lydia. €, French number style and French copy.
- **Anywhere else:** home currency, Gmail receipts and manual entry from day one.

## Phase 3: language
- French first (France, Belgium, francophone West Africa), then others as needed. Copy goes into a strings table; dates and numbers follow the phone's locale.

## Known limits
- **Android only.** iOS doesn't let an app read texts or other apps' notifications, so an iPhone version would detect from Gmail and manual entry only.
- **Pack samples.** Every pack needs real message samples. Real alerts (redacted) from people in each market make the parsers trustworthy; made-up formats don't.

## Order of work
1. Design: 02b country step, 19d Currency, and amount styles across key screens (Pencil, light and dark).
2. Phase 1 code, behind tests. Ghana installs must come out byte-for-byte the same.
3. Phase 2 packs as separate sessions, each with its own sample set and tests.
4. Site copy: "Track every subscription and payment, wherever you are".
