# Real SMS reader: plan

Status, 1 Nov 2026: steps 1–2 built, and the brand matcher part of step 3.
- `modules/sms-inbox` is the native reader. It filters senders natively with `senderPatterns` from the parser, and the JS loads it as optional, so a build without it reads nothing instead of crashing.
- `data/sms-inbox.ts` reads 12 months, at most 5,000 messages. The web preview uses the sample inbox.
- `brandForMerchant` in `data/brands.ts` replaces the sample-list lookup; it has its own tests.
- Checked on the emulator: two payment alerts sent with `adb emu sms send` were read, and a personal text from 0244… was filtered out natively.
- Step 3 done. Repeats the matcher can't name go to Review via `data/review-items.ts` (`identify`, `pendingFor`), with their latest message as evidence. Apple is "Apple subscription" and unknown merchants keep their statement name, both filed under a new **Other** category. Edit details renames them.
  - Results follows its design: "N more need a quick look" and a "Review them now" button. The scan stream labels these charges "To check".
  - Rescan routes every new repeat (named or not) the same way.
- Step 4 done. Each plan keeps the `charges` it was found from (`Subscription.charges`), whether saved from results, kept in Review or saved through Edit. `chargeHistory` uses the real charges first and only projects dates after the last one read. `priceRise()` reads a rise from the real amounts, and `usePriceChanges()` derives the list from your plans, so the stored placeholder list is gone. Rescan merges new charges into tracked plans (`mergeCharges`), and the price follows the latest charge.
  - Checked in the preview: Netflix shows its real ₵120, ₵140 and ₵140 charges, "+17%", "₵400 paid so far", and the Insights card "Netflix went up 17%".
- Step 5 (v1) done. `data/live-sync.ts` runs on launch and every time the app comes to the front.
  - A one-row native query checks for payment alerts since the last sync, looking back 5 minutes. Only when there's something new is the inbox read and sorted (`sortScan`): charges for plans you track are merged, and new repeats go to Review.
  - Cards you said no to are remembered (`dismissed`) and never come back. Rescan uses the same sort.
  - Checked on the emulator: launch read 2 alerts; a reopen with nothing new skipped the read; after `adb emu sms send`, the next open read 3.
- Not yet: v2 updates while the app is closed (a manifest SMS receiver plus a headless task), and the Play Store declaration (7).

## Where things stand

- The scan pipeline is real: `parseSms` (sender templates), `detectSubscriptions` (recurrence and price clusters), and the review and results screens.
- What feeds it isn't. `runScan()`, `buildStream()` and Rescan all read `sampleInbox()`, a generated inbox built from the sample subscriptions in `data/mock.ts`.
- `brandFor()` names a detection by matching its source and price against those same sample subscriptions. With real messages, almost nothing would get a brand.
- History, Insights and "paid so far" are worked out from each plan's renewal date and cycle, starting at its `since` date. They aren't the payments actually read.
- Price rises: the UI is ready and backed by `useData().priceChanges`, which is empty until something detects a rise.

## The plan

### 1. Native inbox reader (local Expo module)

- Create `modules/sms-inbox` with `npx create-expo-module@latest --local`. It's Kotlin, using the Expo Modules API.
- `readInbox({ sinceMs, senders, limit })` queries `Telephony.Sms.Inbox.CONTENT_URI` for `address`, `body` and `date`, where `date >= sinceMs`.
- It filters by sender **on the native side**, so personal messages never reach JS. Google Play's spyware rule forbids budgeting apps from taking in non-financial SMS history.
- The sender allowlist comes from `sourceForSender` in `domain/sms-parser.ts`, the single source of truth, and is passed in from JS.
- It runs off the main thread (an `AsyncFunction` on a background queue). Twelve months is a few thousand rows at most.
- Permission stays as it is today: `PermissionsAndroid` asks for READ_SMS on the permission screen.
- It needs a dev-build rebuild once the module exists. No `app.json` change is needed beyond the existing `READ_SMS` and `RECEIVE_SMS`.

### 2. Swap the sample inbox for the real one

- `runScan()` becomes async: `const inbox = process.env.EXPO_OS === 'android' ? await readInbox(...) : sampleInbox()`.
- The web preview keeps the sample inbox, so the design preview still works. Android never sees it.
- The scanning screen already animates a stream. It waits for the read, then replays it, so there's no UI change.
- Rescan reads only messages since `lastScanAt`, then merges them.

### 3. Real brand matching (replaces `brandFor`)

