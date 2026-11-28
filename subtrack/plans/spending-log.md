# Spending log: plan

Status, 1 Nov 2026: designed (Pencil rows at y 10000 and 11300) and built (phases 2–4), checked in the web preview. Not yet on the emulator or a phone.
- **Storage changed from the plan:** the log lives in its own zustand store (`subtrack.spending`, SQLite-backed localStorage) instead of an expo-sqlite table. A year of compact entries is small, and keeping it apart from the main store means it's only rewritten when spending changes. Move to a table if it gets slow on a real phone.
- **Domain:** `domain/spending.ts` (categoriser, entries from debits, merge, "always file here", totals), with tests. The parser now reads transfers ("sent to"), fees and E-levy, and skips cash-outs.
- **Data:** `data/spending.ts` (categories, capture from the inbox, linking a debit to a tracked plan, edits, rules). Capture runs in the first scan, Rescan and live sync; installs from before the log backfill on the next open.
- **Screens:** the Spending page (from Insights › All spending; no tab of its own), Log a payment, category picker, To sort deck, payment detail, category view, Categories (drag to reorder, new/edit sheet), the Home card, Add sheet, Insights switch, and the results line.
- Charges from a repeat waiting in Review don't also show in To sort.
- Not yet: search on the Spending tab (in the design), the CSV export, the widget, and budgets.

## Why

A friend's expense app (screenshots shared 1 Nov) tracks every kind of spending: Groceries, Eating out, Charity, Personal, Clothing, and Subscriptions as one category. Two things stand out:
- Every entry is typed by hand on a number pad.
- In the free tier a subscription is just "Subscriptions ₵26"; saying which service it was (a note or tag) is behind the paywall.

subtrack already does both of the hard parts for free:
- `parseSms` turns every MoMo and bank debit into a `Transaction` (amount, merchant, date, source).
- `scanInbox` then keeps only the repeats (`detectSubscriptions`) and **throws the rest away**.

So the log is mostly about keeping what we already read, sorting it into categories, and giving cash and one-offs a fast manual entry. Subscriptions stay the hero; spending is the wider layer around them.

## Decisions (recommended; confirm or change)

1. **Identity.** Subscriptions stay first. Home keeps "₵X a month on subscriptions" as its one loud element and gains a quieter "Spent in November" card that opens the log. Onboarding promise becomes "Find your subscriptions and see where the rest goes".
2. **Navigation.** A new **Spending** tab between Home and Calendar (Home, Spending, Calendar, Insights, Settings). Five tabs is the Android limit; Settings could move to Home's corner later if it feels crowded.
3. **Subscriptions are named in the log.** A Netflix charge shows as "Netflix" with its logo, filed under Subscriptions, linked to its plan. This is the direct answer to the friend's paywall complaint.
4. **Notes and tags are free.** Every entry can have a note. Tags wait for v2 (a note covers it for now).
5. **What counts as spending.**
   - Every parsed debit: purchases, merchant payments, bills, airtime and data.
   - **Transfers to people** (MoMo "sent to KOFI MENSAH") count, filed under **Transfers** until you sort them, because that's often rent, family or a trotro mate.
   - **Cash-outs don't** count (it's moving money, not spending it); the cash is spent later and logged by hand.
   - **Fees and E-levy** go under **Fees**, so you can see what MoMo costs you.
   - Credits, income and refunds are out of scope for v1 (the parser already skips them).
6. **Categories.** A default set tuned for Ghana, editable, with your own allowed ("New category", icon and colour):
   Groceries · Eating out · Transport · Data & airtime · Bills & utilities · Rent & home · Health · Personal · Clothing · Family & gifts · Giving (church, charity) · Transfers · Fees · Subscriptions (automatic) · Other.
   They use the design system's icon set and category colours, not emoji.
