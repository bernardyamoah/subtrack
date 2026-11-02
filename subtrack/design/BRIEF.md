# Subtrack — Design Brief (Android first)

## Visual direction: tactile & playful
- **Canvas:** warm cream paper (`#FFF6E5`-ish), not white. Dark ink text (`#1A1410`).
- **Objects, not rows:** every subscription is a chunky card or "sticker". It has a thick ink outline, a hard offset shadow (4–6px, no blur) and the brand colour as its fill. The cards stack and fan out like a wallet.
- **Money as a thing:** the monthly total sits on a stack of cedi-note shapes that grows with spend (Mint's metaphor, pushed further).
- **Type:** a rounded, heavy display face for numbers and headings (SF Pro Rounded / Nunito Black feel), and a clean grotesk for body text.
- **Accents:** sunshine yellow (primary), tomato red (due soon / alerts), mint green (saved / cancelled), grape purple (insights).
- **Motion:** springy cards that drop in during the scan, a press-down on the shadow, and a confetti burst when you cancel something.

References:
- OWO (chunky colour pills on cream, an African fintech)
- Rainbow (rounded heavy type, candy-coloured 3D buttons)
- MoMoney (yellow sticker labels with hard shadows)
- Copilot (glossy floating category pills)
- Mint (cash-note balance, Stacks, Hide Balance)

## Navigation
Bottom bar: **Home · Calendar · [＋] · Insights · Settings**. The review inbox opens from a badge on Home.

## Screen list (start → finish)

### A. Onboarding
1. **Splash**: logo with cards dropping into a stack.
2. **Welcome ×3**:
   - "Finds your subscriptions for you"
   - "Never leaves your phone"
   - "No surprise renewals"
3. **Country & currency**: Ghana / GHS preselected.
4. **Connect sources**: SMS (recommended), Email (Outlook now, Gmail later), and "I'll add manually".
5. **SMS permission explainer**: what we read (only alerts from MoMo and bank senders) and what we never read. Then the system dialog.
6. **Scanning**: live progress. Merchant cards fly in as they're found, with a counter ticking up.
7. **Scan results**: "We found 7 subscriptions · GH₵ 640/month" → Review.

### B. Review
8. **Review inbox**: swipe right to confirm, left to dismiss. Each card shows a confidence badge and the source SMS snippet.
9. **Edit detection**: fix the name, amount, cycle or category before confirming.

### C. Core
10. **Home**:
    - Hide Balance toggle
    - this month's total on a note stack
    - "Due in next 7 days" strip
    - wallet stack of subscription cards
    - review badge
11. **Subscription detail**:
    - big brand card
    - amount and billing cycle
    - next charge date
    - charge history timeline
    - source evidence
    - reminder setting
    - Cancel helper
    - Edit / Delete
12. **Calendar**: month grid with logo dots on charge days. Tapping a day opens a bottom sheet of that day's charges.
13. **Add (＋) sheet**: Manual entry · From receipt/screenshot · Rescan SMS.
14. **Manual add**: pick a brand from a logo grid, then amount, cycle, start date and reminder.
15. **Add from receipt**: image preview with highlighted fields that OCR filled in → confirm.
16. **Insights**:
    - monthly vs yearly totals
    - spending by category (stacked notes)
    - price-change alerts
    - "you could save X by cancelling unused" prompt
17. **Settings**:
    - sources
    - reminders (default lead time)
    - currency
    - privacy & data (export or wipe)
    - pair with Mac
    - appearance
    - about

### D. States & system
18. **Empty home**: before any subscription exists.
19. **No SMS permission**: fallback, with "Enable notification access" as an alternative.
20. **Renewal notification**: plus a home-screen widget.
21. **Cancel celebration**: confetti and a "You'll save GH₵ 1,200/yr" card.

### E. macOS (after Android sign-off)
22. **Dashboard window**: sidebar · card grid · calendar.
23. **Menu-bar popover**: this month's total and next charges.
24. **Pairing**: show a QR code that the phone scans.

---

# Decisions — round 2 (grill session, 2026-10-31)

## Moods
There are 4 moods, and each gets the full 23-screen Android flow in both light and dark mode. Colour comes from theme variables (`mood` × `mode`).

| Mood | Display / body font | Palette | Photography |
|---|---|---|---|
| A · Tactile Playful | Nunito Black / DM Sans | sunshine yellow `#FFD23F` on cream, thick ink outlines, hard shadows | none (illustrative) |
| B · Calm Minimal | Inter Tight / Inter | white, ink-blue accent `#2F5BFF`, brand logos carry the colour | light: onboarding + empty states |
| C · Dark Premium | Space Grotesk / Inter | near-black `#0D0F12`, electric lime `#C6F432`, glass cards | light: onboarding + empty states |
| D · Editorial Photo | Fraunces / Instrument Sans | terracotta `#C8553D` + forest `#1F4D3A` on off-white paper | heavy |

- **Photo subjects:** Ghanaian everyday life (people in Accra settings) in onboarding; objects and still life (phones, cedi notes, headphones) in empty states. Photos come from Unsplash via Pencil's stock search.
- **Design system:** a full board per mood. It covers:
  - tokens: colour, type scale, spacing, radius, elevation
  - every component in all states: default, pressed, disabled, error, loading
  - the brand icon library
  - the app logo
- **App name:** subtrack.
- **Logo:** a different logo for each mood, all built on the **stacked cards** concept.
- **Files:** everything stays in `subtrack.pen`, with mood rows stacked on the canvas.
- **Order:** Mood A first (design system, 23 light screens, 23 dark screens), then a review checkpoint, then B, C and D.

## Brand icons
Real App Store icons, the same artwork IconsClub shows, are fetched through the iTunes Search API and stored in `design/assets/brands/`.

- **Library (19):**
  - Netflix, Spotify, DStv, Showmax, YouTube, ChatGPT, Boomplay, iCloud+, Canva, Audiomack, Prime Video, Google One
  - Adobe, Disney+
  - MTN, Telecel, ECG, Enterprise Life
  - Bodyworx Gym (styled placeholder)
- **Payment sources:**
  - mobile money: MTN MoMo, Telecel Cash, AT Money
  - banks: Ecobank, GCB, Stanbic, Absa, Fidelity, CalBank

## Mock data: persona "Bernard"
Today is **Tue 3 Nov 2026**.

| Subscription | Price | Renews | Paid from |
|---|---|---|---|
| DStv Compact | GH₵420 | 1st | MTN MoMo |
| MTN 30GB bundle | GH₵150 | 1st | MTN MoMo |
| Boomplay Premium | GH₵25 | 3rd | MTN MoMo |
| Netflix Standard | GH₵140 | 5th | Ecobank card |
| YouTube Premium | GH₵75 | 9th | GCB card |
| Telecel Broadband | GH₵250 | 10th | Telecel Cash |
| Spotify Premium | GH₵59 | 12th | Ecobank card |
| iCloud+ 50GB | GH₵15 | 14th | Absa card |
| ChatGPT Plus | GH₵260 | 18th | Stanbic card |
| Showmax Premium | GH₵129 | 22nd | MTN MoMo |
| Enterprise Life | GH₵120 | 25th | CalBank |
| Prime Video | GH₵70 | 27th | Fidelity card |
| Bodyworx Gym | GH₵150 | 28th | AT Money |
| Canva Pro | GH₵1,320/yr | 2 Mar | Stanbic card |

The monthly total is about GH₵1,973 (Canva counted as GH₵110/mo).

Disney+, Adobe, Audiomack, Google One and ECG appear only in the brand picker.

---

# Canvas map (subtrack.pen), as of 2026-10-31

Each mood is a column on the canvas, side by side, so the same screen sits at the same height in every mood.

| Mood | x offset | Design system | Light screens | Dark screens |
|---|---|---|---|---|
| A · Tactile Playful | 0 | y −2600 | rows at y 300 / 1300 / 2300 | the same rows +3200 |
| B · Calm Minimal | +6000 | " | " | " |
| C · Dark Premium | +12000 | " | " | " |
| D · Editorial Photo | +18000 | " | " | " |

- **Theme axes:** `mood` (A/B/C/D) × `mode` (light/dark). Every colour, font, font weight, border width, corner radius and shadow is a variable, and each screen frame carries `theme: {mood, mode}`.
- **What makes each mood different:**
  - **A:** tilted stickers, cedi-note hero, confetti.
  - **B:** no tilt, photos in onboarding and the empty state, white splash, no confetti.
  - **C:** no tilt, night-time photos with scrims, lime hero, frosted-glass tab bar and sheets.
  - **D:** no tilt, a full-bleed photo splash, photo-led onboarding, photo hero on Home, photos on the SMS-denied and cancel screens.
- **Photos:** Unsplash (via Pencil stock search), chosen by hand to show Ghanaian and West African everyday life plus still-life objects.

---

# Direction locked: Mood A · Tactile & Playful (2026-10-31)

- Moods B, C and D have been removed from the canvas. `subtrack.pen` now holds the Mood A design system, the 23 light screens and the 23 dark screens.
- On top of the base Mood A design, 10 ideas from the Dribbble research are applied:
  - Keep/Cancel sticker tiles on the subscription detail
  - a tilted hero card with four action tiles on Home
  - a Week/Month/Year switch and a donut chart on Insights
  - starburst badges
  - a raised tab bar with a yellow square behind the active tab
  - graph-paper texture in chart cards
  - ₵ and ✱ doodles on empty and success screens
  - grouped stacks of brand icons on Scan Results
  - upcoming rows in each brand's colour
  - the cedi-coin mascot on empty and celebration screens
- The B/C/D values still sit unused in the theme variables. Remove them when the token set is cleaned up for implementation.
- **Next:** the Mac screens (dashboard, menu-bar popover, pairing), designed in Mood A.

## Refinement pass (2026-10-31): rules applied to Mood A
- **One headline per screen.** A subhead stays only if it carries a fact. Use labels, not sentences, and make buttons name their action.
- **No fact shown twice.** Home's "Next 7 days" strip was removed; brand-coloured rows in "Coming up" now mean "due this week". The review banner became the Review tile with a badge, the year total now appears only in Insights, and the "+17%" price rise shows only once on Detail.
- **One border width** (2) and **one hard-shadow offset** (4). Icon buttons are 48dp touch targets.
- **Prices have no decimals** in display (GH₵ 59), except in amount input fields.
- **Sources:** Vercel's design guidelines, Jakub Krehel's "Details that make interfaces feel better", Linear's UI redesign write-up, Benji Taylor's "Family values", and Android's touch-target guidance.

## Scope change (2026-10-31)
- **No Mac app.** subtrack is Android-only. Section E of the screen list (the macOS screens) and the Mac/sync parts of the product plan are dropped.
- The "Pair with Mac" row in Settings (19) needs removing.
- **New screens (2026-10-31):**
  - **24 Receipt Scanner:** a camera viewfinder in fixed dark camera chrome, used in both modes. Reached from "From a receipt" in the Add sheet; it leads to 17.
  - **25 SMS Rescan:** the in-app rescan, reached from Home's "Scan MoMo" tile. It finds Audiomack (GH₵ 20) and Google One (GH₵ 25), which are pending review and not yet counted in Bernard's totals.
- **Dark mode:** the `ink-soft` text colour is raised to #C2C2CA. Secondary text on yellow cards uses #1E1712B3, and radio circles use `ink-soft` for visibility.
- **Motion:**
  - The live spec is at `design/motion/subtrack-motion.html`, published at https://claude.ai/artifact/Hint8vG9HVrWDxkDJh6Tco.
  - The static spec is in the "Motion" section of the A · Design System board.
  - Tokens: durations of 90, 150, 240, 360 and 600ms, and four easing curves (out, sheet, spring, in).
- **23 Cancel Celebration** is rebuilt as one centred composition:
  - the Prime Video card with a "CANCELLED" stamp
  - the mascot, fully on screen
  - "GH₵ 840 back in your pocket every year"
  - a yellow "Done" button and an "Undo" link
- **Brand library** is expanded to 57 brands in 11 categories (Video & TV, Music, AI & productivity, Cloud, Learning, Health & fitness, Gaming, Rides/food/shopping, Social & dating, Telecom & utilities, Paid from). The 29 new App Store icons are in assets/brands.
- **Motion v2:** audited with the animation-vocabulary, find-animation-opportunities and improve-animations skills, plus skullet.lochie.me. All 10 fixes and 4 additions (hold to confirm, staggered new finds, calendar day crossfade, direction-aware month change) are applied to the live page and to the Pencil "Motion" section.

# Build: Expo (from 2026-11-01)
- **App:** `subtrack/app`. Expo SDK 58, Expo Router (routes in `src/app`), TypeScript, Reanimated.
- **Theme:** `src/theme/tokens.ts` mirrors the Mood A design system (colours, fonts, radius, the 4px shadow, motion tokens).
- **Parsing core:** `src/domain/sms-parser.ts` and `recurrence.ts`, tested with `npm test` (Node test runner). The fixtures are provisional and need real redacted MoMo and bank SMS.
- **Built so far:** Home, the tab bar (instant switches) and the Add sheet. Calendar, Insights and Settings are stubs.
- **SMS reading** needs a native module, so the app runs as a development build (`npx expo run:android`), not Expo Go.
- **Screens built (2026-11-01):**
  - Home
  - Calendar (stacked icons, spend tint, direction-aware month change, day crossfade)
  - Insights (Week/Month/Year switch, year trend, donut, price alert)
  - Settings (toggles, hold-to-wipe)
  - Subscription Detail at `/sub/[id]`
  - Review inbox at `/review` (swipe deck)
  - Add sheet
- **Still to build:** onboarding (01–09), Edit (11), Manual add (16), Receipt (17, 24), Rescan (25), Empty and denied states (20, 21), Cancel celebration (23).
- **Onboarding built (2026-11-01):**
  - 01 splash (logo cards fan), 02–04 welcome pager, 05 country (flags), 06 sources, 07 SMS permission (asks for READ_SMS on Android), 08 scanning, 09 results.
  - Scanning runs the real parser and detector over a generated sample inbox (`src/data/sample-sms.ts`), which produces the 14 subscriptions at GH₵ 1,973/month.
  - The detector now splits one billing descriptor into price clusters, so iCloud+ and Apple TV+ (both APPLE.COM/BILL) stay separate.
  - Onboarding state is in memory, so it reappears on every reload until persistence is added.

## Review, reminders & menus (Nov 2026)
- **Review stack**: cards behind the top one are the real next detections (brand band + name peek above, fanned ±3–4°). When the stack moves, each back card settles from where it just was (240ms ease-out). Undo throws the last card back in from the side it left (spring, 420ms), and also removes a kept subscription.
- **Edit in review** opens Details in "fix the detection" mode (evidence bubble, Save changes, returns to the stack).
- **All caught up**: sticker pile of the decisions (80ms stagger: a rare moment), kept/dismissed counts, new monthly total with the +₵ delta, list of what was added, Back to Home + Rescan SMS, and Undo.
- **Onboarding scan pile**: cards drop in 180ms apart (stagger), each with its own tilt; older cards slide up the pile (layout transition) instead of jumping.
- **Reminder (26)**: per subscription. Live lock-screen preview, on/off, how early (on the day / 1 / 2 / 3 days / 1 week), time (morning 8am / midday / evening 6pm), optional second nudge on the day. Warns when the lead time has already passed this cycle. **Reminders (27)**: Home "Remind" tile, every nudge soonest first.
- **Detail kebab menu**: popover grows from the button (origin top right, 0.95→1, 150ms ease-out): Edit details, Reminder, Delete (second tap confirms).
- **Pencil frames** (light / dark): 10 Review Inbox deck updated to the real stack (Microsoft 365 on top, Audiomack and Google One fanned behind; dark copy regenerated as u6XlKZ). New: 10b All Caught Up (s16xs / E3pZG), 26 Reminder (rTbzD / m2s8o), 13b Detail · Menu (sr8EC / BqUez). 27 Reminders list is built in code only.
- **Cancel (23)** is wired: Detail's Cancel sticker replaces the screen with the celebration (fade in, no swipe back). It takes the subscription off the list; Undo restores it with its original id and returns to Detail; Done lands on Home. Motion (rare moment): card drops in with a spring and settles at -4°, the CANCELLED stamp lands from 1.6× with the pop curve at 380ms (success haptic), confetti staggers in 40ms apart, the mascot rises in, and the yearly saving counts up over 600ms. Reduced motion: fades only, final number shown. Mascot exported to `app/assets/images/mascot.png`.
- **Confirm + toast** for every save and delete. A centred dialog (scales 0.95→1 from its middle, 200ms ease-out; scrim fades; tap the scrim to cancel) runs before: Add / Save changes in Details (a new item lists its fields; an edit lists only what changed, old value struck through → new), Add from a receipt, Save reminder (old → new setting), Delete (red, "Keep" / "Delete"), and Mark cancelled (shows the drop in monthly total). After it applies, a dark toast slides up from the bottom (360ms drawer curve, 4s) with Undo. Review swipes stay unprompted because they're frequent and already have Undo. The two-tap Delete in the kebab menu was replaced by the dialog. Pencil: 13c Detail · Delete (DyRgq / Iaruj), 11b Edit · Save (LG5Xb / AU0RU), 12b Home · Toast (KvttM / UMnLi).

## Onboarding sources (step 2) — branching
- **Choices**: SMS alerts, Outlook email, Gmail ("Soon": tapping says it's coming). "Add manually" is no longer a source; it's the "Skip, I'll add them myself" link (finishes onboarding → empty Home). Nothing ticked → button disabled ("Pick at least one").
- **Order**: one explainer per picked source, SMS first. Step count follows the picks: SMS + Outlook = 4 steps, one source = 3.
  - **07 SMS** → Android READ_SMS. Allowed → next. Denied → **21** (read app notifications — Soon; Connect/Continue with Outlook; Add manually; link to Android settings — coming back with SMS allowed carries on automatically). "Skip SMS" → next.
  - **07b Outlook** ("Continue with Microsoft", read-only Mail.Read, inbox only) → connected → next. Closed/timed out → **07c** (Try again / Continue without Outlook; shows "SMS alerts are still on" when they are). "Skip Outlook" → next.
  - After the last source: scan if anything connected, otherwise Home.
- **One combined scan**: 08 says what it's reading ("Reading SMS and Outlook…", "alerts · receipts · payments"); each card is tagged SMS / Email. A plan in both counts once. 09 adds "From SMS and Outlook · 6 seen in both, counted once" (or "From your Outlook receipts").
- **Stand-ins until the real readers land**: SMS runs the real parser over the sample inbox; Outlook runs the receipt parser over sample receipt emails (`data/sample-email.ts`); the Microsoft sign-in (`data/outlook.ts`) resolves after 1.2s. Real version: expo-auth-session + an Azure app registration for Mail.Read, in a dev build.
- Pencil: 06 updated, 07 step count, new 07b (UufTd / tKJbc) and 07c (t2fT2P / B815GH), 08 + 09 updated; darks regenerated.

## Scanning v2, empty results, charts, settings (Nov 2026)
- **08 Scanning = message sorter** (dark). The inbox replays one message every 160ms, newest at the bottom, older ones fading as they climb (7 visible). Subscription payments show as cream bubbles and get a mint stamp ("Netflix · GH₵ 140") that pops on with the pop curve (scale 0.6→1, 240ms, +120ms delay) and a light haptic; a receipt for a plan SMS already found gets a cream "seen again" stamp and isn't counted twice. Codes and personal chats are **redacted bars, never text** ("Skipped"); money in and one-offs show dim with "Money in" / "One-off". Header: "N found so far" + running monthly total; footer: progress, alerts · receipts · payments, "Chats and codes are skipped unread". Reduced motion: fades only. Built from the real parsers over the sample inbox (`buildStream` in data/onboarding.ts).
- **09b Results · empty**: empty card stack + mascot, "No subscriptions found yet", what was checked, three common reasons, "Popular in Ghana · tap to add" chips (→ Details prefilled), primary "Add one yourself", secondary "Try another source". Dev preview: `/onboarding/results?empty=1`.
- **Charts** use react-native-gifted-charts: `SpendBars` (tap a bar for its amount, dashed average line, current month in sun, bars grow once on mount) and `CategoryDonut` (tap a segment or legend row to focus it; centre shows share; tap again for the total). Old hand-drawn Donut removed.
- **Settings**: every row opens a screen (19a SMS senders · 19b Outlook · 19c Default reminder · 19d Currency · 19e Export); "Payment notifications" and non-cedi currencies say "Soon" instead of pretending. Hold to wipe now wipes (subscriptions, review queue, reminders, onboarding) and restarts onboarding. Stop SMS / Disconnect Outlook / Save default confirm first; changes toast with Undo. Export makes a CSV (spreadsheets) or JSON (with charge history) on the phone and hands it to the share sheet.
- Pencil: 08 replaced (CbqJ6 / Il6Aq), 09b (oh66m / vBOHK), 19a–19e at x 4800–6680 y 1300, darks at y 4500.

## Visual hierarchy rule (Nov 2026)
One loud thing per screen; everything else steps down. Applied pass:
- **Home**: the month total is the only colour block. Quick tiles are quiet surfaces with a small coloured icon chip. In "Coming up" only the next charge keeps its brand fill (`SubRow featured`); other rows are neutral and urgency lives on the due label (tomato within 2 days).
- **Reminder**: time of day uses the same chips as "How early" (one selection style per screen); the on/off row drops to a soft border so the lock-screen preview leads.
- **Receipt check**: evidence rows step down a size so the brand result card leads.
- **Subscription detail**: stats fit one line ("₵1,480").
- **Brand picker**: "What do you pay for?" (no orphaned word).
- Checked and left as is (one clear focal point already): Calendar, Insights, Review, Settings and its sub-screens, Welcome, Country, Sources, Results.

## History, receipts, motion & drawers (Nov 2026)
- **28 History** (Home → History tile): month chips (scroll), one loud card with the month's total + change vs the month before, then charges grouped by day; a price rise shows as a small "+₵20" chip. Built from `domain/history.ts` (`chargeHistory`, tested). Pencil ZWD10 / vOTrN.
- **Responsive**: phone layouts stop at 560px and centre (`layout.maxWidth`); the Home hero's cedi notes anchor to the right edge and slide further out on narrow phones so the total is never covered.
- **Export as receipts** (inspo: Dribbble "Ticket UI Component – Receipt Style"): Receipt / CSV / JSON. Summary receipt = till-roll list with dotted leaders and TOTAL / MONTH; per-subscription tickets with fields + "paid from". Half-circle notches, dotted perforation, scalloped bottom, barcode drawn from the content. The preview is the image (react-native-view-shot): web downloads a PNG; phone shares it, or saves one per subscription to Photos. **Reminders are not exported.** Pencil: "Receipt export · components" board + 19e.
- **Haptics** (`lib/haptics.ts`): press (light) on every PressCard/row/menu item; select on toggles, chips, tabs, segments, chart picks, calendar days; success/warn with toasts; warn when a destructive confirm opens.
- **Theme**: Settings → Theme (Auto / Light / Dark), saved on the device.
- **Charts** (Reanimated, replacing gifted-charts' static bits): bars grow in staggered, morph when Week/Month/Year changes (real per-period totals from charge history), selection colour fades, amount label springs to the bar, drag to scrub; donut sweeps in, selected segment eases out, others dim, centre crossfades.
- **Navigation motion**: pushes slide from the right (native stack; a matching 24px slide+fade on web via `screenLayout`), Review rises from the bottom, Cancelled fades, tabs stay instant.
- **Drawers**: one `Sheet` component (slide up on the drawer curve, drag/flick down or tap the scrim to dismiss, rubber-bands upward). Route sheets: Add, Reminder, Default reminder, Currency. In-page drawers: every confirm (`Dialog`), the subscription menu, and the Next-charge calendar (swipe or arrows to change month; past days off).
- **Chip rows** (How early, What time, Paid from, Category, brand filters) scroll sideways on one line.
- **Services are worldwide**: brand picker filters (Popular worldwide, Streaming, Music, Work & AI, Cloud, Health & life, Bills & data, Gaming & social, Africa & local); anything unlisted can be added by name.
- Not yet in Pencil: the drawer versions of dialogs/menu/calendar, the theme row, and chart motion.
- **Home quick actions loop**: eight tiles (Review, Scan MoMo, Remind, History, Calendar, Insights, Receipts, Add) in an endless sideways strip. 76px tiles so the next one peeks in on the right and the loop's last one on the left; starts on the page margin; re-centres invisibly near either end. Snaps to the margin on phones; free scroll on web (CSS scroll-snap can't offset by the margin).
- **No duplicated actions**: Calendar, Insights and Add live only in the bottom bar; Home's looping tiles are Review, Scan MoMo, Remind, History, Receipts.
- **Gooey tab bar**: the sun highlight is a blob that travels between tabs. The edge heading to the new tab springs fast and firm (stiffness 520, damping 34), the trailing edge slow and soft (170 / 15), so it stretches toward the target, thins up to 22% while stretched, then catches up with a small wobble; it oozes under the ＋ between the halves. Labels crossfade, the active icon lifts 2px. Pages still switch instantly; reduced motion jumps. (Springs on two edges instead of an SVG goo filter, so it behaves the same on Android and web.)
- **Bottom bar, ChatGPT / Codex style** (the iOS 26 floating-tab pattern): a glass capsule of four quiet tabs (frosted via expo-blur on iOS/web, translucent tint on Android), monochrome outline icons that fill when active, a soft tinted pill under the active tab that still travels gooey-style, and the one primary action (＋) detached as its own round sun button on the right. Soft lift shadow instead of the hard ink shadow. Pencil: all tab screens (light + dark) updated.
- **Bottom bar, take 2: ChatGPT composer style** (from the user's ChatGPT Android screenshot): one solid capsule (white / #2A2A2E, hairline border, soft shadow, no glass), four equal-width quiet tabs on the left and the round sun ＋ inside the pill on the right where ChatGPT puts send/voice. Active tab: a soft tinted pill (tab width − 4, 46px tall, centred) that still travels gooey-style. expo-blur removed. Pencil: all tab screens updated, light + dark.

## Calendar v2, hide amounts, notifications, mascot (Nov 2026)
- **Calendar**: opens on today. Header = month (left) + arrows (right), "N charges · total", and a thin paid/to-come line. One quiet controls row: Month/List icon toggle, a filter button (opens a drawer: All, Streaming, Music, Work & AI, Bills & data, Health, Cloud), and Today when you're away from today. Swipe the grid for other months. Day panel: charges, or the mascot with "A free day…", plus a small "+ Add" that opens the add flow with that date. List view: week by week with week totals and compact rows (logo, full name, source, amount; past = Paid). Less/More legend dropped. Pencil 14 Calendar v2 (s0c9ah / dark).
- **Hide amounts** (Home eye): every on-screen GH₵ becomes "GH₵ ••••" (and ₵ short forms); remembered; receipts always show real numbers. Pencil 12c (EhiDQ).
- **Notifications** (Home bell): due-soon charges, detections to review, price rises, the last scan; Today / Earlier, unread dots, tap opens + marks read, Mark all read; the bell dot only shows when something's unread; empty state uses the mascot. Pencil 29 (QxBcz).
- **Mascot** (`components/mascot.tsx`, gentle 4px float, still in reduced motion): Home empty state (design 20), Notifications empty, a free Calendar day, Review's "All caught up", plus Cancelled and empty scan results.
- **Bottom bar follows Mood A tokens**: surface fill, 2px ink outline, hard 4px shadow; active pill in paper-2 with a soft outline; idle icons ink-soft. Pencil bars use the design-system variables, so dark frames theme themselves.
- **Page transitions (fixed + extended)**: the earlier web slide never ran (Expo Router's Stack doesn't pass `screenLayout`). Now every layout uses `navigation/app-stack.tsx`: the native stack on Android, React Navigation's JS stack on web (which only animates when `animation` is set explicitly). Pushes slide in from the right while the page behind drifts left (360ms in / 280ms back, drawer curve), back reverses it; Review rises from the bottom; Cancelled fades; sheets don't move (they animate themselves). Tabs now shift ~a sixth of the width toward where you're heading with a fade (200ms ease-out) instead of cutting; this replaces the earlier "tabs stay instant" rule, at the user's request.

## Platform pass (animate-expo + mobile-native skills)
- **Tabs don't slide** (animate-expo: tabs are peers, switched dozens of times a session); this reverts the tab shift. Pushes/sheets/Review/Cancelled keep their transitions; the bar's gooey pill carries the tab motion.
- **Gestures on the UI thread on phones**: review card, sheet drag, date-drawer swipe, Calendar swipe and the spend-bar scrub now run as worklets (`lib/gesture-thread.ts`: `.runOnJS(GESTURE_JS)` + `toJS()` → `scheduleOnRN` once per event); web keeps the JS path. Release springs carry the flick's velocity. The bar scrub only crosses to React when the bar under the finger changes.
- **Spend bars** animate an absolute, childless fill inside a fixed slot (no per-frame relayout).
- **Web shell** (`navigation/web-shell.ts`, run at startup; "single" output has no +html): `viewport-fit=cover` + `interactive-widget=resizes-content` (zoom never disabled), `theme-color` follows the in-app theme, no tap highlight, `overscroll-behavior: none`, controls get `touch-action: manipulation` + no text selection/callout, inputs ≥16px (brand search was 15px), search keyboard hints.
- **State on zustand** (pick-ui-library: the one curated pick that fits a React Native app; Sonner, NumberFlow, base-ui and recharts are web-only). `data/store.ts` (subscriptions, review queue, reminders), `data/settings.ts` and the toast queue are in-memory zustand stores with the same exported functions as before. `data/prefs.ts` is one persisted store (`subtrack.prefs`: theme, hide amounts, onboarding done, read notifications) via `persist` + the synchronous localStorage, seeded once from the old per-key values so nothing reset. No hand-written `useSyncExternalStore` stores remain.
- **26 Reminder trimmed**: the notification preview carries the details, so the rest stops repeating it: date only above the notification (the card shows the time), "Remind me" + switch (no brand logo, no "about Netflix", no "2 days before"), "Again on the day" without a subtitle, and Save applies straight away with the Undo toast (reminders are the exception to "saves confirm first": small, reversible, already in a sheet).

## Outlook removed; All caught up trimmed (1 Nov 2026)
- Outlook email is gone as a source. Removed: the onboarding explainer (07b) and failure (07c) screens, Settings → Outlook (19b), the sample receipts, the email half of the scan and the "SMS and Outlook" lines. Onboarding is now 3 steps: country → where to look (SMS, Gmail "Soon") → SMS permission. SMS denied offers notifications (Soon) or typing them in.
- Receipt scanning (photo → OCR) stays; it isn't email.
- 10b All caught up: mascot, title, one summary line, the new monthly total when something was kept, one Done. The pile, count boxes and Added list are gone.
- Decided review cards now leave the pending queue (undo puts them back).

## Mascot states (1 Nov 2026)
Five poses of the same coin, on the "Mascot States" board in subtrack.pen, exported to app/assets/images/mascot-*.png. `<Mascot state="…">` picks one; it defaults to wave.
- wave: hello. Home empty.
- celebrate: something good happened. All caught up, Cancelled.
- searching: looking. Scan found nothing yet.
- sleepy: quiet. Calendar free day, Notifications empty.
- sad: something's gone. Deleted/cancelled subscription page.
- Also: celebrate on scan Results (beside the monthly total), sleepy on an empty History month, searching on the scan screen header (swaps to celebrate when done).
- Files: mascot.png (wave), mascot-celebrating / -looking / -dozing / -worried.png. Transparent, white sticker outline like the original. Renamed once so browsers drop a cached copy that had a white box.
- Calendar free day: the coin centred above one line (it was squeezed beside the text), header says "No charges".

## SMS scan motion (1 Nov 2026)
- Rhythm per message instead of a flat 160ms: skipped 90ms, passed 140ms, kept payment 440ms so its stamp lands and can be read.
- The stream moves as one column: a new message slides the column up by its own height (220ms ease-out, one transform). Replaced per-row layout animations, which overlapped mid-move and pushed the progress bar off screen.
- Rows dim smoothly as they climb (opacity eases instead of snapping each step).
- Count ticks up (14px rise, 180ms). Progress fill slides instead of scaleX, so its rounded end stays round.
- Done: "Done. N found." + celebrate coin + success haptic, then Results.

## Empty states (1 Nov 2026)
One EmptyState component (coin pose, title, one line, at most one button), used on:
- Insights: "Nothing to chart yet" (searching) + Add. Range switch hidden; price-rise card only for a tracked plan that actually changed (was hard-coded Netflix).
- Calendar: "A quiet month" (sleepy) + Add, instead of an empty grid.
- Reminders: "No reminders yet" (sleepy) + Add; the page was blank.
- Export: "Nothing to export yet"; no ₵0 receipt, no save button.
- Notifications: the "Scan finished" note only after a real scan, dated from it.
- Calendar and Insights empty states: coin at 160px and still (no float); calendar free day 108px, still.

## Widgets & charge reminders (1 Nov 2026)
Board: "Widgets & Reminders" in subtrack.pen. Built with expo-widgets (Jetpack Compose via @expo/ui) and expo-notifications. Android only; needs a development build (not Expo Go, not the web preview).
- Next charge (2×2): sun card, NEXT CHARGE label, plan name, amount, "Thu 5 Nov · in 3 days". Empty: "Nothing tracked yet / Tap to add one".
- This month (4×2): ink tile with the monthly total + count, then the next three charges (day, name, amount).
- Widgets can't draw borders (no border modifier on Android widgets), so they're flat Mood A cards. Amounts follow Hide amounts. Tapping opens the app.
- Reminders: one local notification per tracked plan at its lead time and hour, plus one on the day if "also on the day" is set. Title "Netflix charges in 2 days"; body "GH₵ 140 leaves Ecobank card on Thu 5 Nov." Tap opens that subscription. Channel "Charge reminders", high importance.
- Everything re-syncs 400ms after any saved change (data/phone-sync.android.ts). Planning is pure and tested (domain/reminder-plan.ts).
- Permission is asked when it explains itself: finishing the first scan, saving a reminder that's on, adding a subscription by hand. Never on launch.

## First Android build (1 Nov 2026)
- Ran the dev build on the emulator (Medium Phone, API 36). Onboarding, the SMS scan, results and Home all work natively.
- **Scan crash fixed.** `fade()` in `onboarding/scanning.tsx` was called from a `useDerivedValue` worklet without a `'worklet'` directive. Web allowed it; native threw "Tried to synchronously call a Remote Function". Any helper used inside an animation hook needs `'worklet'`.
- **Widgets render through Jetpack Glance.** Glance ignores `spacedBy`, `spaceBetween` and `weight`, so both widgets now use explicit Spacers, fixed column widths, and Box layers to pin content top and bottom. Text uses the system font: Glance can't load our fonts.
  - Next charge: label at the top, details at the bottom, and the name wraps to two lines.
  - This month: on the ink tile, "GH₵" sits small above a 26sp figure, so four-digit totals fit; each row's amount is right-aligned on its own layer.
- **Reminders:** the permission prompt shows after the scan; 26 alarms were scheduled (e.g. Boomplay, Tue 3 Nov 08:00). Android alarms are inexact (±1h window) because we don't request exact-alarm permission. That's fine for a "charges in 2 days" nudge.

## Live "today" (1 Nov 2026)
- `TODAY` used to be read once at launch. Android keeps the app alive for days, so countdowns went stale (on Tuesday, Netflix still said "in 4 days").
- Replaced it with `data/today.ts`: a small store that re-reads the date when the app comes back to the front and at local midnight. Screens use `useToday()`; other code uses `getToday()`.
  - When the day changes, passed renewals roll forward and widgets and reminders resync.
- Widgets show only the charge date ("Tue 3 Nov"), no countdown. Android widgets can't schedule their own refresh, so "in 2 days" would go stale.
- Checked on the emulator: moved the clock forward 2 days and brought the app back. The Netflix page and Home updated without a relaunch.

## Results screen: no mascot when subscriptions are found
- The floating celebrating coin beside the total pill is gone (user: "it is awful"). The count, the total pill and the stacks carry the screen on their own. The empty state keeps its still searching coin.

## 09b Scan Results · Empty, decluttered (1 Nov 2026)
- User: "doesn't feel clean, it looks bloated." Removed the empty card stack behind the coin and the "This can happen when" box with its three reasons.
- What's left: the searching coin, the heading, and two lines of copy, which keep the one reason that matters ("It takes two charges from the same plan to spot one"). Below that, the quick-add chips ("Add one in a tap"), then the button and the "Try another source" link.
- Updated the Pencil frame (`oh66m`) first, then `onboarding/results.tsx`.

## Mascot: one size scale, always still (1 Nov 2026)
- User: the coin and a tile overlapped, and there was no standard size. Sizes were 56, 96, 108, 117, 120, 132, 150, 160 and 170, some floating, some tilted, two pulled over neighbours with negative margins or absolute positioning.
- Scale (Pencil: "Sizes" on the Mascot States board):
  - **sm 64**: inline beside text (scan header, calendar free day, empty History month).
  - **md 120**: every empty state, notifications, nothing found, cancelled, deleted subscription.
  - **lg 160**: whole-screen moments only (Home with nothing tracked, All caught up).
- `Mascot` takes `size: 'sm' | 'md' | 'lg'`. Float and tilt are gone, so every coin is still and upright. `EmptyState` always uses md. Two screens drew the image directly (results empty, cancelled); both now use `Mascot`.
- Overlaps fixed:
  - Scan header: the coin had `marginVertical: -14` and sat on the "a month so far" tile. It's now in the row's normal flow.
  - Cancelled: the coin hung 47px over the card's right edge. It now sits above the card, and the confetti moved up with the content.

## Mascot tiers follow the space they fill (1 Nov 2026)
- User: the calendar free-day coin was too small. Cause: I'd put it on the inline tier (64), but it fills a whole section.
- Research: Carbon, Salesforce Lightning, SAP Fiori, VTEX Shoreline and Atlassian all agree.
  - The space an empty state fills decides the illustration size.
  - Sizes come from fixed tiers, never resized ad hoc.
  - If an illustration has to shrink to fit, drop it and use text.
- Tiers, re-mapped:
  - **sm 64**: inline in a row. Only the scan header.
  - **md 120**: an empty section on a busier screen (calendar free day, empty History month) and Cancelled, where the card is the hero.
  - **lg 160**: the whole screen is the empty state (every `EmptyState`, Home, Notifications, nothing found, a deleted subscription, all caught up).
- `Mascot`'s `size` is now required, so every use names its tier.

## Widgets redesign: ink posters (1 Nov 2026)
User: "the ui for the widgets look terrible". A sun/cream sticker pass came first. The user then said they expected it to be "cinematic", meaning more dramatic, so both widgets became dark ink posters. Board: "Widgets & Reminders" → "Widgets (ink poster, 1 Nov)", with data and empty, matched to the emulator.
- **References**
  - Dribbble, Toufiq Hossen's iOS widget set: the calendar tile where the date number is the whole widget → the giant day on Next charge.
  - Pinterest, a subscription-tracker pin ("$112 spent"): a huge total above a list with day-number chips → the This month total and the row chips.
  - Dribbble, Piqo Studio's iOS widgets: one tiny caps label, one big value, generous padding, one accent per tile → the label/value rhythm.
  - Dribbble, Diana Larussa's "Feed me!" widget: one bold colour field, no chrome → the single sun accent on ink.
  - Mobbin returned 403 and Pinterest wanted a login, so those two references came from what loaded.
- **Hierarchy:** one sun element per widget. Next charge: the day of the month at 72sp, with month and weekday beside it, and name and amount at the bottom. This month: the total at 46sp (36sp past 5 characters) with "GH₵" small above it. Everything else is cream at 100/60/40%.
- **Card:** ink `#1E1712` face with a 2dp warm brown `#3A2F27` hairline, so it holds its edge on dark wallpapers (Glance has no borders, so it's a box inside a box). No offset shadow: it vanished on dark wallpapers and fought the poster look.
- **Data:** absolute dates only. `when` ("Tue 3 Nov") is split inside the widget; row chips show only the day. No new props were needed.
- **Empty:** a sun "+" with ADD / A PLAN takes the date's place; This month reads 0 with "All clear / Tap to add a subscription".
- **Not done:** brand logos and the coin mascot. Glance can only load bundled drawables or files the app copies to `widgetsDirectory`, so logos need a `logo` file-URI prop from `phone-sync.android.ts`.
- **Brand logos (added after the poster pass):** Next charge puts the logo small (34dp, radius 10) top-right, floating over the empty corner beside the date. It doesn't push the date down, because a 2×2 has no height to spare. This month swaps the day chip for the logo (30dp); the day moves under the name ("Tue 3", 10sp). Brands with no artwork show their initial on a brown tile, same as the app's BrandIcon fallback.
  - Widgets only read files, so the app has to copy `assets/brands/<slug>.png` into expo-widgets' `widgetsDirectory` and pass a `file:` URI as the optional `logo` prop. That copy lives in `phone-sync.android.ts` and is handed to its owner. The plan's initial shows until it lands.

## App icon, light and dark (1 Nov 2026)
- Pencil board "App Icon": a coin with ₵ inside a repeat arrow, money that comes round again, in Mood A.
  - **Light:** a cream coin with an ink outline and a hard shadow, on sun. This is the launcher icon and the light splash.
  - **Dark:** a sun coin on ink, used for the dark splash.
  - **Themed:** a white monochrome layer, which Android 13+ tints to the wallpaper when themed icons are on.
- Android uses one adaptive icon in both modes. Dark mode reaches the user through the themed icon and the splash.
- Assets: `icon.png`, the `android-icon-*` foreground, background and monochrome layers (with the coin inside the 66dp safe zone), and `splash-icon.png` plus `splash-icon-dark.png`. `app.json` sets the splash width to 120 and gives it a `dark` variant.
- Checked on the emulator: the launcher icon and the light splash. The themed icon and the dark splash aren't checked yet.

## Scan results: things to check (1 Nov 2026)
- The real scan can't always name a repeat: Apple bills iCloud, TV+ and Music the same way, and some merchants are unknown. These now go to Review instead of being dropped or guessed.
- Frame 09 already designed this, and the code had drifted. Now matched: "N more need a quick look" under the stacks, and the button reads "Review them now" when there's anything to check. With no named finds, the headline reads "N to check".
- Pencil frame `d49yA`: removed the stale "From SMS and Outlook" line, and renamed the last stack "Health, music & more" (it now holds the new **Other** category).

## Scope change: spending log (1 Nov 2026)
- subtrack grows from subscriptions-only to **subscriptions first, all spending around them**, prompted by a friend's expense app (every entry typed by hand; naming a subscription is a paid feature).
- We already parse every MoMo and bank debit; the log keeps the ones that aren't repeats, sorts them into categories, and adds a fast manual entry for cash.
- Plan with recommended decisions: `plans/spending-log.md`. Designs (Spending tab, Log a payment, categories, To sort deck, Home card, Insights switch) come before code.

## Spending log screens (1 Nov 2026)
Plan: `plans/spending-log.md`. Light row at y 10000, dark row at y 11300 (same x), all Mood A.
- **30 Spending** (`Gm8EE`): a new tab between Home and Calendar (tab bar now has 5 tabs plus Add). Month chips; the mint hero "Spent in November GH₵ 4,286" is the one loud element, with a split bar by category and a "₵1,240 on subscriptions" chip. Under it a quiet "6 payments to sort" row, a scrolling strip of category totals (it doubles as the split bar's legend), then payments grouped by day with a day total. Rows show a name, then "category · paid from" (and the note in quotes). Subscriptions keep their brand logo; everything else gets its category icon.
- **30b Empty month** (`rWVZK`): no hero; the mascot at md (120, section tier), "Nothing spent yet in November", and a "Log a payment" button.
- **12d Home · Spending card** (`H4Ihgj`): Home stays subscription-first. A white card under the action tiles reads "Spent in November · GH₵ 4,286 in all" with a small sun "6 to sort" chip.
- **31 Log a Payment** (`Pctwk`): amount first (display 64), "Add a note" pill, category and paid-from cards, a 4×3 number pad, and "Save GH₵ 25". The date chip at the top defaults to Today.
- **31b Pick Category** (`X9V2vt`): 3-column grid sheet of the 14 default categories plus "New category"; "Edit" opens 35.
- **32 To Sort** (`IsDpM`): reuses the Review deck. The card shows who (Kofi Mensah, sent with MoMo), the amount and the SMS. Below it the likely categories as chips (a tap files it and advances), "Always file Kofi Mensah here" (on by default) and "Skip for now".
- **33 Payment Detail** (`M4hlNp`): the category colour fills the top (like Subscription Detail's brand colour), then category, paid from and note rows, the "Always file Shoprite here" toggle with its count, the SMS it came from, and "Not spending? Remove it".
- **34 Category view** (`EpTs7`): month total with change on last month, a six-month bar strip, where the money went (merchant bars) and the category's payments.
- **35 Categories** (`bq5ub`) and **35b New Category** (`t0hcrS`): reorder with grips; Subscriptions is locked first (it's filled automatically). New category: name, 12 icons, 8 colours.
- **18b Insights · All spending** (`jgXmx`): a Subscriptions / All spending switch above the year card (same sun selection style as Week/Month/Year). The donut covers Subscriptions, Rent & home, Groceries, Eating out and everything else; the alert becomes "Eating out is up 30%".
- **15b Add Sheet** (`AaQFR`): the sheet is now "Add": Log a payment, Add a subscription, From a receipt, Rescan my SMS.
- **09c Scan Results** (`dUlLg`): one quiet row after the stacks, "Plus 412 other payments · sorted into your spending, 9 to check".
- **Category palette** (icon on a tinted square, lucide icons): Groceries #3DDC97 basket, Eating out #FF5A36 utensils, Transport #5BC0EB taxi, Data & airtime #FFD23F phone, Bills #FFB547 zap, Rent & home #C9A7FF house, Health #FF9EC7 heart-pulse, Personal #C9A7FF sparkles, Clothing #7FD1C7 shirt, Family & gifts #FF9EC7 gift, Giving #FFB27A hand-heart, Transfers/Fees/Other #D9D2C7, Subscriptions ink with a sun repeat icon.
- **Selected states use `$solid`** (not `$ink`), so they stay dark with sun text in dark mode, matching the app's chips. Older dark frames (e.g. 28 History · Dark) still use `$ink` and show a light chip; worth fixing in a later pass.
- Mascot images for the design file are in `design/assets/mascot/` (copied from the app), used as image fills.
- **Built (1 Nov 2026):** all of the above in the app, checked in the web preview. Differences from the frames: no search button on the Spending tab yet; the To sort card's icon is the Transfers icon for every unknown payment; hand-logged payments are named after their category (the note shows under it).

## Spending lives in Insights; four tabs again (1 Nov 2026)
- Five tabs was too many, and spending is another view of the money Insights already charts. The Spending tab is gone; the bar is Home, Calendar, Insights, Settings again.
- **Insights › All spending** (`jgXmx` / `o1DgOi`) now ends with the "N payments to sort" row and **Latest payments** (four rows) with **See all**.
- **See all** opens **30 Spending · All payments** (`Gm8EE` / `A7v1i`), now a pushed page with a back button and no tab bar (same for the empty month, `rWVZK` / `B4SCW`).
- Home's spending card opens Insights on All spending.
- Charges from a service we know (Netflix, Boomplay…) are filed under Subscriptions with its logo even when you don't track the plan; only people and unknown shops wait in To sort.
- Checked on the emulator: three test texts took the month from ₵225 to ₵919 (Shoprite ₵186, a ₵500 transfer and its ₵7.50 fees; the cash-out was skipped), the transfer waited in To sort, and a Bolt text went straight to Transport.

## Charts, counting totals, cash and dollars (1 Nov 2026)
- **No grid lines on charts.** The graph-paper texture behind the Insights year card and the donut is gone (hidden in the eight Insights frames; `GraphPaper` removed from the app). The dashed "average" line on the bars stays: it's a reference, not a grid.
- **Big totals count to their value** (`components/count-up.tsx`): Home, Insights (both views), Spending, History and a category's month. From 0 the first time, then from the old value when it changes (month or range switch, a payment logged). 700ms, strong ease-out (`0.23, 1, 0.32, 1`), so it lands fast and settles. Runs on the UI thread on phones; reduced motion or hidden amounts show the number at once.
- **Cash:** withdrawals (MoMo cash-out, ATM) count under a new **Cash** category. Cash you log by hand comes off that month's withdrawals, so nothing is counted twice.
- **Dollar card charges** are counted in cedis at today's rate (fetched once a day; your own rate in Settings › Currency), shown with "≈" and the dollar amount.

## Motion pass: five fixes from the animation audit (1 Nov 2026)
Found with the find-animation-opportunities pass; everything else in the app was judged right or rejected (tab switches stay instant; lists, the donut and keypad digits don't animate).
1. **One empty state on every tab.** Home's empty screen now uses the shared `EmptyState` (with the ₵ ✱ marks and a second "Add manually" button), so switching between empty Home, Calendar and Insights keeps the coin, title and buttons the same size and place. It fades in once (200ms) and doesn't replay on tab switches.
2. **Sliding switches in Insights.** Week/Month/Year and Subscriptions/All spending use one `Segmented` control: the sun pill slides to the chosen option (200ms, ease-out `0.23, 1, 0.32, 1`); the view below crossfades (150ms) when the scope changes.
3. **Categories settle after a drop** (`LinearTransition`, 200ms ease-out) instead of snapping into the new order.
4. **To sort: a filed card lifts away** (fade up, 180ms) as the next one slides in. Phones only.
5. **Payment detail crossfades its colour** (200ms) when you change the category.
Reduced motion: each of these moves without the travel.

## 25 Rescan: the outcome lives on the card (1 Nov 2026)
- The loose "N already tracked" and "N already waiting in Review" lines under the list felt like notes left on the page. They're gone. The sun card now carries the whole outcome, in the same shape as History's month card: "Since 3 Oct" / "2 new found" / progress bar / a solid chip "2 waiting in Review" and soft text "14 tracked, up to date" (or "charges updated" when a rescan added charges to a plan).
- **25b Nothing new** (`UY6rY` / `ee5J6`, at x 5640): when nothing is new, the list gives way to the sleepy coin at md with "Nothing new since 3 Oct" and one line pointing at Review when something waits there. The button reads "Review 2 waiting", or "Done".
- Rows show the plan's real cycle and source ("Monthly · MTN MoMo"), not placeholder text.

## Motion pass from the audit (1 Nov 2026)
- **One empty state everywhere.** Home now uses `EmptyState` like Calendar and Insights (with its ₵ ✱ marks and a second button), so the coin, title and buttons sit in the same place on every empty tab: no jump when switching.
- **Segmented switches slide.** Week/Month/Year and Subscriptions/All spending share `components/segmented.tsx`: the sun pill slides to the chosen option (200ms, ease-out `0.23, 1, 0.32, 1`), and the view below crossfades in 150ms.
- **Category rows settle** after a drag (`LinearTransition`, 200ms ease-out) instead of snapping into the new order.
- **A filed To sort card leaves upward** (180ms fade-out-up, phones only), as if filed away; the next card still slides in from the right.
- **Payment detail's colour crossfades** (200ms) when you change the category.

## 23 Cancel Celebration, one loud thing (1 Nov 2026)
- Before, four things competed: the big brand card, the stamp across its price, the mascot (overlapping the card in the frame) and the ₵840. Now the yearly saving is the one loud element.
- Top to bottom: the celebrating coin at lg (160, in the flow, never over anything), **"GH₵ 840 / back in your pocket every year"** at display 64, then the cancelled plan as a small white receipt tilted −2° (logo, name, "GH₵ 70 / month") with a small **CANCELLED** chip at its right that no longer hides the price, the "We'll flag it…" line, and a solid ink **Done** with **Undo** under it. Mint background stays in both modes, so the ink stays ink.
- Motion: coin pops in (spring), the number counts up from 200ms, the receipt drops in at 520ms, the stamp slams on at 900ms with the success haptic and the confetti burst from behind the receipt. Reduced motion: five still pieces around the coin, nothing moves.
- Frames: `Abh45` (light) and a fresh dark copy `g31ODl` at (1410, 5500), replacing the old dark frame.
- **Real confetti on the cancel celebration** (`components/confetti.tsx`): 56 paper pieces burst from behind the card as the stamp lands, slow with air drag, fall, sway, spin and turn over, and fade at the end of their life (about 2–3s). On the UI thread; behind the card and coin. Reduced motion keeps the still pieces from the design.

## Copy pass: no explanations, no technical words (1 Nov 2026)
- **Rule:** a screen says what it is and what you can do; it doesn't explain how it works. Empty states are a title plus at most one short line (the body is now optional). Dialogs keep only what you need to decide.
- **Plain words:** "texts" not "SMS" (Payment texts, Scan my texts, Rescan texts, From your texts); "dollar" not "USD"; "shop" not "merchant"; "login codes" not "OTPs"; no "parsed", "debited", "CSV or JSON".
- **Cut:** the explainer lines on Reminders, Export, Payment texts, Currency (both notes), Calendar, Insights and Home empty states, the delete/cancel dialogs, the receipt and details save dialogs, Rescan's "nothing new", To sort (row and done state), the "always file" subtitle, the Categories hint, Notifications' empty line, and onboarding's results-empty line.
- **Toasts:** "Coming soon" / "X is coming soon" instead of "…is coming. We'll let you know."; "Everything deleted".
- Payment texts settings now show the real last check ("Checked Sun 11:52") instead of a fixed time.
- Pencil frames match the new wording (53 lines updated, 12 explanation lines hidden, light and dark). Left as they are: the sample text messages inside the designs, the CSV/JSON format options on Export, and the dropped Outlook frames.

## 13 Subscription Detail, one loud thing (1 Nov 2026)
- Before: red background, 48pt price, a "+17%" burst over the header, three tiles, then two giant equal buttons (green Keep, red Cancel). Now the price is the one loud element.
- The brand-coloured top stays (Payment detail follows the same pattern). Under the price, one row: the sun "Next: …" pill and, when a price went up, a quiet white chip "↗ Up 17% since Sep" in tomato. No burst.
- The sheet: the three stat tiles as before; **Charges** as a white list card (date, source, amount; a rise shows a small "+₵20" pill, like History); the reminder row; and one quiet action, a white pill **"✂ I've cancelled this"** in tomato. "Keep it" is gone: keeping is what happens on its own.
- Frames `YOvnc` (light) and `F1XZz` (dark) edited in place.

## 10b All caught up, calm (1 Nov 2026)
- The frame still had the busy version: tilted cards with the coin over them, two stat tiles, a yellow total card, an "Added" list and two buttons. The app had already been trimmed; the frame now matches it, with one addition.
- Top to bottom: the celebrating coin at lg (in the flow), **All caught up** (title 30), "Kept 2 · dismissed 1" in soft text, a small white list of what you kept (logo, name, cycle · source, amount; at most three, then "and N more"), "GH₵ 2,093 a month now", and one **Done**. Undo stays in the corner. No "Rescan texts" link: Rescan lives on Home.
- Frames `s16xs` (light) and `E3pZG` (dark) rebuilt in place.

## Settings catch-up and the last of Outlook (1 Nov 2026)
- **19 Settings** gains a **Categories** row (count, opens 35) under App, and the Currency row shows the dollar rate ("GH₵ · $1 = ₵11.67"). The Outlook row is gone; the notifications row reads "Payment notifications". The privacy card reads "1,002 payments read · nothing uploaded". Same in the app.
- **06 Connect Sources**: SMS alerts and Gmail (Soon) only; "Step 2 of 3"; the button reads "Connect SMS alerts".
- **08 Scanning**: the Outlook receipt row is a MoMo payment now; the stats line is "812 alerts · 61 payments".
- Deleted the frames for a feature the app no longer has: 07b Outlook Access, 07c Outlook Didn't Connect and 19b Settings · Outlook, light and dark.

## 14 Calendar: one quiet toolbar (1 Nov 2026)
- The top had two rows of controls: two 48px round arrows beside the month title, then a row of pills (view, filter, Today). Now the title row is just the month and its "13 charges · GH₵ 1,863" line, and everything else sits in one 36px toolbar: the month/list switch and the filter on the left, and on the right one capsule with ‹ and › and, only when you've moved away from this month, a small "Today" pill between them. Swiping the grid still changes month.
- Frames `s0c9ah` (light) and `LnQLZ` (dark) edited in place.

## Gmail screens (1 Nov 2026)
- **06 Connect Sources**: Gmail is a real choice now ("Receipts and bills", sky mail badge), no "Soon". **06b** shows both picked: "Step 2 of 4", button "Connect both".
- **07g Gmail Access** (step 4 of 4, after the texts permission): same layout as 07. We read: receipts from shops and apps, renewal and billing emails, just the amount, shop and date (with the logos of services we look for). We never read: emails from people, attachments and photos, anything that isn't a payment. Button "Continue with Google" opens Google's own sign-in; "Skip Gmail" moves on.
- **07h Gmail Didn't Connect**: red badge, title, and a mint chip "Payment texts are still on" when they are. "Try again" / "Continue without Gmail". Nothing else on the screen.
- **19 Settings**: a Gmail row under Sources, below Payment texts ("On", or "Connect" before sign-in).
- **19b Settings · Gmail**: mint card "Reading receipts · ama@gmail.com · Checked Sun 8:02", then "Found in your email" with one switch per service found, "Check now", "Disconnect Gmail".
- **19b2 Signed out**: while the Google app is in testing, sign-in lasts 7 days. The card turns white with a red badge ("Signed out of Gmail · Last checked …"), the list dims, and the button reads "Sign in again". The button stays the one loud thing, so the card isn't red.
- The real sign-in button must follow Google's branding rules (the "G" mark); the frames show our yellow button as a stand-in.
- Frames: light at y 12600, dark at y 13900 (19b sits in the old 19b slot at 5270, 1300 / 4500).

## 19f Wipe data: choose what goes (1 Nov 2026)
- "Hold to wipe everything" was all or nothing. Settings now has a **Data › Wipe data** row that opens a screen where you pick what to clear: Subscriptions (plans, charges, reminders), Review queue (waiting and turned-down cards), Spending (payments and "always file here" rules), Your categories (the standard ones stay; their payments move to Other) and Settings (reminders, theme, dollar rate, onboarding). Each row shows its count. The first three start ticked; "Select everything" ticks all.
- The confirmation stays a two-second hold, labelled for the choice ("Hold to wipe 3 things", "Hold to wipe everything"). Wiping Settings or everything returns to the welcome screen; anything else returns to Settings with a toast.
- Frames `JL9IQ` (light, at 9030 × 1300) and `tFORL` (dark, 9030 × 4500); the Settings frames' last row reads "Wipe data · Choose what".
- **Built** the same day: onboarding (06 with Gmail, 07g, 07h), the Settings row and 19b/19b2, the reader and the duplicate check. The signed-out card uses `StatusCard`'s new `alert` look (plain card, coloured badge). The 07g logo row is eight services so it stays on one line on a phone.

## Gmail: more than one account (1 Nov 2026)
- **19b3** (light and dark) is the Gmail page now: the status card ("Reading receipts · 2 accounts · Checked …"), then **Accounts**, one row per account (a coloured initial, the email, "Checked …" or a red "Signed out" with a yellow Sign in pill), then "Add another account", then what was found. "Disconnect Gmail" is gone; tapping a signed-in account asks "Remove …? Your subscriptions stay." Tapping a signed-out one signs it back in.
- The whole-page signed-out look (19b2) is kept for when every account is signed out.
- A receipt sent to two of your accounts counts once.

## 14 Calendar shows payments too (1 Nov 2026)
- The empty state only offered "Add a subscription", but the calendar is the time view of everything, so payments from the spending log now land on their day as well. Subscriptions stay the loud thing: a day with charges shows its logos as before; a day with only payments gets a 5px soft dot under its number.
- The day sheet lists the charges, then a quiet **SPENT** label and the day's payments as the usual rows (category icon, name, "Groceries · MTN MoMo", amount). Its headline total adds both; the line under it reads "2 charges · 2 payments · paid". Payments are hidden while a category filter is on (filters are subscription categories).
- The empty month (no plans and no payments) now says "Subscription charges and the payments you make show up here, day by day", with **Add a subscription** and a quieter **Log a payment**.
- Frames `s0c9ah` (light) and `LnQLZ` (dark): the day sheet gained the SPENT list and day 2 the dot.

## One mark everywhere (1 Nov 2026)
- The app icon and the native splash used the coin mark (₵ inside a repeat arrow), but the in-app splash (01) and the reminder preview still used the old stacked-cards logomark, so the first two screens after launch showed two different logos. Both now use the coin mark (`splash-icon.png`); `logomark.png` is deleted. Every "Logomark" frame in the design file is the coin image now (`design/assets/icon/mark.png`, dark variant for dark frames), at 120 on the splash.

## The cedi notes are real notes (1 Nov 2026)
- The three green "₵" cards behind Home's hero were invented. They're now the real notes in the app's flat style, back to front: **GH₵50** (brown #B8743F), **GH₵20** (purple #8A5BA6) and **GH₵10** (yellow-green #A4B85A), the Bank of Ghana's colours for those denominations. Each has the portrait panel on the left (a simple head-and-shoulders standing in for the Big Six), "BANK OF GHANA" along the top, the Black Star, two guilloche lines and "GH₵ 10" at the bottom, with the big numeral in the top-right corner (under the card, as it would be in a wallet).
- Same construction in the app (`CediNote` in Home) and in all 36 "Cedi Note" frames across the Home and Add-sheet frames, light and dark.

## Onboarding: three screens before the scan, not six (1 Nov 2026)
- Before: splash → three welcome slides → country → sources → texts permission → (Gmail) → scan. Two of those steps offered one real choice (Ghana; texts), and the slides said "subscriptions" only.
- Now: **01 Splash** → **02 Welcome** (one screen) → **07 Texts** (Step 1 of 2) → **07g Gmail** (Step 2 of 2, skippable) → **08 Scanning** → **09 Results**. Country is gone from the flow (GH₵ is the default; the other currencies live in Settings › Currency as "Soon"). The sources step is gone: texts and Gmail each get their own screen, and each can be skipped.
- **02 Welcome**: one text (Ecobank, Netflix) becomes one row, with air around it. "Every cedi that leaves, found for you." / "Reads your MoMo and bank texts, on this phone, and spots what repeats." One button, **Get started**, and the trust line as small print under it (Stays on your phone · No bank login). The first cut had two bubbles, two rows, a longer body and three chips, and read as a tour crammed into one screen; everything that could be said later (spending, reminders) now is.
- Frames deleted: 03, 04 (welcome slides), 05 Country, 06 Connect Sources, light and dark. `LybsL` / `I9A0lX` are the new welcome. 07 and 07g carry the new step labels.
- The notes behind Home's hero were redrawn after the real 2007 series (pale left field with the Black Star, ₵10 top-left, BANK OF GHANA, the Big Six on the right, the denomination band), replacing the first attempt.

## W1 Website (1 Nov 2026)
One page at `subtrack.bernardyamoah.com`, the distribution channel while the app is off the Play Store. Pencil frames **W1 Website · Desktop** (1440) and **W1 Website · Phone** (390), light and dark, at y 14944. Code in `subtrack/site/` (plain HTML/CSS/JS, Cloudflare Pages).
- **Same brand, bigger type.** Mood A tokens straight from the app (`paper`, `ink`, `sun`, DM Sans / Nunito Black, 2px ink outlines, hard 4px shadow, r-lg cards). Headline Nunito Black 76 on desktop, 42 on phone. Light and dark follow the system; the website never asks.
- **One loud thing: the sun Download button.** It is the only sun-filled block on the page. The footer repeats the call as a solid ink pill (like Done on 23 Cancel Celebration), so the page still has one yellow button. Feature cards are quiet white surfaces with a small coloured icon chip, same as Home's quick tiles.
- **Promise, proof, action.** Nav → hero (headline from 02 Welcome, body, button, "Free · v1.0.0 · 52 MB APK · Android 7 and up" read from `latest.json`) → four feature cards (texts, repeats, spending, reminders) → privacy as an **ink poster** (fixed ink fill and cream text in both modes, like the widgets) → three real screens exported from Pencil (Home, Insights, Calendar; dark variants in dark mode) → sender chips with the real brand icons (MTN MoMo, Telecel Cash, AT Money, Ecobank, GCB, Stanbic, Absa, Fidelity, CalBank, Standard Chartered; Gmail receipts marked optional) → six FAQ rows (Play Store, installing an APK, which texts, iPhone, Gmail, price) → footer with the celebrating coin and "Find yours." (no "Not on the Play Store yet" line and no credit row; the user cut both).
- **Android only, said three times:** the nav chip, the button label, the FAQ answer on iPhone.
- **Phone layout:** everything stacks; the hero shot is cropped to the top of Home; the three screens scroll sideways; FAQ rows collapse with the first two open.
- Screen exports live in `design/assets/screens/` (also copied to `site/public/img/`). The APK is never committed: `site/scripts/pack-apk.sh` copies the release build into `site/public/downloads/` at deploy time and writes `latest.json` (version, size, sha256).
- **Hosting:** Cloudflare Pages serves the page, but Pages caps a static file at 25 MB and the APK is 52 MB. The APK goes to an R2 bucket (`subtrack-downloads`), and a Pages Function at `/downloads/*` streams it from R2 on the same domain, falling back to the static folder locally. `latest.json` stays a static file.
- **Motion (find-animation-opportunities gate, app tokens):** the page is seen once, so the delight budget is small. Kept: a staggered hero entrance on load (headline, body, button, phone, 60ms apart, 360ms ease-out) with the Netflix sticker popping in last on the `pop` curve; feature cards, screens, poster, chips, FAQ and footer reveal once as they scroll into view (16px rise, 60ms stagger); FAQ answers fade up on open; the button press drops onto its shadow (120ms). Rejected: animating the mascot (always still), a floating loop on the sticker, hero parallax, hover effects on nav and chips. Reduced motion: opacity only. No Framer Motion: the site has no React, so this is CSS and an IntersectionObserver.

## 32 To sort, one card per place (1 Nov 2026)
- On a real inbox To sort held 629 payments; most were people (now filed under Transfers on their own) and payment gateways. The screen now shows one card per place ("Mel Dansoman Mini · 4 payments · Sept – Nov"), the total, the three latest payments and "+N more", and "File all 4 under". A pick files every payment there, now and later.
- Gateways (**32c**) read "Paid through OVA · 37 payments" and get no rule (they pay many shops); "Different shops? Sort these one by one" splits them into single cards.
- The footer has "Skip for now" and "Rest under Other", which files everything left. Frames light at y 10000, dark at y 11300 (x 6110, 6580).

## Sort with AI (1 Nov 2026)
- **32d**: under the title on To sort, a quiet row "Sort the rest with AI · Only place names are sent" (grape sparkle badge). First use asks once (a dialog says exactly what's sent); Settings → App has an "AI sorting" switch.
- What's sent per place: the statement name, a rough pattern ("4 payments, about monthly, usually GHS 50-100, paid by MoMo") and the note you typed when paying, when it's words. Never the text, exact amounts, dates, balances, gateways or people.
- Picks the AI is sure of (confidence 0.5 or more; guesses under 0.25 are not shown) are filed like a tap (with a rule); the rest show the AI's guess as the first button, yellow with a sparkle.
- The model is Jev (TypeSafe), through a relay on Cloudflare (`subtrack/ai-relay`) that holds the API key.
- After a run, the AI row gives way to a yellow "N suggestions ready · Accept all" row (one Undo reverses it), places with a suggestion move to the front, and gateways always sit at the back of the queue. The row has no second line ("Only place names are sent" was cut; the first-use question says it).
- Waiting To sort entries are re-filed by today's rules each time the app opens (`refileToSort`), so a rule change (people → Transfers) applies to old payments without waiting for a new text. On the real phone this took To sort from 26 places to 7 (all gateways).
- **32e To sort · Start** (light and dark): when the AI could help, To sort opens on a start step: a grape sparkle badge, "26 places to sort.", the yellow **Sort with AI** button, and "Sort them myself" under it. With only gateways left it goes straight to the cards.

## Settings: no privacy banner (1 Nov 2026)
- The static "Everything stays on this phone · N payments read · 0 bytes uploaded" card is gone from 19 Settings (app and Pencil): it never changed, and with AI sorting on it wasn't strictly true.
- **File all under** is one row of category chips that scrolls sideways through every category (the AI's pick first, then Groceries, Eating out, Transfers, Bills, then the rest). The "More" button is gone. Same in Pencil (32, 32c, 32d, light and dark).
- **All sorted** (end of To sort) bursts real confetti from behind the coin (the same Confetti as the cancel celebration); still with reduced motion.

## AI in scans (1 Nov 2026)
- One switch, **Use AI** (Settings → App, under Categories; was "AI sorting"). With it on, after every scan (on open, a new text, Rescan, Gmail):
  - new places in To sort are sorted in the background (confident picks filed, the rest saved as suggestions that show on To sort with "Accept all");
  - Review cards for unknown names are checked "is this a plan that renews?" and clear no's are dropped (texts under 0.25: name + rough pattern; emails under 0.3: sender + subject, never the body).
- Each place or card is asked once (`subtrack.ai` store). Tried on the relay: "Kente Fit · Membership receipt" 0.81, "Jumia · order shipped" 0.04; a gym 0.44, Chopshop 0.22.

## 32e To sort · Start, redesigned; 32f All sorted (1 Nov 2026)
- **What was wrong with 32e:** the grape sparkle badge was a second colour block fighting the yellow button; two thirds of the screen was empty paper, so "26 places to sort." floated with nothing showing what the places were; the frame still carried hidden leftovers from the Gmail screen it was copied from ("Step 4 of 4", "We read / We never read"), and there was no Close.
- **32e now (`C5MS7r`, dark `C1bH9`):** Close in the corner, "26 places to sort." with one fact under it ("84 payments · GH₵ 3,420"), and in the middle a quiet preview of the deck: two paper-2 back cards fanned at -4° and 3° behind a white card listing the first three places (shop icon, name, "4 payments · Aug – Nov", amount) and "+23 more places". The yellow **✦ Sort with AI** button is the one loud thing (the sparkle moved into the button; the badge is gone). "Sort them myself" steps down to soft ink.
- **32f To sort · Done (`bK37w`, dark `kwhZS`), new:** the end of the deck, built like 10b All caught up: the celebrating coin at lg, **All sorted**, "26 places · 84 payments", a small white card of where the money went (category icon on its tinted square, name, "9 payments", amount; three, then "and N more"), "GH₵ 3,420 filed", one **Done**. Undo stays in the corner.
- **Motion (user: "it should be animated", "add confettis"):** on the start step the top card drops in and settles (spring, 500ms, damping 0.75), then the back cards fan out from under it (180ms later) and the rows fade in one after another (70ms apart). On All sorted the coin pops in (spring from 0.8, damping 0.6), the card drops in at 420ms as the confetti bursts from behind the coin, the rows follow. Reduced motion: no springs, still confetti pieces around the coin (as on Cancelled).
- App: `spend/sort.tsx` (`DeckPeek`, `AllSorted`); `Button` takes an optional icon. Checked in the web preview, light and dark. The Pencil rows use the first three places busiest first, the same order the deck opens on.
- **09c Scan Results:** a stack with no subscriptions in it is no longer shown (app only; the frames already show four full stacks).

## 07i Use AI, in setup (1 Nov 2026)
- The last setup step (after the texts and Gmail steps, before the scan; skipped when AI is already on): grape sparkle badge, "Let AI sort your payments?", **We send**: shop names and email subjects, how often you pay (roughly), notes you type when paying; **We never send**: your texts or email bodies, exact amounts or balances, people's names. "Use AI" / "Not now". Light and dark.
- With it on, the first scan sorts To sort straight after reading, and Review cards are checked as the results are saved.

## Cut: History and the Reminders list (1 Nov 2026)
User agreed to cut both after a redundancy pass ("Yes, cut both").
- **28 History** repeated Spending: the same month-by-month "what left your account", one loud total with quiet charges below. Subscription charges already live in Spending's Subscriptions category (34, `/spend/category/subscriptions`), which also has last month and six months of bars. Home's History shortcut and the "Scan finished" notification now open that page. The 28 History boards (light and dark) are deleted.
  - Trade-off: History projected charges from each plan; the category page lists real debits from the SMS log. A plan added by hand with no matching SMS shows no charges there. Its own detail page still has Charge history.
- **27 Reminders list** was a fourth view of "what's charging soon", after Home's Coming up list, the Calendar tab and Notifications. Each plan's reminder is still set from its detail page (26 Reminder), and the default reminder from Settings. Home's Remind shortcut is removed on every Home and Add-sheet board; the row is now Review · Scan MoMo · History · Receipts.
- Code: `src/app/history.tsx` and `src/app/reminders.tsx` deleted; `(tabs)/index.tsx` tiles and `data/notifications.ts` repointed.

## Release 1.0.1 (1 Nov 2026)
- Version 1.0.1, versionCode 2 (app.json and android/app/build.gradle). The higher versionCode lets the APK install over 1.0.0 without uninstalling. Contents: the ink-poster widgets with brand logos, History and the Reminders list cut, plus the SMS reader and Gmail work landed today.
- Installed over the existing app on the test phone (CPH2747) and the emulator; data kept.
- Site: `subtrack-1.0.1.apk` is in R2, and `latest.json` and both download buttons point to it. The 1.0.0 object is still in R2, but nothing links to it.
- **Deploy gotcha:** `wrangler pages deploy` names the branch after the local git branch (`master`), which made the first upload a Preview. The site's `npm run deploy` now passes `--branch main` so it goes to Production.

## Version, and no more reassurance lines (1 Nov 2026)
- 19 Settings ends with a quiet "subtrack 1.0.1 (2)", read from the app's own config, so it always matches the installed build.
- Cut: "Reads your MoMo and bank texts, on this phone…" and "Stays on your phone · No bank login" (02 Welcome), "Turn it off any time in Settings." (07), and "Nothing is uploaded" from the texts permission prompt (not true with AI on). App and Pencil. The website (W1) still says "Nothing leaves your phone / No server"; it's the site session's, and now out of date.
- **Scanning never goes blank**: while texts (then Gmail) are read, 08 Scanning shows its own header ("Reading your texts…" / "Reading your Gmail…", the searching coin, "0 found so far") instead of an empty dark panel; Rescan shows its header, a "Reading your texts…" card and empty rows instead of a transparent view (the dark window showed through).
- **19e Export**: Receipt or CSV only; JSON is gone (and the "Charge history · JSON only" row with it).
- **Setup skips what is already done**: on "Get started", texts already allowed and a Gmail account already connected (and signed in) count as connected and get no step; with AI on too, setup goes straight to the scan.
- The "We never read" boxes are gone from the texts and Gmail steps (07, 07g), and "We never send" from the AI step (07i); each step keeps only what it reads or sends. App and Pencil.
- **08a Reading Gmail** (Pencil, x 2820 y 12600): while the first scan reads, the searching coin sits still in the middle, with "Reading your texts" then "Reading your Gmail", and for Gmail a sun bar that fills with real progress and "142 of 300 emails". Replaces the header with the coin in the corner.
- The same reading screen shows in Settings → Gmail while it reads (after connecting an account, and on Check now), with the email count, before the "N waiting in Review" toast.

## Second copy pass: fewer explanations (1 Nov 2026)
- Cut: the empty-state lines on Home ("Find them in your texts…"), Insights, Calendar, Export and Spending ("Paid in cash? Log it."); "Not listed? Add it by name." (the button already says Add "…"); "Your subscriptions stay." in the disconnect dialogs; the status-card details "Receipts and bills" and "New payments won't show up."; "Choose what" on the Wipe data row.
- Kept, because they stop a mistake or answer what you just did: "This only removes it from subtrack, not from the service.", "Cancel it with … first.", Wipe's "Nothing is cancelled.", the AI consent text, "Nothing has changed.", "Pick at least one thing to wipe.", and "A free day." (a status, not an explanation).
- **19d Currency**: cedi and dollar only. Naira and shilling are gone (app and Pencil); "Show amounts in" lists Ghana cedi (selected) and US dollar.
- **Show amounts in US dollar** works: picking it in 19d converts every figure (cedi(), the short forms, the counting totals, the widget) at today's or your own rate, cents under $100 ("US$ 2.06"), whole dollars above. Amounts are still kept and typed in cedis. Switching redraws every screen once and lands back on Settings with a toast. No rate yet → it stays on cedis and says so.
- **Wipe data → everything keeps Gmail connected** (it used to sign you out); setup then skips the Gmail step.

## Spending on the Calendar (1 Nov 2026)
- **14d** (light and dark): a full-width **All · Subscriptions · Spending** switch under the month title. Day cells are shaded by everything that went out that day; charge days keep their logos, spending-only days (and every day in Spending) show a small amount ("₵228"). The month line follows the switch: All "GH₵ 6,073 · 13 charges · 42 payments", Subscriptions "13 charges · GH₵ 1,863" (with the paid bar), Spending "42 payments · GH₵ 4,210". The category filter shows only in Subscriptions. The day list shows "SPENT" only when both kinds are there; the list view adds each week's payments under its charges.

## 19e Export receipt, retouched (1 Nov 2026)
- The subtrack coin mark (the app icon) instead of a generic layers icon; a faint "Printed 1 Nov 2026, 22:00" line under the title.
- "PLAN · GH₵ A MONTH" column header once, so rows stay bare numbers (it follows Settings → Currency); a small logo on every row; "yearly" as a muted tag, not "(yearly)" in the name; dotted leaders like a till roll.
- No container: the receipt sits on the page full length (the page scrolls), notches cut to the page colour. Saved receipts always show real figures, even with amounts hidden.
- The single-plan receipt matches: "Monthly" (not "Monthly subscription"), the same faint Printed line, and a small coin + "subtrack" above the barcode, so a saved image says where it came from.

## 19e Export: Subscriptions | Spending (1 Nov 2026)
- The tabs choose **which receipt**, not a file format: **Subscriptions** (the till receipt as before, with "One for each subscription") or **Spending**.
- **Spending receipt** (Pencil "Receipt export · Spending"): the same ticket, "My spending · {month}", each category with its colour dot, biggest first, "TOTAL SPENT" and "N payments · {month}". Code: `components/spend-receipt.tsx`, reusing the ticket, perforation and barcode from `receipt.tsx`.
- Month chips above it list only the last six months that have spending; the newest one is picked first. They're hidden when there's just one.
- CSV is a quiet row under Options, "Spreadsheet (CSV)", and exports whichever tab is open: subscriptions, or that month's payments (date, paid to, amount, category, paid from, note).

## Export receipt variants (1 Nov 2026)
Three directions for the shareable receipt, to pick one. On the canvas right of "Receipt export · components": R1 and R2 at y 358 (x 8520–11440), R3 at y 2204 (x 8520 and 9020), each light and dark. All three keep the same facts: November 2026, the 14 plans with the monthly price of each, GH₵ 1,973 a month, GH₵ 23,676 a year, the coin mark, the printed date. No decimals, 2px outlines, the 4px hard shadow.
- **R1 Receipt · Till roll** (`i1hbGV` / `iWOQQ`): the current receipt as printer paper. Square cut, a torn zigzag at the top and bottom instead of notches and a scallop, "* * *" rules instead of perforations, every number, label and code in JetBrains Mono; the mono TOTAL/MONTH at 28 is the loud thing. App: replace the notch and scallop rows with a zigzag strip (SVG polygons), set amounts and labels in the mono font, keep the barcode. Smallest change.
- **R2 Receipt · Sticker card** (`JvJt5` / `WZ1Ir`): a 360-wide sun card with the ink outline and hard shadow, the mark top-left, the month and plan count top-right, "GH₵ 1,973" at display 64 as the one loud thing, the plan list in a cream panel, the subtrack signature and printed date in the foot. Made for sharing as an image. App: a new card view inside the same view-shot wrapper, reusing the receipt rows; no notches, no barcode.
- **R3 Receipt · Ink poster** (`D9g9d` / `pMRqy`): the widgets' poster language at 360 wide. Ink face with the 2px brown hairline, cream type at 100/70/40%, "THIS MONTH" then the total in sun at display 84, the plan list on faint leaders, mark and printed date in the foot. App: a fixed-colour dark card regardless of theme, the dark mark asset, sun only on the total.
- Decisions: the receipts keep fixed colours in both modes (they're saved images); only the page behind them themes. The new type is set in Nunito 900 / DM Sans directly, because `$font-display` and `$font-body` in the file still hold the portfolio's Newsreader / Schibsted Grotesk (19e's title resolves to Newsreader 900) from the 1 Nov token mix-up; `paper` and `ink` are the portfolio's greys too. The tokens still need restoring.
- Pencil: trees inserted through the MCP into a file that isn't the active editor don't lay out or paint until they're copied, so each variant was built, copied into place, and the original deleted.

## Export receipt: R2 sticker chosen (1 Nov 2026)
- User picked **R2 Sticker card** for the Subscriptions receipt ("make it high quality without a background when it is exported"). It fits Mood A best: the yellow sticker with the ink outline and hard shadow is the brief's own card language; R3 dropped the outline and shadow, R1 leaned on a mono face the system never chose.
- App: `components/sticker-receipt.tsx` (the sun card, mark, month, total loud at 56, the plans on a cream panel, signature and date), used by 19e's Subscriptions tab in place of the till-roll summary. The hard shadow is drawn as its own ink slab behind the card so every capture includes it. One-for-each tickets and the Spending receipt stay till rolls.
- Export: `lib/capture.ts`. The captured wrapper is transparent, so the saved PNG has no page behind it and sits on a chat as a sticker. Phone: view-shot PNG at the screen's density. Web: html2canvas-pro called directly with a clear background at 3× (view-shot's web path paints a white page). Checked on web: 1050×1776 PNG, corners alpha 0.
- Pencil: R1 and R3 frames stay on the canvas as the roads not taken.
- Spending tab too (user: "the spending tab shows the old one"): one `Sticker` card with two faces in `sticker-receipt.tsx`, `StickerReceipt` (plans) and `SpendSticker` (categories, "spent this month", count of payments). 19e's Spending preview and save use it; the till-roll `SpendReceipt` is no longer shown anywhere.