- Add a descriptor table in `data/brands.ts` that maps statement text to brands:
  - `NETFLIX` → netflix, `MULTICHOICE` → dstv, `GOOGLE *YOUTUBE` → youtube, `OPENAI` → chatgpt, `SPOTIFY` → spotify, `BOOMPLAY` → boomplay, and so on.
  - It runs on the output of `normaliseMerchant`.
- Ambiguous descriptors such as `APPLE.COM/BILL` (iCloud, Apple TV+, Music) go to the Review inbox with the price as a hint, not a guess.
- An unknown recurring merchant still becomes a detection. It's named from the merchant, gets a generic icon, and goes to Review. This needs an `other` category.
- Unit tests for the matcher use real descriptors (see "What I need from you").

### 4. Real payments behind history and insights

- Store parsed payments per subscription (`date`, `amount`, `source`), only for plans you kept, never raw SMS text.
- `chargeHistory` reads stored payments first and projects only forward-looking dates.
- Price rises: when a plan's latest charge is more than 5% above its previous price, push to `priceChanges`. The Insights card, the subscription page's badge and the notification then light up for real.

### 5. New messages after the first scan

- **v1:** on app open (`AppState` becomes active), read messages since `lastScanAt`. Simple and good enough to start.
- **v2 (later):** a manifest-registered `SMS_RECEIVED` receiver, so a new charge updates widgets and reminders without opening the app. This needs a native-to-JS bridge while the app is closed (headless task), so it's its own piece.

### 6. Testing

- **Emulator:** `adb emu sms send MobileMoney "Payment made for GHS 140.00 to NETFLIX.COM..."` for each sample format, then run the scan.
- **Unit tests:** the brand matcher, the price-rise detector, and the stored-payments history.
- **Real device:** your phone. Compare what it finds with the subscriptions you know you have.

### 7. Play Store

- Fill in the Permissions Declaration under **"SMS-based money management"** (READ_SMS and RECEIVE_SMS). Approval is case by case, and needs a demo video and a privacy policy.
- The privacy posture already fits: parsing happens on the device, and nothing is uploaded or stored raw.

## What I need from you

- **20–50 real payment SMS** (redact names, balances and references) from MTN MoMo, Telecel Cash, AT Money and each bank you use. Sender IDs and wording vary more than the sample formats, and the parser and matcher must be tuned on real text.
- **Which banks matter first.** Right now there are templates for Ecobank, GCB, Stanbic, Absa, Fidelity and CalBank.

## Order and size

1. Native module and swap (steps 1–2): the core. A few hours plus one rebuild.
2. Brand matching (step 3): needs your real descriptors.
3. Stored payments and price rises (step 4).
4. Live updates v1 (step 5).
5. Play Store declaration (step 7): when you're ready to publish.

## Tuned on a real inbox (1 Nov 2026)
Read over USB from Bernard's OnePlus (payment senders only), turned into blanked test cases, and deleted from the Mac afterwards. Before: 385 of about 1,000 payment texts read. After: 1,002, with no adverts accepted.
- **MTN MoMo wordings now read:** "Payment for GHS x to Y .Current Balance" (the most common), "Payment made for GHS x to Y: GHS …", "Your payment of GHS x to Y has been completed at …", "…to Y at 2026-…", GhIPSS QR payments, and MoMo direct debits (sender `DirectDebit`).
- **Stanbic:** card purchases ("reserved purchase … via POS SHOP"; USD ones keep their currency) and bank fees ("Ref : FEE"). Other bare debits ("Ref : M…") aren't guessed; they look like transfers to the wallet.
- **Skipped on purpose:** money in, refunds, cash-outs and ATM withdrawals, deposits to your own bank, and adverts (Telecel and MoMo promos mention prices and "payment of GHs5").
- **IDs:** the transaction id is used, never MoMo's "Reference" (it's whatever the sender typed). The 53 repeated IDs were the same payment texted twice.
- **Payswitch receipts** are read only to name the shop behind a MoMo "OVA for Payswitch instore service" payment (same amount, same day).
- **Filing:** "to MTN" is airtime/data; "…PUSH" is a transfer; fuel goes to Transport; Petra/Databank/securities go to a new Savings & investing category. Payment gateways (Paystack, Blupay, Cellulant…) are flagged so "always file here" isn't applied to them.
- Senders seen but not read: FirNatBank (own-account transfers and notices), Stanchart (withdrawals and credits), Ghana Water and ECG receipts (they repeat a MoMo payment).