7. **Auto-sorting.** A merchant table files known names (Shoprite, Melcom, Max Mart → Groceries; KFC, Papaye, Chicken Republic → Eating out; Bolt, Uber, Yango → Transport; ECG, GWCL → Bills; MTN/Telecel airtime and bundles → Data & airtime). Anything else lands in **To sort**. When you file one, we ask "Always put KOFI MENSAH in Rent?" and remember it on the device.
8. **Sorting UI.** Reuse the Review swipe deck for "To sort" (one card, the message as evidence, a category row), so it feels like the subscription review you already know.
9. **Manual entry.** A sheet that opens on the amount and a number pad, with the category chip, "Today" date chip, note and paid-from underneath. Reached from the Add sheet ("Log a payment") and the Spending tab's add button. Two taps and the amount for the common case.
10. **Storage.** A year of debits is a few thousand rows, too many for the zustand JSON store. Expenses go in an **expo-sqlite** table (parsed fields only, never message text). Subscriptions, prefs and the rest stay where they are.
11. **Privacy and Play.** Unchanged: all on the device. The log fits the "SMS-based money management" declaration better than a subscription-only app does.
12. **Out of scope for v1:** budgets and limits, income, split payments, multiple currencies beyond today's USD→GHS, exports beyond the existing CSV (which gains the log).

## Data model

```ts
type Expense = {
  id: string;
  date: string;            // ISO day
  amount: number;          // cedis
  category: string;        // category id, 'to-sort' until filed
  merchant?: string;       // normalised, from the SMS
  name: string;            // what the row shows: brand name, title-cased merchant, or the category
  note?: string;
  source: PaymentSource | 'cash';
  origin: 'sms' | 'manual' | 'receipt';
  subId?: string;          // set when it's a tracked subscription's charge
  ref?: string;            // the SMS transaction reference, to avoid counting one debit twice
};
type Category = { id: string; label: string; icon: string; color: string; custom?: boolean };
type MerchantRule = { merchant: string; category: string };  // your "always file X under Y"
```

De-duplication: an SMS debit is the same expense when `ref` matches, or else when source, amount, merchant and day all match.

## Phases

### 1. Design (Pencil, Mood A) — before any code
Screens and states to draw, each in light and dark:
- **S1 Spending tab:** month switcher, month total as the hero, a category strip (bars or chips with totals), then the list grouped by day with a day total (like the friend's app, but each row has a name, a logo or category icon, and the paid-from).
- **S2 Log a payment:** amount-first number pad sheet.
- **S3 Category picker** and **S4 Manage categories** (reorder, rename, add, colour, count per category).
- **S5 Expense detail / edit:** amount, category, date, note, paid from, the message it came from, "Always file this merchant here", delete.
- **S6 To sort deck:** the Review deck with a category row.
- **S7 Category view:** one category's month, its merchants, and its list.
- **Home card:** "Spent in November" under the hero.
- **Insights:** a Subscriptions / All spending switch; the donut and trend gain the full picture.
- **Onboarding results:** one line after the stacks, "Plus 412 other payments, sorted into your spending".
- **Empty and first-run states** (no payments this month; nothing to sort), with mascot tiers as set.
- **Add sheet:** a fourth option, "Log a payment".
Log the decisions in `design/BRIEF.md` as they're made.

### 2. Data
- `domain/categorise.ts`: merchant table plus your rules → category, with unit tests on real descriptors.
- `domain/expenses.ts`: transactions → expenses, de-duplication, month and category totals, with tests.
- Parser additions: transfers to people, fees and E-levy, airtime and bundle purchases, cash-out detection (to exclude). This needs the real SMS samples.
- `data/expenses.ts`: the SQLite table, queries by month and category, and a small zustand store for categories and rules.

### 3. Capture
- First scan and Rescan keep every debit as an expense, not just the repeats.
- Live sync (`data/live-sync.ts`) appends new debits the same way.
- Tracked subscriptions' charges link to their plan (`subId`) and show its name and logo.

### 4. Screens
Build S1–S7, the Home card, the Add sheet option and the Insights switch from the designs.

### 5. Polish
CSV export gains the log; the "This month" widget can show total spent; Settings gains Categories.

## Verification
- Unit tests: categoriser, de-duplication, totals, the new parser cases.
- Web preview: the sample inbox grows one-off debits (groceries, Bolt, ECG, a transfer, E-levy), so every screen has real-looking data.
- Emulator: `adb emu sms send` a Shoprite purchase, a transfer and a cash-out; check the first lands in Groceries, the second in Transfers, and the third nowhere.
- Real phone: a month of your own messages, comparing the log's total with your MoMo statement.

## What I need from you
- **Real SMS samples now matter more**: purchases, merchant payments, transfers to people, cash-outs, airtime, bill payments and E-levy lines, from MoMo, Telecel Cash and your banks (names, balances and references blanked).
- Confirm or change the decisions above, especially 1 (Home stays subscription-first), 2 (a fifth tab) and 5 (transfers count, cash-outs don't).