## Active plans, not just clean repeats (1 Nov 2026)
- `activeKnown` (domain/recurrence.ts): a service we recognise charged in the last 45 days is offered for Review even with one charge read (new sign-ups, yearly plans) or an irregular history (a skipped month). Monthly unless its last two charges sit a year apart. Confidence "Likely".
- `isKnownService` (data/brands.ts) adds statement names for global card services: Anthropic → Claude, Perplexity, Microsoft, Notion, Figma, Adobe, CapCut, Grammarly, Dropbox, Duolingo, Coursera, LinkedIn, Strava, Headspace, Calm, Xbox, PlayStation, Snapchat, Tinder, Bumble, Deezer, Crunchyroll, Disney+, StarTimes, Uber One, Bolt Plus, Glovo Prime.
- Dollar plans are offered in cedis at today's rate (approximate), their charges too.

## Money in is never spending (1 Nov 2026)

- The incoming check used to read only a text's first sentence, so "GHS 200 has been transferred to your account from …" or a credit alert described as "PAYMENT FOR …" matched an outgoing word and was logged as spending. `CREDIT` in `domain/sms-parser.ts` now reads the whole text: credit alerts, "credited", "to/into your account/wallet", "sent to you", "you have received", "CR: GHS", reversals.
- Entries already saved from such texts drop out on the next full read of the inbox (`dropUnread`), within the days that read covers; entries you edited by hand stay.
- Moving money between your own accounts isn't spending either (its fees still are): bank "PUSH" services (BANKPUSH, DIRECTPAY MTN PUSH), and any payment out of one account that lands as the same amount in another of yours within 30 minutes (`ownTransfers`, credits read by `parseCredit`). Transfers to other people still count, under Transfers.

## Fewer things to check (1 Nov 2026)

Measured on the real inbox (3,096 payment texts, read over USB with consent, deleted after):

| | Before | After |
|---|---|---|
| Review cards | 21 (1 real) | 2 (Claude, and one unknown to check) |
| To sort | 629 payments, 119 places | 263 payments, 35 places |
| Filed under Transfers on their own | 0 | 366 payments to people |

- `isPerson`: two to five plain words with no business word ("JENNIFER SAMUEL") → Transfers, never a subscription. Payments to a bank, top-ups and "OTHER NETWORKS" are filed too.
- `couldBePlan`: the subscription scan for texts only looks at known services and merchants that aren't people, gateways, banks, own transfers, fees, cash, or everyday places (food, fuel, savings, giving, health, bills).
- New gateways: "… MOMO POS", "… INV".
- Old data on the phone: waiting Review cards that fail `couldBePlan` are dropped when the app starts; unsorted, unedited entries are re-filed on the next inbox read.
- With "Use AI" on, scans also run the AI pass (`data/ai-sort.ts`: `aiAfterScan`): background sorting of new To sort places, and a "could this be a plan?" check on unknown Review cards (relay `/plans`).

## One payment, one entry (1 Nov 2026)

- Found on the phone: one MoMo payment (GH₵54, 10 Oct) shown twice. Both entries pointed at the same text (same transaction ID). Cause: older versions keyed some texts by day, place and amount; the current one keys them by transaction number, so a later read added the same text again under its new key, and an edited or unread copy was never cleared.
- `dedupe` (domain/spending.ts), run on every capture and when the app opens: same wallet + same transaction number = one payment (even if the name changed); on the same day, place and amount, an entry without a real transaction number (5+ characters with a digit) is the same payment as one with it. Two different transaction numbers stay two payments. Changes made on a dropped copy move to the one kept; its fee entry goes with it. Typed-in entries are never touched.

## Background: texts as they arrive, Gmail on a schedule (1 Nov 2026)

- **Texts**: `modules/sms-inbox` registers `PaymentSmsReceiver` for SMS_RECEIVED. Only texts whose sender matches the payment senders (saved natively each time the app reads the inbox, `SenderPatterns`) go further; personal texts stop in native code. It starts `PaymentSmsTask` (a HeadlessJsTaskService) running the JS task "SubtrackPaymentSms" (registered in `index.js`, the app's entry now), which files the payment like opening the app would, runs the AI pass, and notifies: "GH₵ 45 to KFC Accra Mall · Eating out", "1 new to review". Channel "New payments".
- **Gmail**: `expo-background-task` runs "subtrack-background-check" (defined in `index.js`, registered in live sync) about every 30 minutes, when Android allows: new receipts go to Review with a notification. Instant Gmail would need Gmail push to a server, which subtrack doesn't have.
- Tested on the emulator with the app in the background: a fake MoMo text and a fake Ecobank text each produced the right notification (Eating out; Subscriptions for Spotify).
