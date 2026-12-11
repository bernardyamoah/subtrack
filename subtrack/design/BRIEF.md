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

## Website copy: plainer, shorter (2 Nov 2026)
User: "less jargons and unnecessary texts". Same layout and headline; every line says one plain thing.
- **Cut jargon:** "APK", the version number, the sha256 line, "no server", "renewal", "category", "Android 7 and up". The line under each Download button now reads "Free · 52 MB · Android phones": the size stays because it matters on mobile data.
- **Cut filler:** "Light and dark, following your phone", "Gone is gone", "That would be a bit much", the Play Store explanation about Google's review and "signed by me", and the full bank list in the FAQ (the sender chips already show it).
- Screens section is now "A quick look"; FAQ answers are one or two short sentences.
- **Pencil:** all four W1 Website boards (desktop and phone, light and dark) carry the same copy as the live page.

## Rule: every update gets a new version (2 Nov 2026)
User: "any update we make always update the version number."
- Before building an APK we ship or install, bump `expo.version` and `expo.android.versionCode` in `app/app.json`, and `versionName`/`versionCode` in `app/android/app/build.gradle`. Fixes and small changes get a patch bump (1.0.1 → 1.0.2), and versionCode always goes up by 1.
- `site/scripts/pack-apk.sh`, which `npm run deploy` runs first, enforces this. It stops if the APK's versionCode isn't higher than the live `latest.json`, or if `app.json` and the built APK disagree. `SKIP_VERSION_CHECK=1` overrides the live check, for example when offline.
- Website-only changes (copy, images) don't touch the app, so they have no version to bump.

## Tokens restored (2 Nov 2026)
- The file's `font-display` / `font-body` had been overwritten with Newsreader / Schibsted Grotesk, and `paper` / `ink` with a portfolio's greys (the 1 Nov mix-up noted under R1). Every frame rendered in a serif. Restored: `font-display = Nunito`, `font-body = DM Sans`, Mood A `paper #FFF4E0 / #121214`, `ink #1E1712 / #F5F5F2` (the app's `theme/tokens.ts` values, which never changed). Moods B–D got sensible paper/ink pairs again; they are exploratory only.

## Screen audit: what fell short of mobile standard, and the fixes (2 Nov 2026)
Every route captured at phone width, judged against the current bar (Copilot, Monarch, Rocket Money, Revolut, Emma; M3 list and nav specs; one loud element, no kickers, no explanatory paragraphs). Most screens hold up: Home, Review, Results, Detail, Calendar, Insights, Log a payment, Export, Notifications. The ones that didn't:
- **07 / 07g / 07i / 07h / 21 setup steps**: a title block pinned under the bar and half a screen of nothing above the button. Now the step's content (badge, title, "We read" box) centres in the room above the button; the back arrow and step count stay at the top. Sender/service logos sit on one row (26px) instead of wrapping one orphan onto a second line. The "We never read" boxes were already gone from the app; they're gone from the frames too. 07i reads "Step 3 of 3"; 07h has no step count. (`SetupScreen`.)
- **19b Gmail, not connected**: a blue banner and a button. Now it says what Gmail adds (two "What it reads" rows and the service logos) above **Continue with Google**. New frames `19b0` light + dark.
- **32 To sort, opened with nothing waiting**: showed "All sorted · 0 places · 0 payments" under a celebrating coin. Now "Nothing to sort / New payments land here." with the sleepy coin and Done. New frames `32g` light + dark.
- **34 Category**: the "₵50 less than Oct" pill squeezed the amount onto two lines. The pill has its own line under the amount.
- **35 Categories**: fourteen "None yet"s. A category with nothing this month shows nothing.
- **17 Receipt**: every field quoted the receipt line it came from ("from “Premium Individual”"). The result card already leads and the ? badge says "Check this"; the quotes are gone.
Motion pass (from the opportunities sweep; the frequent surfaces stay still, the rare ones bridge):
- **09 Results**: headline fades in, the total pill follows at 120ms, the stacks land one after another (60ms apart, the same `{duration: surface+140, dampingRatio: 0.75}` settle as Cancel and Sort), the "Plus N other payments" row after the last tile. One worklet per tile, made outside the worklet.
- **Details**: REPEATS uses the sliding `Segmented` (dark tone) like every other switch; validation errors drop in 6px over 200ms instead of appearing.
- **Settings › Theme**: the same `Segmented` (small, dark) — the pill slides rather than jumping.
- **ChoiceRow**: the promised lift onto the shadow is a 200ms motion (shadow grows, row rises half the offset).
- **Brand grid**: a filter tap crossfades the grid (150ms); the check badge pops onto the tile (pop curve, 240ms).
- **Wipe**: the hold button and the "pick one" line crossfade. **Subscription gone** and **Nothing found** fade in like every other empty state.
- Rejected: any idle/floating motion on the mascot (never), tab switches, list-row press drops, animating the hero number's notes, staggering data the user came to read.
Known web-only quirk: entering fades with a delay don't resolve in the hidden preview pane, so some titles screenshot as blank there; on device they show.

## Gmail: no cap, read in the background (2 Nov 2026)
- Before: each check re-read the newest 400 receipt-ish messages of the last year and stopped; anything older or beyond 400 was never seen.
- Now (`data/gmail.ts`, `domain/mail-sync.ts`): the first pass walks the **whole mailbox**, newest first, page by page (500 a page), and remembers where it got to, so it stops and resumes across app launches. Every message's headers are read once; a body is fetched only when the subject could be a receipt (`looksLikeReceipt`), and only mail that parses as one is kept on the phone (`subtrack.gmail` v3: `kept`, `seen` ids, `readUpTo`, `pass`). Once the pass is done, a check asks Gmail only for mail since the last read (less two days).
- Budgets, not caps: a read you wait for (the first scan, Check now) takes 4 pages (≈2,000 newest messages) and hands the rest to the background; the scheduled Android check (every ~30 min) takes 3 pages a run until the pass is done, then goes back to its 6-hourly rhythm.
- Settings › Gmail says "Still reading older mail · N looked at so far" while the pass runs.

## 25c Rescan · Nothing found (2 Nov 2026)
- Seen on the phone: a first scan read 1,351 texts, found no repeats, and the screen said "0 new found · 0 tracked, up to date · Nothing new since 2 nov" with a sleeping coin and Done. Wrong message (nothing was ever found), a loud zero, and no way on.
- Now, when nothing is tracked, nothing waits in Review and the scan found nothing: no sun card, no footer button. One empty state: the searching coin, "No repeats in 1,351 texts", "A charge counts once it has shown up twice.", **Add a subscription**, and "Senders we read" (Settings › Payment texts). New frames `25c` light + dark (`wzani`, `jX2Zo`).
- 25b (tracked plans, nothing new) keeps its card; the line reads "Nothing new today" on the day of the last scan, otherwise "Nothing new since 2 Nov" (the month no longer lower-cased).

## Gmail feeds spending too; the reading screen says what it's doing (2 Nov 2026)
- **Receipts are payments.** Every Gmail receipt that parses now lands in the spending log as well as feeding repeat detection (`captureFromMail`): a tracked plan files under Subscriptions, a known shop under its brand, the rest waits in To sort. A receipt for a charge a text already logged (same amount, within a day of an entry from another source) isn't logged twice (`notAlreadyLogged`, tested).
- **08a Reading your Gmail**: before Gmail answers, a short bar slides along the track and the line reads "Asking Gmail for your receipts…"; once there's a count, "142 of 300 emails"; under it, "3 receipts so far" (or "No receipts yet"). From Settings the screen stays up at least 1.4s so a quick check doesn't flash. Frame `sbKUr` has the extra line.
- **Settings › Gmail → Check now / Continue with Google**: when the check adds cards, it opens Review instead of leaving a toast that mentions it.

## Settings trims (2 Nov 2026)
- 19: the "Free trials ending" toggle is gone (the setting stays on underneath; nobody needs a switch for it). 19f Wipe data: the "Only removes it from subtrack. Nothing is cancelled." note and the "Select everything" link are gone; the rows and the hold button are the whole screen. Light and dark frames updated.

## Payment notifications: the third source (2 Nov 2026)
- What it is: the alerts MoMo and bank apps post on the phone, read through Android's notification access. The fallback when texts are denied or never come (app-made MoMo payments, some banks), and what Play Store builds without `READ_SMS` would live on. On-device, like everything else.
- Native (`modules/payment-notifications`): a `NotificationListenerService` that drops every notification except ones from the apps we listen to (patterns on the app's name or package, saved from JS), queues each alert on the phone, and hands it to the app's headless task `SubtrackPaymentNotification` where Android allows. `isEnabled`, `openSettings` (Android's notification-access screen), `setApps`, `drain`.
- JS: an alert becomes a text from the same sender ("MTN MoMo" → `MobileMoney`), so the SMS parser, the spending log and repeat detection read it unchanged (`domain/notifications.ts`, tested). A payment usually arrives twice (text + alert): an alert whose amount and sender match a text within 15 minutes is the same payment and isn't kept. Kept alerts live in `subtrack.notifications` (a year, 3,000 at most) and are merged into every inbox read. Queued alerts are drained on open, on each return to the app, and in the 30-minute background check.
- **19g Settings · Payment notifications** (`C70rK` / `ukq3P`, off state `N1roUg`): off → "Notification access is off · Reads MoMo and bank app alerts, even without texts" and **Allow in Settings** (the system screen; the card updates when you come back). On → "Reading payment notifications · Last Mon 10:47 · 212 read · 10 of 10 apps", the apps with the same switches as the text senders. The Settings row shows On/Off instead of "Soon".
- **21 No SMS access**: "Read payment notifications" opens the system screen; coming back with access on (or texts allowed after all) continues to the scan.

## New payments show while the app is open (2 Nov 2026)
- Found while testing payment notifications: Android refuses to run a headless task while the app is on screen, so a text or app alert that arrived mid-session only showed after leaving and coming back. Now, while the app is in front, it checks every 30 seconds (a one-row inbox query and the alert queue; nothing is read unless something came in). On a test payment to a second number the text landed and parsed; the MoMo app posted no notification for it, so on this phone the text is the path that fires.

## 08 Scanning, one loud thing (2 Nov 2026)
- What was wrong: the ink screen had four things shouting at once: a sun "9", a sun money tile, mint brand stamps and the raw text of every message ("Your card ending 4471 was debited…"). The bottom explained ("Chats and codes are skipped unread") and said "alerts" where the app says "texts". Both frames were ink, so the light frame ignored its theme.
- Now: paper, in light and dark from the variables. One loud thing: the count, 112px Nunito in ink with "found" beside it, ticking up. Above it a quiet "Reading your texts" and the searching coin (sm 64, in the flow). Each subscription found lands as a card at the top of the stack (white surface, 2px line, 4px hard shadow, 40px logo, name, "Monthly", "GH₵ 140"); the stack slides down as one column, older cards drop off the bottom. Footer: a sun bar in a 2px track, "412 of 812 texts", and a lock with "On this phone". No message bodies, no stamps, no money tile (the monthly total waits for Results), no explanation line.
- Cut from the app: the message replay rows (skipped, passed, bubbles, stamps), the running monthly total, the stats line. Kept: the per-message rhythm, the count ticker, the one-transform column slide, the sliding bar, haptics, the done beat, and the 08a reading screen before it.
- Pencil: the frames were rebuilt in place and copied over, so the ids changed: 08 Scanning `FkAnP` (x 3290 y 300), 08 Scanning · Dark `rGWqf` (x 3290 y 3500). The coin is the design folder's own `assets/mascot/mascot-looking.png`. Fonts: the `font-display` / `font-body` tokens hold Nunito / DM Sans again, so new text uses the tokens.

## Payments carry their time (2 Nov 2026)
- A payment read from a text, an app alert or a receipt keeps when it arrived (`at`), not only the day. On a row the time sits under the amount, small and soft ("GH₵ 212" over "3:50 pm"), so the line under the name never truncates into "3:5…"; 33 Payment detail reads "Fri 13 Nov · 4:12 pm". Payments on one day now sort by time (newest first; an entry with only a date goes after the timed ones). A payment logged by hand today takes the moment it was logged; one logged for an earlier day has no time. Frames 30 / 33, light and dark.

## 14 Calendar free day: a pointer, not a nap (2 Nov 2026)
- What was wrong: a day with nothing on it said so twice ("No charges" under the date, then "A free day." under a 120px coin) and left the rest of the panel dead. The coin at that size pulled the eye off the selected day in the grid, which is the one loud thing on the screen.
- Now: the sleepy coin drops to the inline 64 tier beside "Wed 4 Nov / A free day" (said once), the "+ Add" pill stays, and the space holds one fact you can use: **NEXT UP**, the next charge after that day as a row (logo, name, "Thu 5 Nov · Ecobank card", "GH₵ 140", "In 3 days"). Tapping it selects that day, in this month or the next. The nearest later charge this month wins; otherwise the earliest next charge after the day. Spending view keeps "No payments" and shows no row; a day past everything shows just the head.
- Pencil: new frames `14e Calendar · Free day` (`R30Di`, x 4302 y 12600) and dark (`J8QJv`, x 4302 y 13471), copied from 14 Calendar v2 with the day sheet replaced. The "A quiet month" state (nothing tracked at all) is unchanged.
- Coin cut (same day): user asked what the sleepy coin was for in the free-day head. Nothing: "A free day" already says it and the Next up row fills the space, so it was a fact shown twice. Gone from both 14e frames and the app. The sleepy pose keeps "A quiet month" (nothing tracked) and Notifications empty; the mascot states list no longer includes the calendar free day.

## Website hero: animated demo (2 Nov 2026)
The static Home screenshot in the hero is replaced by a looping stageshow demo, which the user asked for after installing the stageshow skill. Source: `demos/hero-sms/` (React + the stageshow kit in `demos/kit/`). `cd demos && npm run build` writes `site/public/demo/hero-sms.js`, `hero-sms.css` and `img/`.
- **Brand from subtrack.pen:** Mood A light and dark variables and `12 Home`'s measurements. The cedi notes are exported from that frame.
- **Story, about 9 s:** an MTN MoMo text (GHS 140.00 to NETFLIX.COM) drops in → the amount flies down as a sun chip → a Netflix row opens in Coming up → the total rolls from GH₵ 1,723 to 1,863 → the screen sleeps and wakes on the same Home (the loop's reset).
- **Phone width:** a separate compact design with no action tiles. Reduced motion shows the landed poster. The screenshot stays in the HTML as the no-JS fallback and is hidden once the demo mounts (`.has-demo`).
- **Site fix:** the kit's Collapse uses `data-reveal`, which the site's scroll-reveal rule hid. The reveal selectors in `styles.css` and `app.js` now skip `.ss-stage`.
- **Weight:** about 92 KB JS and 17 KB CSS gzipped, plus about 200 KB of PNGs.
- **Liberties to confirm:** detections really go to Review first, the SMS wording is invented, and Netflix is paid via MoMo here.

## Website "What it does": four card demos (2 Nov 2026)
Each card now has a small picture under its copy that plays once as the card scrolls in. Source: `demos/cards/` (st-read, st-repeat, st-sort, st-remind, plus the shared `st-cards/cards.css`). `demos/mount.tsx` mounts them and the hero into `[data-card-demo]` slots. One bundle, `site/public/demo/demos.js` and `demos.css`, about 94 KB JS and 18 KB CSS gzipped.
- **A set planned with stageshow's bento rules:** each card is a different kind of picture, and no brand repeats from the hero or across cards.
  - **Reads:** an Ecobank text; GHS 89.00, SHOPRITE and the date are marked, then pulled out as chips.
  - **Repeats:** a diagram. DStv charges on 14 Sep, Oct and Nov are joined by arcs, then "Repeats monthly · GH₵ 365" and a dashed "Next: 14 Dec".
  - **Sorts:** a stat. GH₵ 1,240 "on everything else in November"; a bar fills Groceries 470, Eating out 300, Transport 275, then Data & airtime 195, in the 35 Categories colours.
  - **Reminds:** subtrack's own reminder as drawn in 22 Notification & Widget ("Prime Video renews Thursday"), arriving on Tuesday with Thursday ringed.
- **Layout change:** the cards stay two across on wide screens (the four-across row at 1100px+ is gone), so each picture has room. Phones stack, with a separate compact design per picture.
- **Site CSS fixes:** the global `svg {}` and `[data-reveal]` rules now skip `.ss-stage`, because both reached into the demos.

## "₵42 to Bolt" notifications, whether the app is open or not (2 Nov 2026)
- Reported: no phone notification when a payment came in. Cause one: with the app open, Android won't run the background task, and the half-minute in-app check filed new payments silently. Now both paths post the same notification through one module (`data/payment-alerts`): one per new payment ("GH₵ 42 to Bolt" / "Transport", opening that payment), or one "5 new payments · GH₵ 310 in all" when more than three arrive together. Fees ride with their payment; payments a read backfills from earlier aren't news; each payment is said once.
- Cause two (likely on OnePlus/ColorOS, to confirm on the phone): swiping the app away force-stops it, and a stopped app receives no texts until it's opened again. 19a Settings › Payment texts gains "WHEN THE APP IS CLOSED · Background activity → Phone settings" with one line on why. **Pencil 19a frame owed** (the canvas had the portfolio open; not touched).
- **Found on the phone (the real cause):** READ_SMS was granted but RECEIVE_SMS never was (`RECEIVE_SMS: ignore`); onboarding only asked to read the inbox, so Android never woke the app for an incoming text and no closed-app notification could fire. 07 now asks for both with one Allow; installs that already read texts get RECEIVE_SMS on the next start, granted without a prompt because the SMS group is already allowed.

## Beyond Ghana, phase 1: home currency and the country step (2 Nov 2026)
- Plan in `design/GLOBAL-PLAN.md`. Phase 1 lands: every user has a **country** and a **home currency**; every stored amount is in the home currency, and every figure is written the way people there write it ("GH₵ 140", "£12.99", "12,99 €", "₦4,500", "KSh 1,200"). One formatter still does it all (`domain/money.ts` on `domain/currency.ts`); Ghana's output is unchanged, byte for byte (tests).
- **02b Where do you pay from?** (Step 1 after Welcome; `lJORW` Ghana, `kZwWf` UK, `sbApl` dark): the country picked from the phone's region, its currency, **Change** (opens **02c Country**, `Wrk1q`), and "What works here", which is honest about each country: Ghana reads texts, app alerts and Gmail; elsewhere Gmail and manual today, with the missing ones marked "aren't read here yet". Where texts aren't read, the texts step is skipped. Running setup again with amounts already kept doesn't change their currency; the new one is shown, converted.
- **19d Currency** reworked: HOME (Country, Show in) and OTHER CURRENCIES (today's rate, e.g. "$1 = ₦1,348", and your own). The old "show dollar charges in cedis" switch did nothing and is gone.
- Rates: one table against the home currency, fetched daily (open.er-api), with your own rate per currency on top. Any foreign charge (dollars, pounds, euros…) is converted at capture and keeps its original ("≈ GH₵ 186 · £11.99").
- Readers: amounts in any listed currency and in either number style ("1,234.56" / "1.234,56"); Gmail receipts in French ("reçu", "paiement", "facture"…) are read too.
- Home's cedi notes only show for Ghana; elsewhere the hero card is plain.
- Next: phase 2 detection packs (NG/KE texts; UK/US and FR app alerts), each from real message samples; then French copy and the site.

## Empty states and Rescan, de-cluttered (4 Nov 2026)
- **Empty-state standard** (Pencil "20 Empty Home · v2"): the coin at **xl 220** with a 26pt title, centred in the space the screen leaves; the main button **pinned at the bottom**, like every screen's primary action; a second option is a **quiet text link** under it, not a second big button. No body line. No ₵/✱ doodles.
- Built once in `EmptyState` (fills the page: scroll content `flexGrow: 1`). Used by Home, Calendar, Insights, Spending, Export, Notifications and "This subscription is gone"; To sort's "Nothing to sort" uses the same size.
- **Rescan has no mascot** (Pencil "25b … · v2", "25c … · v2"). The yellow result card carries every outcome: "N new found", "Nothing new", or "No repeats yet" (last 12 months). Nothing found: "Add a subscription" plus the "Senders we read" link at the bottom. The "Reading your texts…" card has no coin either.
- **Mascot rule:** only full-screen empty states, celebrations and onboarding. Never inside a card, a loading state or a list.
- **Cut:** "We'll flag it if it ever charges again." (cancelled), the currency conversion note, the background-activity note on Payment texts, "Reads MoMo and bank app alerts…" on Payment notifications, the "No subscriptions in your texts yet." line under the onboarding title, "New payments land here." on To sort; the AI consent dialog is one line ("Place names and your notes go to TypeSafe. Never your texts or balances.").

## Where money goes: four ideas from "Where Money Go?" (10 Nov 2026)
Taken from a concept post (Mayorkun Ayanshina, "Naija Wahala" ep. 7). Designs only; nothing built yet. New section "§ Where money goes" at x 0, y 23000; light row y 23140, dark row y 24200.
- **Safe to spend today.** Home's spending card becomes the safe card (`12e`, `DsP4z` / dark `HcM69`): "Safe to spend today · GH₵ 54 of GH₵ 96", "18 days to payday", a thin bar of today's spend. The monthly hero stays the loud thing.
  - **34 Safe to Spend** (`G7i1C` / `RxuU3`): mint hero "GH₵ 54", chip "of GH₵ 96 · GH₵ 42 spent". The workings: IN YOUR ACCOUNTS (latest balance read from each account's texts, with when), DUE BEFORE PAYDAY (tracked plans that renew before payday), then "GH₵ 1,728 ÷ 18 days = GH₵ 96 a day". Rows: Payday (opens 34b) and Today's payments (opens 33c).
  - **34b Payday** (`g2IQI` / `H3BuI`): sheet with Monthly / Weekly, a 1–31 day grid, "Last working day", **Save · the 28th**.
  - Needs: the SMS parser to keep the balance from each text ("Current Balance: GHS …"), and a payday setting. Money left unspent today rolls into the days after.
- **33c Day Slip** (`r3QII` / `THWu2`): today's payments as a till roll (R1 parts), split into MORNING / AFTERNOON / NIGHT, each with its subtotal, with times. TODAY total, and "SAFE TODAY GH₵ 96 · GH₵ 54 LEFT" under it. **Save image** at the bottom. Opened from 34 and from a day header on Spending.
- **Name a place once.** **32h** (`Xi7vM` / `HzvpK`): a To sort card for a gateway sender shows the raw name in mono ("HUBTEL*3341") with a quiet **Name it** pill. **32i** (`lbSNe` / `Nh6ql`): sheet "Name this place", the name field, "In texts HUBTEL*3341" under it, **Save name**. The name replaces the raw sender everywhere, now and for future payments.
- **Fee tally.** **30c** (`BFJoF` / `b6AFbY`): Spending hero gets an outlined "₵46.50 in fees ›" chip in place of the payment count. **35 Fees** (`VuoEp` / `XCnpG`): fee-grey hero "GH₵ 46.50", chip "GH₵ 412 this year", "on 31 payments"; BY KIND (E-levy, Transfer fees, Bank charges such as SMS alerts and card upkeep), BY ACCOUNT, LAST 6 MONTHS bars (this month in ink).
- **Built (10 Nov 2026):** all four, checked in the web preview.
  - **Safe to spend:** `domain/safe.ts` (payday, plans due, the daily share, day parts, fee kinds; tested). The parser keeps each text's balance (`parseBalance`). The spending store keeps the newest balance per account, and the payday lives in settings.
  - **Screens:** Home's `SafeCard` (falls back to the spending card until a text with a balance has been read; shows "Set your payday" until one is picked), `/safe` (34), `/safe/payday` sheet (34b), `/spend/day` (33c, opened from Safe to spend and from each day header on Spending), `/spend/fees` (35, opened from the hero's fees chip and the day fees row), and Name it on To sort (32h/32i).
  - **Differences from the frames:**
    - Name it shows on any one-shop place, not on gateways, because one gateway name covers many shops.
    - Untimed payments go under "NO TIME" on the slip.
    - The Fees chip says "GH₵ N in 2026", not "this year".
  - **Backfill:** entries read before payments kept their time or before the E-levy was kept apart now get both from the same text on the next read.

## R4 Spending receipt, itemised (10 Nov 2026)
- **What changed:** Export › Spending now saves a till roll instead of the yellow category sticker. The receipt lists every payment, not only the category totals. Pencil frame `R4 Receipt · Spending, itemised` (`yjrQX`).
- **Top to bottom:**
  - Mark, then "NOVEMBER 2026 · N PAYMENTS" and the printed time.
  - ITEM / GH₵ columns.
  - Each day, newest first, with its total. Under each day, every payment, with a small line under it: time · category · account. The day's MoMo fees and E-levy show as one "Fees & E-levy" line.
  - BY CATEGORY with colour dots.
  - TOTAL SPENT, then "N PAYMENTS · the accounts it came from".
  - Barcode.
- **Look:** printed paper, the same in both modes. It saves with the page colour around it, like R1.
- **Code:** `components/items-receipt.tsx`. `SpendSticker` is no longer used by Export. The CSV is unchanged.

## 12f Home · Flat (2026-11-19)

From a critique against generic AI layouts: every surface had the same ink outline and hard shadow, so Home had about six loud blocks and the tile row read as a template.

- Outline and hard shadow now belong to the month hero and the + button only.
- Coming up: the first charge keeps its brand fill (no outline, no shadow); the rest sit flat on paper, split by hairlines. `SubRow` is flat everywhere it's used.
- Safe to spend and the two round header buttons are flat `paper2` fills.
- The four quick-action tiles are gone. When something waits, one flat "N To review" strip sits under the hero. Scan lives on + ("Rescan my texts"), Receipts in Settings › Export, History is a link beside "Coming up" (replaces "By date").
- Pencil frame: `TMkDB` "12f Home · Flat" (copy of 12e `DsP4z`).
- Not yet done: the same flattening on Calendar, Insights, Spending, the subscription page and Settings groups.

## 12g Flat · the rest (2026-11-21)

The outline rule from 12f now holds on every main screen: one hero per screen keeps the 2px outline and hard shadow; everything else is flat `paper2` on paper, divided by hairlines.

- **Heroes kept:** Calendar month grid, Insights grape card, Spending mint card, Detail brand header and its sheet edge, tab bar.
- **Flattened:** Segmented (container and pill), IconButton, settings `Group`, Calendar chips / view toggle / Today / day rows / Next up, Insights donut card and legend list, the price-rise card (keeps its tomato-soft fill and burst), Spending month and category chips and day groups, Detail stat tiles / charges / reminder / "I've cancelled this".
- **Pressed state:** flat surfaces go `paper2` to `tint1`.
- **Not changed:** `Button` (primary action stays loud), `StatusCard` (the one coloured card on a settings sub-screen), status pills inside heroes.
- **Pencil frames** (row beside 12f `TMkDB`): 14f Calendar `nuei0`, 18c Insights `X7vmSp`, 30d Spending `R3j28`, 13d Detail `CGdud`, 19h Settings `wVo69`. Light only; dark variants not drawn.

## K · Ink card redesign, first batch (2026-11-21)

Replaces Mood A with the "Ink card" system. Rules live in `app/DESIGN.md`.

- **Tokens:** new `k-*` variables in subtrack.pen (light and dark on the `mode` axis), font `Geist`. Mood A variables untouched.
- **Rule:** one dark ink card per screen holds the figure; grouped white lists on a light grey canvas; yellow only for the +, the one attention chip, progress and today.
- **Frames** (new row below the old board): K01 Home `Y9SlMK`, K01 Home dark `GqNhX`, K02 Calendar `kL8jp`, K03 Insights `V2A0Er`, K04 Subscription `WrF4y`, K05 Spending `X2lXGj`, K06 Settings `OOQ5J`.
- **PNGs:** `design/ink-preview/`.
- **Not yet drawn:** onboarding, add flow, review, notifications, safe-to-spend, the settings and spend sub-screens, sheets and dialogs; dark variants beyond Home.

## K · Ink card, every screen (2026-11-21)

All routes are now drawn in the Ink system, light and dark (89 frames). Dark copies sit 6600 px below their light frame, named "… · Ink · dark".

- **Onboarding (row 2):** K10 Welcome `tcS44`, K11 Country `X773Ok`, K12 SMS permission `lpFoN`, K13 SMS denied `J88IRp`, K14 Gmail `V8k0b`, K15 Gmail failed `u0hqx`, K16 AI sort `z5eYz`, K17 Scanning `e20MPW`, K18 Results `m0fiFf`.
- **Add and review (row 3):** K20 Add sheet `hi6RU`, K21 Pick service `A1n1q`, K22 Details `bDt4P`, K23 Receipt check `S1zVMY`, K24 Scan receipt `zvvGe` (dark only, camera), K25 Rescan `vLIYc`, K26 Review `aIqGR`, K27 Notifications `LDuT8`, K28 Reminder `Kdc9t`, K29 Cancelled `NSNof`, K30 Safe to spend `v657A`, K31 Payday `D593a`.
- **Settings (row 4):** K40 Payment texts `a6dYT`, K41 Gmail `C0Um1`, K42 Payment alerts `myYGK`, K43 Default reminder `e4BVUT`, K44 Country `xGyn6`, K45 Currency `G5y8jn`, K46 Export `wGb22`, K47 Wipe `r1Luv2`.
- **Spending (row 5):** K50 Payment `rSWXV`, K51 Category `W1MwR`, K52 Categories `jPvNF`, K53 Fees `VJkns`, K54 Log payment `R1vkZg`, K55 Day slip `MsKfB`, K56 Sort `CrJ1H`, K07 Home empty `IhxcV`, K60 Dialog `xENO0`, K61 Toast `Cm5NL`.
- **Decisions:** the mascot is gone from empty states (glyph-free empty Home uses the ink card plus an accent "Scan my texts"). Modals close with x only, no back arrow. Wipe keeps hold-to-confirm. Dark segmented thumb is `k-hero-fill`.
- **PNGs:** `design/ink-preview/` (file name = frame id).

## K · Fixes from the second session's handoff (2026-11-21)

Applied section 1 and 2 of `design/ink-handoff.md`.

- **Tokens:** light `k-danger` #C3373B, `k-success` #1C7C4C, `k-ink-soft` #68686D (all pass 4.5:1). New `k-hero-danger` #FF7A7E for price rises on the ink card. DESIGN.md updated: inkFaint is placeholders and disabled only; touch target 48.
- **K01 Home:** hero is the app's "This month" subscription total; Safe to spend is its own card again (opens /safe), states drawn in K08 `z4UEQI` (over share, set payday, no balance yet). Due labels turn red at two days or fewer.
- **K02 Calendar:** Subscriptions mode with the paid / to-come line, toolbar with month/list toggle, category filter and a ‹ Today › pill. Charge days still show brand dots (open question: dots or logos).
- **K03 Insights:** Year shows 2024 / 2025 / 2026 so far, like the app; price-rise text wraps under the chip.
- **K04 Subscription:** reminder is a row that opens the Reminder sheet; "Up 17% since Aug" on the ink card.
- **K05 Spending:** month chips, subscriptions and fees links on the card, category chips with amounts (they open category pages), "7 payments to sort" row.
- **K06 Settings:** no ink card; the app's rows and names are back, including Theme (Auto / Light / Dark inline), Use AI and Categories.
- Dark copies of K01-K06 and K08 rebuilt: K01 `a5IZ1`, K02 `t4UJ3`, K03 `y6F3W`, K04 `Q3Uml`, K05 `aUDuy`, K06 `j3ea7`, K08 `JzHFO`.

## K · Fable design pass (2026-11-21)

One pass over every K frame: cut the words that explain, fix what drifted. Rules it follows are now in `app/DESIGN.md` under "Words", plus the status-card, row-subtitle, toggle and calendar-day notes.

- **Everywhere:** no greetings, eyebrows, captions under titles or helper sentences. A figure shows once per screen. One sun chip per ink card. Inactive tab labels are `ink-soft` (they were `ink-faint`). Short frames are 844 tall. Buttons say "Save" and "Next".
- **Calendar charge days (Bernard's call):** small brand logos, not coloured dots. Up to two overlapping 16 px logos (radius 5, 1.5 px hero ring), a "+N" bubble for more. A day with only payments shows a short amount ("₵186") in hero-soft. K02 stays in Subscriptions mode, so the amounts are drawn in a new All-mode frame, K02b.
- **K01 Home** `Y9SlMK`: greeting cut. Rows read name, source, amount, due (no "Monthly").
- **K02 Calendar** `kL8jp`: caption under the title cut. Paid line matches Home (GH₵ 1,379 paid, 340 to come). "A free day" cut. Next-up row matches Home rows. Logos on charge days.
- **K02b Calendar all** `a6v18` (new): All mode, payment amounts on days, the day panel lists that day's payments.
- **K03 Insights** `V2A0Er`: "/ mo" off every row, "a month" once on the heading. Price-rise row loses the duplicate +17% chip, gains a chevron.
- **K04 Subscription** `WrF4y`: three stat tiles gone; "GH₵ 840 since Dec 2025" sits on the Charges heading. Charge rows are one line. Reminder is one row, no label. Chip reads "Next: Fri · in 6 days".
- **K05 Spending** `X2lXGj`: stray filter button removed. "Spent so far". To-sort badge is ink. Row subtitle is the category.
- **K06 Settings** `OOQ5J`: group labels cut.
- **K07 Home empty** `IhxcV`: greeting and helper sentence cut; "This month".
- **K08 Safe card states** `z4UEQI`: "over" and "in all" cut; "7 to sort" chip is ink.
- **K10 Welcome** `tcS44`: paragraph cut. Card sits mid-screen, the title sits on the button.
- **K11 Country** `X773Ok`: "What works here" list cut (the row subtitles say it).
- **K12 SMS permission** `lpFoN`, **K14 Gmail** `V8k0b`: helper and caption cut; only the amount chip is sun.
- **K13 SMS denied** `J88IRp`: helper and subtitles cut. "Back" (the nav already has it) became "Allow in Settings".
- **K15 Gmail failed** `u0hqx`: helper cut.
- **K16 AI sort** `z5eYz`: helper and the "Never sent" list cut.
- **K17 Scanning** `e20MPW`: "Found so far" and the "Monthly" subtitles cut.
- **K18 Results** `m0fiFf`: yearly projection cut.
- **K20 Add sheet** `hi6RU`: title and subtitles cut, neutral tiles, sheet fits its rows.
- **K21 Pick service** `A1n1q`: one grid of twelve, no section labels, "Next".
- **K22 Details** `bDt4P`: "Amount" and "Repeats" labels cut.
- **K23 Receipt check** `S1zVMY`: the ink card now holds the amount found (logo, name, GH₵ 85) in place of a grey thumbnail and three chips; Service and Amount rows cut.
- **K25 Rescan** `vLIYc`: "New" label and the "No repeats yet" list cut.
- **K26 Review** `aIqGR`: question label cut; buttons read "Not a subscription" and "Keep"; the two detail rows cut (Edit details covers them).
- **K27 Notifications** `LDuT8`: one list, no Today / Earlier labels; unread dot is danger like the bell; glyph tiles are 36 so titles line up.
- **K28 Reminder** `Kdc9t`: card is the name and the time; labels cut; agrees with K04 (2 days before).
- **K29 Cancelled** `NSNof`: detail rows and caption cut; "Saved every year"; "Undo".
- **K30 Safe to spend** `v657A`: nav title cut; numbers agree with Home (GH₵ 85 of 140, 12 days); the due list adds up to its header; "Today's payments" row added (the app has it).
- **K31 Payday** `D593a`: helper cut; "Last working day" row added (the app has it).
- **K40 Payment texts** `a6dYT`, **K41 Gmail** `C0Um1`, **K42 Payment alerts** `myYGK`: status card is a heading and one line, no label, no On/Off chip. Sender and app subtitles cut. K40 gains "Scan now"; K41's "Check now" is the primary; K42's accent button moved inside the card.
- **K43 Default reminder** `e4BVUT`: two labels and a subtitle cut.
- **K44 Country** `xGyn6`: one-line rows with the currency mark; the "Show amounts in" list cut (K45 owns it).
- **K45 Currency** `G5y8jn`: "$1 today"; Country row added; one-line rate rows.
- **K46 Export** `wGb22`: caption and label cut; three plain checkboxes.
- **K47 Wipe** `r1Luv2`: big title and helper cut.
- **K50 Payment** `rSWXV`: duplicate bin button cut. **K51 Category** `W1MwR`: duplicate total cut, dates only. **K52 Categories** `jPvNF`: helper cut. **K53 Fees** `VJkns`: nav title cut. **K56 Sort** `CrJ1H`: label, "File it under" and the AI sentence cut.
- **K60 Dialog** `xENO0`, **K61 Toast** `Cm5NL`: backdrops redrawn from the current Payment texts and Home; dialog body is one line.
- **Untouched:** K24 `zvvGe`, K54 `R1vkZg` / `CTxIF`, K55 `MsKfB` / `ooUj0`.
- **Dark copies rebuilt** (old ids are gone). On toggles are sun with a dark thumb; dialogs and sheets get a hairline edge. K01 `i3gVvk`, K02 `TUw8g`, K02b `e1ulIO`, K03 `VWcKO`, K04 `b69tq`, K05 `s7tWlS`, K06 `D7238h`, K07 `o0Bxo8`, K08 `BWe4p`, K10 `DaB2f`, K11 `fVXrx`, K12 `j6g2pg`, K13 `J7wPE`, K14 `wx4FZ`, K15 `zMM7v`, K16 `OiJsF`, K17 `ogDte`, K18 `iJd7b`, K20 `hRxOT`, K21 `RaoRF`, K22 `Q6dms`, K23 `wOJQL`, K25 `v4vPoF`, K26 `IBYQ5`, K27 `g3OL66`, K28 `FzZ81`, K29 `K4XB9H`, K30 `mFEFR`, K31 `KLSuD`, K40 `SHGLZ`, K41 `i7jQv`, K42 `d2i6t`, K43 `u0NlA6`, K44 `UDfFA`, K45 `SBGPO`, K46 `v4mxz`, K47 `Y4N4Bv`, K50 `aLmRC`, K51 `TMBhY`, K52 `soFgq`, K53 `Dk0VH`, K56 `m3JAg`, K60 `g9oNh`, K61 `iDac5`.
- **Open:** row glyphs are 32 px tiles in the drawings but a bare 20 px glyph in DESIGN.md; dark brand squares (Bodyworx, Apple One, Starlink) vanish on dark surfaces and may want a 1 px outline; "Today" totals differ between K05 (GH₵ 186) and the safe-to-spend card (GH₵ 55 spent).

## K · App icon: light Stack (2026-11-21)

Bernard picked the light Stack. It's an off-white #F2F2F0 squircle with an ink front card and a yellow progress bar, and two grey cards peek behind it. Canvas: https://claude.ai/artifact/RjaCo1ZbezS1Ng6b153pBM (artboards Stack, StackFinal). The SVGs for the build are in `design/icon/`: icon, adaptive foreground and background, monochrome, splash and splash-dark. At build time `app.json` needs the adaptive and splash backgrounds changed from #FFD23F to #F2F2F0, and #0E0E10 for dark splash.

## K · Safety copy back, logo outline (2026-11-21)

- Bernard asked to restore what the screen pass cut as "explanation" but is needed: K16 AI sort has the "Never sent" list again (texts or emails, balances and account numbers, name or phone number). K47 Wipe has "It can’t be undone." in danger under the list. Both are in light and dark (`z5eYz`/`OiJsF`, `r1Luv2`/`Y4N4Bv`).
- Every brand logo square has a 1 px inner `k-logo-line` outline (198 logos). Calendar logos on the ink card use a 1.5 px light outer ring instead, so black logos like Bodyworx stay visible. Token added to DESIGN.md.

## Slips and receipts: Statement (2026-11-21)

- Canvas: https://claude.ai/artifact/HLuwWXb6EWL5NrdhwEaw5U (Main, Day, Month, Subscription, Summary, Share). Build spec: `design/receipts/SPEC.md`.
- Statement direction: white paper with the quiet list, one ink stub with the total, and a data-drawn bar strip with one yellow bar. No barcode, scallop, colour dots or row logos; 24-hour times.
- The light Stack icon is the brand mark, splash-dark on ink.
- Export screen has a Paper / Ink switch, Paper by default; it never follows the app theme (Bernard, 21 Nov).
- Not done: Geist and Geist Mono aren't installed in the app yet. The light icon's squircle is faint on white paper.

## K · Stack mascot in the empty states (2026-11-21)

Bernard approved the Stack mascot (canvas https://claude.ai/artifact/SM9k2nRboKGAYp1frs8bpd). Price rises stay a red chip; the seal is not used.

- PNG renders of the SVGs, made for Pencil, are in `design/mascot/png/` (660 px, transparent, `-dark` for the dark canvas). They're image fills in the frames.
- K07 Home empty (`IhxcV`, dark `o0Bxo8`): no ink card. Wave at 220, "Nothing on repeat yet", "Scan texts" (primary), "Add manually" (ghost).
- New K26b Review done (`J2PEw`, dark `abnAs`): celebrate, "All caught up", Done.
- New K27b Notifications empty (`dLNUa`, dark `kv7kT`): sleepy, "All quiet".
- Motion board for the mascot is being drawn on the mascot canvas.

## K · Share out of Settings (2026-11-21)

Bernard: sharing shouldn't be buried in Settings. Receipts are shared from where the numbers live:
- K01 Home: "Share" pill on the ink card's label row. It shares the month (subscriptions).
- K04 Subscription: a share icon beside the ⋯ menu. It shares that subscription's receipt.
- K05 Spending: a share icon in the nav. It shares the month's spending receipt. The day slip stays on day headers.
- New K62 Share sheet (`lFDEM`, dark `PBBJ5`): Subscriptions / Spending switch, a live receipt preview, Paper / Ink (Paper default), and "Save image" plus "Share".
- Settings › Export my data stays for the CSV and bulk export.
- Dark ids now: K01 `cSXEp`, K04 `ILGgK`, K05 `oTgYb`.

## K · Receipt style setting (2026-11-21)

Bernard wants both receipt styles, chosen in Settings. Till roll is the default; Statement is the alternative.
- K06 Settings has a new row in the App group, "Receipt style · Till roll", above Export my data (light `OOQ5J`, dark `CeVgZ`).
- K63 Receipt style (`erdsP`, dark `cQGsR`) is now a pushed page, redrawn after Bernard called the first selector bad (see below). The first version was a sheet with two small preview cards; its dark frame `PP4fc` is gone.
- The receipts canvas keeps both sets. Components take `style: 'tillroll' | 'statement'` alongside `paper`. The share sheet preview follows the chosen style.

### K63 selector redesign (2026-11-21)

Bernard: "the selector ui is bad". The previews were 132 px wide in mostly empty cards, so neither receipt could be read. Three patterns were drawn, each with the receipts redrawn from the canvas boards (TillSummary and Summary):
- **K63-A Sheet, swipe and switch** (`r05XB`): a tall sheet over Settings. One receipt at 0.8 in a canvas panel, the other peeking at the right edge, a Till roll / Statement switch under it.
- **K63-B Page, receipt at full size** (`X3hkdr`, dark `uyMVE`): a pushed page. The receipt sits on the canvas at its export size and the switch is pinned at the bottom. These two frames show the Statement state.
- **K63-C Sheet, stacked rows** (`oFPS3`): both styles at once, each a cropped tail of the receipt at 0.75 in its own tile, with a radio label under it.
- **Why B:** it is the only one where the receipt is shown at the size it is saved, with nothing around it. The light canvas is the export's page colour, so the page is the image. One object is loud and the control is the standard Segmented, so the selected state needs no border. A needs a sheet 691 high to reach 0.8, which is a page pretending to be a sheet. C shows two loud objects, cuts both receipts, and marks the choice with a 22 px radio.

**Build notes for K63**
- Settings › App › Receipt style pushes the page. The row keeps its chevron and shows the chosen name as its value ("Till roll" or "Statement"). It reads the new value as soon as the choice is made; no toast on the way back.
- Layout: nav (back, "Receipt style"), the receipt centred between the nav and the switch, Segmented "Till roll / Statement" 28 above the bottom inset. 40 high with a 48 hit area.
- The preview is the real receipt component, Paper always (Paper / Ink stays on the share sheet). It draws the subscriptions summary from the user's five biggest plans, with the subtotals and total worked from those rows so the sums hold. With no subscriptions it uses the sample in the frame.
- Size: full size when it fits (Till roll 300 wide, Statement 320). Otherwise both scale by `min(1, (stage height - 48) / Statement height)`, so 24 stays clear above and below.
- Select: tap a segment. The style applies and saves at once. No Done button and no toast: the preview changing is the confirmation, the same as Theme and "Show in".
- Motion: the thumb slides 200 ms on `ease.out` (the existing Segmented). Both receipts stay mounted and centred. The old one fades out in 150 ms; the new one fades in and scales 0.96 to 1 in 200 ms on `ease.out`. Opacity and transform only, driven by one shared value so a second tap part-way retargets and never restarts. This is a rarely changed setting, so it animates; under reduced motion it is the 150 ms fade alone.
- Dark: the receipt stays Paper on the `#0E0E10` canvas. The Statement stub takes the 1 px `heroLine` edge on screen so it holds (not in the saved image). The selected thumb is `heroFill`.
- PNGs: `design/ink-preview/erdsP.png`, `cQGsR.png`, `r05XB.png`, `X3hkdr.png`, `uyMVE.png`, `oFPS3.png`.

## O · Splash and onboarding: Stack (2026-11-21)

Bernard: "onboarding and splash screens need redesign", then "add some mesh or grain gradients for background. design it first". Drawn in subtrack.pen as the O set, in three rows below the board. Nothing is built, and K10 to K18 are untouched.

**Two directions for Splash and Welcome**
- **O-A Stack** (`IVuVa`, `t3gW1d`): the light canvas and the app icon's stack. On Welcome the stack opens: four texts sit behind the ink card, and the ink card holds the subscription found in them. Chosen.
- **O-B Ink room** (`Ln3iE`, `jEW9Z`): full-bleed ink in both themes, the waving mascot, a yellow button.
- **Why A:** the native splash already is this picture, so the handoff needs no fade. The hero shows what the app does where B only greets. It follows the theme, so a light-theme user does not leave a dark onboarding for a light Home. The mascot keeps its rule (no ink card on its screen), which B would break on every step.

**The idea.** One stack runs from the launcher icon to Results. Behind it are the cards we read (grey, the raw text or email). In front is the ink card with what we keep. The icon's yellow bar is the step progress in the nav and the scan progress on Scanning.

**Frames** (light, dark). PNGs are in `design/ink-preview/`, named by frame id.
- O00 Native splash `RwaBR`, `C4R0vh`
- O01 Splash `Q1zc9`, `J0X4N`
- O02 Welcome `S3HrMw`, `T62guH`
- O03 Country `b9Cnte`, `r2rqk`
- O04 SMS permission `a5hd73`, `MBxhR`
- O04b SMS denied `E61Kl`, `HC7m2`
- O05 Gmail `XZZU5`, `KJPop`
- O05b Gmail failed `VIjuy`, `atPNT`
- O06 AI sort `o0veRa`, `Fz4yx`
- O07 Scanning `sIQ8N`, `mbwEL`
- O08 Results `WueG4`, `dfJbo`
- O-T Splash to Welcome, the transition note `Cw84w`
- O-BG Backgrounds `jBMkh`

**What each screen does**
- **Welcome:** GCB, Telecel Cash, MTN MoMo and Ecobank texts behind; Netflix, GH₵ 140 and the cycle bar in front. "Get started".
- **Country:** the card shows the currency and what works there (MoMo, Banks, Gmail). Rows lead with the currency mark, not a flag. "Next".
- **SMS permission, Gmail:** the raw message behind, "All we keep" in front (amount, shop, date). A strip of the senders or receipts we read. The lists under the card are gone.
- **AI sort:** "Never sent" is the card behind, "We send" is the ink card.
- **SMS denied, Gmail failed:** the sad mascot stands where the stack was, so no ink card. Denied keeps its two ways on and "Allow in Settings". Failed keeps "Payment texts are still on".
- **Scanning:** the message being read behind; "6 found", the bar and the count in front; finds join the list from the top.
- **Results:** the total and "3 to check" on the card, four category rows that name what was found, the five still confetti pieces. "See my subscriptions", "Review the 3 now".

**Pushed past DESIGN.md, onboarding only**
- Title is 32 / 36 at -0.9 (the system title is 28). Scanning and Results figures are 48 (display is 40).
- The title sits above the buttons, under the hero, on every step.
- Cards behind the ink card: `k-stack-1` to `k-stack-4` (light #8F8F8E, #B5B5B3, #CFCFCD, #E0E0DD; dark #B0B0AE, #8A8A88, #4F4F4F, #2C2C30). 1 and 3 are the icon's two greys.
- Step dots became one bar: a 64 x 16 ink pill with the yellow fill.
- A 12 px progress bar on the hero card (the system bar is 6).
- Welcome's ink card is 350 x 219, the icon's 1.6 to 1.
- Real brand logos from `design/assets/brands/`. Bodyworx and Starlink have no art, so they show the initial tile.
- Mesh and grain behind the screen (below).

**Native splash.** `app.json` already matches and needs no change: `backgroundColor` #F2F2F0, `image` ./assets/images/splash-icon.png, `imageWidth` 200, `dark.backgroundColor` #0E0E10, `dark.image` ./assets/images/splash-icon-dark.png. That puts the mark's front card at 128 x 80 dp, its centre 14 dp below the centre of the window. What changes is the in-app splash: it must draw the same picture on its first frame, flat canvas with no mesh. Call `SplashScreen.setOptions({ duration: 0 })` so nothing fades (the default is 400 ms); check that on a phone.

**Splash to Welcome** (full note on the canvas, O-T). One layer: the mark is Welcome's stack in its first pose, so nothing crossfades. Times are ms from the first frame after `SplashScreen.hide()`.

| Part | Move | ms @ start | Curve |
| --- | --- | --- | --- |
| Mesh and grain | opacity 0 to 1 | 400 @ 80 | `out` |
| Front card | 128 x 80 to 350 x 219, down 44, radius 18 to 24 | 480 @ 80 | `inOut` |
| Ecobank card | 104 to 310 wide, up 100, radius 15 to 20 | 480 @ 120 | `inOut` |
| Telecel Cash card | 84 to 230 wide, up 151, radius 12 to 16 | 480 @ 160 | `inOut` |
| The mark's bar | opacity 1 to 0 | 120 @ 80 | `out` |
| MTN MoMo tab, GCB tab | up 24, opacity 0 to 1 | 240 @ 400, 240 @ 460 | `out` |
| Card content and message text | up 8, opacity 0 to 1 | 200 @ 420 | `out` |
| Bar fill | scaleX 0.25 to 1 from the left | 360 @ 460 | `out` |
| Wordmark and title | up 12, opacity 0 to 1 | 240 @ 520 | `out` |
| Get started | up 12, opacity 0 to 1 | 240 @ 580 | `out` |

- 820 ms, once, on first run. Only the three card moves pass 300 ms.
- Nothing covers the screen. A tap anywhere jumps to the end pose. The button takes presses from 580 ms.
- Transform and opacity, plus `borderRadius` on the three cards. Each card scales evenly, so the radius is the only other thing that changes. Target rects come from `onLayout`.
- Reduced motion: no moves. The mark fades out in 150 ms and Welcome fades in over 200 ms.
- Later launches: native splash, then Home. No unfold.
- Between steps: the stack holds its place, card contents crossfade in 150 ms, the nav bar grows in 200 ms.

**Mesh and grain**
- Tokens: `k-mesh-hi`, `k-mesh-lo`, `k-mesh-sun` over `k-canvas`. Light #FCFCFB, #ECECE9, #F6EBC2 on #F2F2F0. Dark #1D1D22, #08080A, #2E2816 on #0E0E10. A 3 x 4 mesh: lift top left and centre, sun tint top right, the bottom third flat canvas so the title and buttons sit on a plain ground.
- Grain: black and white specks at about 1.5% alpha, so one file works in both themes. Tiles are in `design/assets/bg/` (`grain-tile.png`, `@2x`, `@3x`, 256 dp).
- Contrast with mesh and grain on: `inkSoft` 4.56 at its worst (on `k-mesh-lo`), ink 15.8, dark `inkSoft` 5.7. Text on the cards behind: 5.45 at its worst.
- Where else (O-BG): mascot screens (Home empty, All caught up, All quiet, Cancelled), and grain with one soft lift on the ink card (`k-hero-hi`, `k-hero-sun`). Never behind a list, a tab screen that scrolls, a sheet or Settings.

**How to build it in React Native**
- `expo-linear-gradient` is not installed. `react-native-svg` 15.16 is, but its `FeTurbulence` is a stub that warns and draws nothing, so grain cannot come from a filter.
- Mesh: one `Svg` behind the screen, absolutely filled, `pointerEvents="none"`: a canvas `Rect` and three `RadialGradient` ellipses (lift at 15%, 10%; lift at 50%, 35%; sun tint at 100%, 20%), each fading to transparent. Or bake one PNG per theme; the mesh has no detail, so a 195 x 422 file is enough.
- Grain: an `Image` with `resizeMode="repeat"` over the mesh, the 256 dp tile, no tint, `pointerEvents="none"`.
- Ink card: one baked PNG per theme (lift, tint and grain), clipped by the card's radius.
- Performance: mesh and grain are one fixed layer behind the screen, a sibling of the content. Never put them inside a `ScrollView` or a list row, and never animate them beyond the one opacity fade.

**For Bernard to decide**
- A or B.
- Grain on every ink card, or none. Mixing would look like a bug.
- Mesh on the mascot screens: yes or no.
- The title under the hero (as drawn) or back on top.
- Country rows show the currency mark; flags are in `design/assets/flags/` if he wants them back.
- "All we keep" on the SMS and Gmail cards is new copy.

### O build notes (2026-11-21)

Built into the app as drawn (Direction A, Stack). `tsc` and `expo lint` clean. Checked on web against the frames at 390 x 844, light and dark, from a static export (no dev server was running).

- **New:** `components/mesh.tsx` (`MeshBackground`: one SVG with the canvas, two lifts and the sun tint, plus the 256 dp grain tile on `resizeMode="repeat"`; the first-run unfold flag and the onboarding mesh's one shared opacity), `components/onboarding.tsx` (`OnboardingStep`, `StepPill`, `CardStack`, `Message`, `KeepCard`, `HeroChip`, `LogoStrip`, `QuietLink`, the 32 / 36 title and 48 figure). Grain tiles copied to `app/assets/images/grain-tile.png`, `@2x`, `@3x`. Tokens `stack1` to `stack4`, `onStackNear`, `onStackFar`, `meshHi`, `meshLo`, `meshSun` in `tokens.ts`, light and dark.
- **Onboarding layout** draws the mesh once behind every step; the steps are transparent and change with a 150 ms fade, so the stack holds still while contents crossfade. The step pill's fill grows from the last step's share in 200 ms.
- **Splash:** `SplashScreen.setOptions({ duration: 0 })`, and `SplashScreen.hide()` now runs on the root view's first layout, so the native splash hands to a frame that already shows the mark. On first run Welcome draws the mark (200 dp box centred in the window, front card 128 x 80, centre 14 dp below), measures its three cards with `measureInWindow`, then runs the timing table on one 820 ms clock: transform, opacity and the cards' radius (radius divided by the live scale, so the drawn radius goes 18 to 24, 15 to 20, 12 to 16). A touch anywhere jumps to the end; Get started is live from 580 ms. Reduced motion: the mark fades out in 150 ms, Welcome and the mesh fade in over 200 ms. Later launches go native splash to Home.
- **Mascot screens with mesh:** Home empty, Review's All caught up, Notifications' All quiet, Cancelled. The mesh is a sibling of the ScrollView, never inside it.
- Removed `components/setup-screen.tsx` and `components/step-badge.tsx` (nothing imports them now).

**Deviations**
- `k-mesh-lo` is a soft horizontal band (canvas to `meshLo` at 52% and back by 68%) under the three radial ellipses; the spec names the token but not where it sits.
- No baked ink-card PNG: per the decision, no grain or lift on ink cards.
- Scanning keeps the frame's "Keep going in the background" button. The scan has already run when the replay starts, so it skips the replay and opens Results. The message card shows the last text actually read (skipped messages never show), clipped to three lines so the stack keeps its height.
- Results: the last group is titled "Health and music" when that is all it holds, otherwise "Health and more".
- Gmail's main button lost its envelope icon and "Skip" became "Not now", as drawn.
- Exact radii and paddings were read off the PNGs; the Pencil file was not queried.

**Not verified:** the native-splash handoff and `duration: 0` (needs a phone, including whether the window coordinates match under edge-to-edge); the unfold's in-between frames (the preview pane ran with its animation frames throttled, so only the end pose and each step were checked by eye); Android back between steps with the fade.

## K64 · Long receipts split into pages (2026-11-21)

A saved receipt is one PNG at the phone's density (3.5x on the OnePlus). November's spending was 1260 x 6871 px: sharp as a file, but galleries downscale anything taller than about 4096 px and WhatsApp standard quality cuts the long side to about 1600 px, so it reads blurry once viewed or shared. Long receipts now save as several page images.

**Frames** (row to the right of K63, y 25360 to 27900)
- K64 Till roll · Paper, 3 pages (`yuHQp`; pages `f0WYuT`, `qFE43`, `UFlEj`)
- K64b Statement · Paper, 4 pages (`ZyzRc`; pages `O9BtN`, `Fv35x`, `Z23DZ`, `Yt14Z`)
- K64c Till roll · Ink, 3 pages (`S7D5kj`)
- K64d Short receipt, one image, unchanged (`KRJ4Y`)
- K65 Share sheet with a page pager (`gPEuZ`, dark `DUFdX`), built from K62
- PNGs: `design/ink-preview/yuHQp.png`, `ZyzRc.png`, `S7D5kj.png`, `KRJ4Y.png`, `gPEuZ.png`, `DUFdX.png`. The roll-only images used by the K65 preview are in `design/ink-preview/k64-parts/`.

**Page height budget**
- A page image is at most 800 dp tall, the whole captured view: the 24 dp margins, the edges and the page marker included. At 3.5x that is 2800 px, at 3x 2400 px. A 360 dp wide page then stays readable after WhatsApp's 1600 px cut and is never downscaled by a gallery.
- A receipt that fits in 800 dp stays one image, exactly as today: no tear, no marker, no change (K64d).
- Otherwise N = ceil(height / 800). Each break goes at the boundary nearest k x height / N that keeps every page within 800, so pages come out about even, not full, full, then a stub.

**Where pages break**
- Never inside a row. A row and its meta line stay together.
- Prefer a day boundary (a part in Till roll, a group in Statement). The Statement month breaks on days only: 692, 758, 628 and 718 dp.
- If no day boundary works, break between rows of a day and repeat the day head with its full subtotal at the top of the next page. The Till roll month does this: Mon 2 Nov has three rows on page 2 and three on page 3, giving pages of 764, 762 and 761 dp.
- Page 1 alone has the head (mark, wordmark, month, count). Each page that has rows repeats the column line ("Item", "GH₵").
- The last page has the closing block: By category, Paid from, the solid rule, the total, the barcode and the foot (Till roll), or the stub with total and strip (Statement). It is kept whole. If it doesn't fit after the last rows, the last rows move over to it.
- The same rules apply to every receipt kind (day slip, month, subscription, summary). Only the month spending receipt gets this long in practice.

**Continuation edge**
- Till roll: the real start and end of the roll keep the fine teeth (6 x 3). A page that continues ends, and the next page starts, with a torn edge: bigger teeth, 12 wide and 6 high, with the same 1 px edge colour. The marker "1 / 3" sits under the roll on the page colour, centred, Geist Mono 11/14, soft, tracking 1. Every page has the marker, the last page too.
- Statement: each page is its own rounded sheet (radius 20). The last page has the 20 20 14 14 sheet plus the stub. A page foot sits inside the paper, 14 above: the code on the left ("ST-SP-NOV-3945", so loose pages can be matched) and "1 of 4" on the right, both Mono 11 soft. On the last page the foot shows only "4 of 4", because the stub already carries the code.
- No other copy: no "continued", no labels, no eyebrows.
- Ink follows the same layout with the Ink colours (K64c).

**Share sheet (K65)**
- The K62 layout is unchanged. The preview panel becomes a horizontal pager: the current page fits the panel height, the next page peeks 16 dp to the right, and page dots sit under it (current is a 16 x 6 pill in `ink`, the rest 6 x 6 in `inkFaint`). Swipe to page through. One page means no dots, the same as today.
- In dark the preview shows the receipt without its page colour, as on K63 dark. The saved images keep the page colour.
- "Save image" becomes "Save 3 images" and saves every page in order. `saveReceipts` in `lib/share-receipt.ts` already takes several views, so it asks for access once. Files are named `subtrack-spending-nov-2026-1.png`, `-2`, `-3`, so galleries sort them in order.
- Capture: each page is its own off-screen view, 360 wide, captured on its own. Don't capture the tall view and crop it.

**Decisions for Bernard**
1. **Share with several pages.** `expo-sharing`'s `shareAsync` takes one file, and no multi-file share library is installed.
   - A. Share sends the page on screen. Nothing new to build, but sharing all three takes three trips.
   - B. Add a small native Android module that sends every page in one `ACTION_SEND_MULTIPLE` intent (WhatsApp, Telegram and Gmail accept it), behind the same "Share" button. Recommended: one tap sends the whole receipt. It needs a dev build and a new APK version.
   - C. Share one tall image, as today. This is the blur problem again.
   K65 is drawn with a plain "Share" label, which fits B. If A is picked, the label stays "Share" and it sends the page under the dots.
2. **Budget.** 800 dp (2800 px at 3.5x) keeps every page clear after WhatsApp's cut. A higher budget such as 1100 dp (under the 4096 px gallery limit) means fewer pages, but they are softer on WhatsApp.
3. **Marker wording.** Till roll reads "1 / 3" and Statement reads "1 of 4". Keep both, or use one form for both styles.

## W · Website redesign: Ink (2026-11-21)

The site at `subtrack.bernardyamoah.com` still shows Mood A (old icon, coin mascot, Mood A screens). This redraws the same one-page site in the Ink card system. Design only: nothing in `site/` or `app/` changed, nothing deployed or committed.

**Frames** (new row at y 43000 in subtrack.pen). PNGs in `design/ink-preview/`, named by frame id. The two full pages hit the 8192 px export cap, so they came out at about 1.4x, not 2x.
- W01 Website · Ink · Desktop `E1z2fN` (1440, full page)
- W02 Website · Ink · Phone `L0oYI` (390, full page)
- W03 Hero · Ink · Desktop · dark `YKVmU`
- W04 Hero · Ink · Phone · dark `TKLbX`
- The old W1 boards (`CFolF`, `c1ltb`, `TmWlC`, `Nb1wQ`) are still there for comparison.
- New assets: `design/assets/screens/w-home-netflix.png` and `-dark.png` are the hero's Home screen with the Netflix row, exported at 2x. The phone layouts use them.

**Skills applied**
- `factory/catalog/skills.md` › Existing project › Redesigning a page: `design-taste-frontend` ran the audit first. Design read: a redesign that overhauls the look, keeps the content, sections and anchors, for Android users in Ghana, in a quiet product-led style. Dials: variance 6, motion 4, density 4.
- `stageshow` for every product visual. Real phones with the island and bezel, not raw screenshots. The hero phone runs off the bottom of the hero, and one satellite card straddles its edge. The quick-look phones fade at their foot. Real words are used only where the story is: Netflix, the amounts, the text message. Filler sits under the satellites.
- `emil-design-eng`, `emilkowalski-motion` and `animate` for the motion notes below.
- `design:design-critique` on the exports as the review gate. It caught a satellite covering the Netflix row, a satellite covering the receipt total, an orphan "you." on the phone headline and empty bands in the bento tiles. All four are fixed.
- Not run: `web-design-guidelines`, `break-ui` and `review-animations`. They need built code; run them when the site is built.

**System.** Ink tokens from subtrack.pen (`k-*`, light and dark), Geist. Page canvas #F2F2F0. Grouped lists are white at radius 24 on desktop and 20 on phone. Yellow appears only inside ink cards and as the largest bar in a chart. On the canvas the Download button is ink, as the app's primary rule says. The old sun button is gone. Mesh and grain sit behind the hero and the footer only. The site keeps following the system theme: the old site already did (`prefers-color-scheme`), so the hero has dark frames.

**Section by section** (same order and anchors as today: `#download`, `#what`, `#privacy`, `#faq`)
1. **Nav.** The light Stack icon with a 1 px `logoLine` edge, then "subtrack". The "Android only" chip, then What it does, Privacy, Questions. The phone layout shows the logo and the chip only. In dark the mark is `splash-icon-dark.png`.
2. **Hero.** Copy is unchanged: "Every cedi that leaves, found for you.", the lede, "Download for Android", and "Free · 54 MB · Android phones" (filled from `latest.json`, as today). Desktop sets it left-aligned at 60/1.04 on two lines. On the right, a phone shows Home with Netflix found: GH₵ 1,859, "GH₵ 480 still to come", and a Netflix row (Ecobank card, Thu · in 5 days) between Enterprise Life and Prime Video. To Review and Safe to spend are hidden so the list rises into view. The satellite is a mini stack: an MTN MoMo tab behind an Ecobank text ("Card ending 4471 debited GHS 140.00 at NETFLIX.COM", 26 Oct), with the amount and shop marked. The loud element is the phone's ink card. Phone: the headline is set on three lines (balance it with `text-wrap: balance`), the button is full width, the satellite sits above the phone, and the phone runs off the bottom and the right.
3. **What it does.** Two rows of two tiles, wide and narrow, then narrow and wide, so it is not four equal cards. The same four demos and copy as today:
   - Reads: the Ecobank SMS with GHS 89.00, SHOPRITE and 02/11 marked, then chips GH₵ 89 (ink), Shoprite, Groceries, 2 Nov.
   - Finds what repeats: the only ink tile, so the loud one. DStv GH₵ 365 with four month ticks, Dec in yellow, and the sun chip "Next: Mon 14 Dec".
   - Sorts: GH₵ 1,240 "Everything else in November", a single-hue bar with Groceries in yellow, and a legend list.
   - Reminds: the week of 23 to 29 Nov with Tue filled and Thu ringed, and the notification "Prime Video renews Thursday · GH₵ 75 from your GCB card".
4. **Privacy.** "Nothing leaves your phone." at 56, with "No account. No bank login." beside it. A white grouped list holds the three rows, each with a glyph tile. This replaces the old ink poster, because ink is now kept for the one card per section.
5. **Receipts (new).** "Your month, on a receipt." and "Save it, or share it in one tap." The Till roll receipt (K64d) sits on the bare canvas, since the page is its paper colour. A small ink satellite, "November" with a pressed Share pill, straddles its top-left corner. Under it is a Till roll / Statement segmented control.
6. **A quick look.** Three phones with Home, Insights and Calendar (K01, K03, K02, copied from the live frames). Insights sits higher and leads. The phones fade into the canvas at their foot. Captions are as today. On the phone layout they become a sideways rail with a peek of the next phone.
7. **Senders.** "Works with the texts you already get" with white chips using the real brand squares (Standard Chartered now has its logo). "Gmail receipts" shows "optional" in soft ink.
8. **Questions.** The heading on the left and one white grouped list on the right. The same six rows; the first two are open.
9. **Footer.** Mesh and grain. The Stack mascot celebrating (still), "Find yours.", the ink Download button and the same line. It uses the same label as the hero, so there is one label for the one intent.

**Motion** (Emil: ease-out `cubic-bezier(0.23, 1, 0.32, 1)` for entering, `cubic-bezier(0.77, 0, 0.175, 1)` for moving on screen, transform and opacity only, nothing from `scale(0)`, nothing that loops forever)
- **Hero demo** plays once when the hero loads, then holds the payoff. It does not loop.
  1. The Ecobank text enters: rises 8 px and fades in, 240 ms, ease-out.
  2. The two marks fill in left to right with a `clip-path` inset, 200 ms.
  3. A "GH₵ 140" chip lifts off the text and moves to the list, 300 ms, ease-in-out.
  4. The Netflix row opens, carrying the rows below it, 240 ms. The row's content fades in 150 ms behind it.
  5. The total rolls digit by digit from 1,719 to 1,859, and the chip from 340 to 480, 300 ms, ease-out.
  - The whole sequence takes about 1.6 s after a 400 ms settle.
  - Tap or click the phone to replay it. A second tap mid-run jumps to the end. The demo is built on transitions, so a retarget never restarts it.
  - The poster frame (no JS, reduced motion, screenshots) is the drawn end state.
- **Tile demos** play once when 30% of the tile is in view (IntersectionObserver, `once`). Each runs one beat under 600 ms, built from steps of 300 ms or less: the marks fill, then the chips pop in (opacity plus `scale(0.96)` to 1, 50 ms stagger); the Dec tick fills, then the sun chip enters; the bar segments grow from the left (`scaleX`, origin left, 60 ms stagger); Thu's ring draws, then the notification rises 8 px.
- **Receipt.** On scroll-in the Share pill gets a 120 ms press (`scale(0.97)`), then the receipt reveals top to bottom like it is printing (`clip-path: inset(0 0 100% 0)` to `inset(0)`, 500 ms, ease-out). This marketing reveal is the one exception over 300 ms. The segmented control works for real: its thumb slides in 200 ms, and the receipts crossfade 150 ms out and 200 ms in with `scale(0.98)` to 1.
- **Sections** rise 12 px and fade in once on scroll, 300 ms, with a 60 ms stagger inside a group.
- **Buttons** scale to 0.97 on press, 160 ms ease-out. Hover is a colour change only, gated behind `(hover: hover) and (pointer: fine)`. FAQ answers fade in over 150 ms. The chevron rotates 200 ms.
- **Reduced motion:** every move becomes an opacity fade of 150 to 200 ms, and the demos show their end state.
- **Rejected:** a looping hero, a floating satellite, parallax, an animated mascot (it stays still), and scroll-linked phone movement.
- No toast is needed. If one is added later, it is Sileo.

**Build notes (when it is built)**
- Keep the plain HTML/CSS/JS site.
- The stageshow kit is React, and the demos already ship as a separate bundle (`demos/` → `site/public/demo/`). Rebuild the hero and card demos there against the Ink tokens.
- Put the Ink tokens into `site/public/styles.css` `:root`, with a dark block under `prefers-color-scheme`. Do not add a new stylesheet.
- Fonts: Geist and Geist Mono.

**Decisions for Bernard**
1. **Receipts section.** It is new (the live site has none). Keep it, or fold the receipt into "A quick look".
2. **Hero story.** The phone shows Netflix found in a 26 Oct Ecobank text, and the total rises to 1,859. The numbers are invented demo data, as on the old demo. Confirm, or name the story you want.
3. **Quick look.** Keep three phones, or cut to two now that the hero and receipts already show Home.
4. **Screen PNGs.** The site's `img/screens/` still hold Mood A. Exporting K01, K03 and K02 at 2x, light and dark, is part of the build.
5. **"Groceries" chip** in the Reads demo implies the app tags the category from the text. Keep it, or cut it as on the phone layout.

### K64 build notes

Built 21 Nov 2026. Not committed, no version bump, no APK.

- **How pages are cut.** Every receipt (month, day slip, subscription, summary) is now a `ReceiptDoc` in `components/receipt.tsx`: head, column line, sections (days, parts, billing groups) of rows, closing pieces, stub. `DocReceipt` draws it whole (today's single image), as a measuring copy, or as one page. The measuring copy sits out of sight and reports every piece's height from `onLayout`; `useReceiptPages` (`components/receipt-pages.tsx`) hands those to `paginate` in `domain/receipt-pages.ts`, which is pure and unit tested. Page geometry (margins, teeth, torn edge, gaps, marker, foot) lives in `PAGE_GEOMETRY` and the components use the same numbers, so the predicted page heights match the drawn ones (checked on web: 760, 692, 662, 773, 566 predicted and measured). A drawn page that still comes out over 800 tightens the budget by the overflow and cuts again.
- **Break rules as built.** One image when the receipt fits 800. Otherwise ceil(height / 800) pages, more only when that can't hold it. Day boundaries first; between rows (head and full subtotal repeated) only when days can't work. Among the cuts that fit, the most even (least sum of squared heights). The closing block stays whole after the last rows.
- **Deviation: a closing block taller than a page.** Real data broke the "closing block kept whole" rule: October has 10 accounts and many categories, so By category + Paid from + total came to 748 dp, which can't share an 800 page with even one row. The closing block is now a list of pieces (By category, Paid from, total and barcode) that flows over at piece boundaries, only when it can't stay whole. A page with no rows has no column line. October in Till roll comes out as 5 pages; the last holds Paid from and the total.
- **Deviation: Statement columns.** K64b draws Statement month pages with "Item / GH₵" and the time in the meta line. The build keeps the shipped Statement row (Time column, "Paid to") and repeats that column head on every page; only the paging was added.
- **Share sheet (K65).** Pager is a horizontal ScrollView with `snapToInterval` (CSS scroll snap on web), the current page centred and the next peeking, pages hung from the top so different heights line up, dots under them. Fixes the K65 drawing's offset first page. Panel is 426 high as drawn (K62 and K65 both measure 426), capped at half the screen. Dark shows the receipt without its page colour; saved images keep it. Reduced motion: the jump back to page 1 when the receipt changes (tab, style, data) is instant. Dots change without animation (no width animation).
- **Deviation: Save button on narrow phones.** "Save 5 images" doesn't fit beside "Share" at 375 wide with the icon, so when the panel is under 360 wide the multi-page Save button drops its icon instead of cutting the label.
- **Share all pages.** New local module `app/modules/share-files` (Kotlin, `ShareFiles.shareImages(uris, title)`): one `ACTION_SEND_MULTIPLE` intent with ClipData and read grants, through expo-sharing's existing FileProvider authority `<applicationId>.SharingFileProvider` (no manifest change). One page still goes through expo-sharing. Web: `navigator.share({ files })` with every page, else a download each.
- **File names.** Captures are moved to `cache/receipts/<name>` before saving or sharing, so Photos gets `subtrack-spending-2026-10-1.png`, `-2`… (single page keeps `subtrack-spending-2026-10.png`) instead of `ReactNative-snapshot-image…`. Note the month part is the `YYYY-MM` key the app already used, not the brief's `nov-2026`.
- **Also paged.** Settings › Export (spending image) shows the pages stacked and shares them all; the day slip does the same and its button reads "Save N images" when long. Export's subscription sticker and "one for each subscription" stay one image each.
- **Needs a phone.** The multi-file share sheet (WhatsApp, Telegram, Gmail receiving all pages), Photos file names and order, capture of each off-screen page on Android, pager snapping and dots on device, and that a 3.5x page is 2800 px.

### W build notes

Built 2026-11-21 into `site/public/` (plain HTML, CSS and JS; no deploy, no commit, nothing in `app/` touched). `npm run build` passes. Checked in the browser at 1440, 1200, 768 and 390, light and dark: no console errors, no horizontal scroll at 390.

- **Files.** `index.html`, `styles.css` (Ink tokens in `:root`, dark block under `prefers-color-scheme`, `@font-face`), `app.js` (latest.json, reveals, hero demo, tile demos, receipt switch), `README.md`. New: `fonts/` (Geist variable woff2, latin and latin-ext for the cedi sign; Geist Mono 400 and 600 as TTF from the app's `@expo-google-fonts`), `img/mark-glyph(-dark).png`, `img/mark-ink.png` (touch icon), `img/mascot-celebrate(-dark).png`, `img/brands/{stanchart,primevideo,enterpriselife,dstv}.png`. Brand squares resized to 96 px (were 512 px, about 100 KB each). `favicon.png` is the app's new one. Removed: `public/demo/` (the old React demo bundle), `img/mark.png`, `img/mark-dark.png`, `img/mascot-celebrating.png`.
- **Screens.** Re-exported from Pencil at 2x: K01 `Y9SlMK` / `cSXEp`, K03 `V2A0Er` / `VWcKO`, K02 `kL8jp` / `TUw8g`, saved as `img/screens/ink-*.png`. New names on purpose: `_headers` serves `/img/*` as `immutable` for a year, so the old names would have kept showing Mood A to returning visitors.
- **Demos are plain HTML and CSS, not the React bundle.** The brief said to rebuild them in `demos/`. Built in the page instead, so the resting HTML is the drawn end state (no JS, reduced motion, screenshots) and the site drops about 670 KB of React. `demos/` is unchanged and no longer used by the page.
- **Hero.** The text stack moved off the Coming up rows: on desktop it straddles the phone's left edge by 28 px, beside the row icons and below the CTA; on phone it sits above the phone, over its status bar only. The desktop two-column hero starts at 1180 px; below that the hero stacks as on the phone layout. Demo timing: 400 ms settle, text 240 ms, marks 200 ms (+80 ms), chip 300 ms ease-in-out, row opens 240 ms with content fading 150 ms behind, totals roll digit by digit 300 ms; about 1.6 s, plays once, click or Enter replays, a click mid-run jumps to the end.
- **Reads demo.** The Groceries chip is cut, as approved.
- **Receipts.** Till roll and a Statement face (white paper list plus ink stub, after K64b) behind a working segmented control: thumb slides 200 ms, faces crossfade 150 ms out and 200 ms in from `scale(0.98)`. The inactive face is `inert`. The paper stays white in dark mode.
- **Deviations from the drawing.** Grain is left out: the 256 px tile showed visible seams on the web, so the hero and footer carry the mesh only. The hero list uses the real Enterprise Life, Prime Video and DStv logos instead of the drawing's flat squares; Bodyworx Gym stays a plain square. "Geist as today" was not true: the old site loaded DM Sans and Nunito from Google Fonts; Geist is now self-hosted and Google Fonts is gone.
- **Reduced motion.** Sections fade in over 200 ms with no movement; every demo shows its end state; the hero is a still image (no replay).
- **Review gate.** `web-design-guidelines` run on the changed files; fixed: typographic apostrophes in the FAQ and captions, `translate="no"` on the wordmark, lazy loading on below-the-fold logos, hover states on the segmented control and FAQ chevrons (gated to fine pointers), a focusable, labelled phone rail. Own pass with the `animate` "never ship" list: the 14 Dec label colour no longer interpolates (it switches when the tick fills), so every animated property is transform, opacity or clip-path. Fixed in the browser: rail phones off to the side never revealed (they now follow their row), the rolling "480" sat high in its chip, filled chips and Tue lost contrast in dark (they now use the inverted button colours).
- **Not run or not verified.** `review-animations` refuses model invocation; run `/review-animations` yourself. `break-ui` and `design:design-critique` not run. Reduced motion checked by reading the code, not with an emulated preference. Not tested on a real Android phone. `img/og.png` is still the Mood A share image.

## Website headline: not Ghana-only (2026-11-21)

Bernard: "every cedi limits it to only ghana". The site headline, page title and link preview now read "Every payment that leaves, found for you." Demo amounts stay in GH₵ as examples.

## P · Receipt printer (2026-11-21)

subtrack's own print effect for the website's Receipts section and the app's share sheet. The inspiration was a dark printer that feeds paper out in steps. Only the idea was taken, not its code, names or keyframes. Design only: no code changed, nothing committed.

**The machine.** A plain ink bar: `hero` (#151517 light, #1F1F23 dark, with a 1 px `heroLine` edge in dark). A darker mouth (#0A0A0B, #050506 in dark) runs along its top edge, and the paper comes out of it. The Stack mark (`mark-glyph-dark`) sits on the bar. There is no screen, no light and no copy. The paper is the loud element, and the bar stays quiet under it.
- Website: 360 x 64 (340 x 56 on phone), radius 20 (18), a soft shadow (0 10 24, #1111132E). The mark is 24 on the left. Replay is on the right: a 32 round `heroFill` button with a 16 `rotate-ccw` in `heroSoft`, labelled "Print again" for screen readers.
- App: 188 x 36, radius 12 12 0 0, flush with the floor of the preview panel, as if built into it. The mark is 18 and centred. No shadow, no replay.
- A 14 px shade (#111113 from 0 to 12%) lies on the paper just above the mouth, so the paper reads as coming out of the bar.

**Frames** (new row at y 49400 in subtrack.pen). PNGs in `design/ink-preview/`, named by frame id.
- P01 Website · Desktop: start, mid-feed, complete (`duhcd`)
- P02 Website · Phone: start, mid-feed, complete (`Er0UV`)
- P03 Share sheet · Light: start, mid-feed, printed, complete (`UXHfI`), built from K65 `gPEuZ`
- P04 Share sheet · Dark: the same four poses (`JD0bH`), built from K65 `DUFdX`
- P05 Timeline and motion table (`Dhg2S`)

**Stages**
1. Start: the printer is in place. 20 px of paper (the top teeth) shows above the mouth. Everything else is still inside the machine.
2. Feed: eight steps, each moving the paper up by d / 8. The head comes out first and the total near the end.
3. Printed: the last step is the tear. The paper eases to rest with its torn foot just above the mouth.
4. Complete. Website: the printer stays as part of the picture. App: the printer drops out of the panel, then the next page's peek and the page dots fade in. The result is K65, unchanged.

**Motion** (from the trigger; ease-out is `cubic-bezier(0.23, 1, 0.32, 1)`; only transform and opacity move)

| Part | Move | ms @ start | Length | Curve |
| --- | --- | --- | --- | --- |
| Paper | held at the 20 px lip | 0 | 120 | hold |
| Paper, steps 1 to 7 | translateY by d / 8, then a 30 ms dwell | 120 + 115k (k = 0 to 6) | 85 each | ease-out |
| Paper, step 8 (tear) | the last d / 8, to rest | 925 | 200 | ease-out |
| Printer (app only) | translateY 0 to 100%, opacity 1 to 0 | 1125 | 200 | ease-out |
| Peek page and dots (app only) | opacity 0 to 1 | 1225 | 150 | ease-out |
| Outgoing paper on replay or style switch (web) | opacity 1 to 0, then reset to the lip | 0, then the feed starts at 120 | 120 | ease-out |

- Total: 1125 ms on the website and 1375 ms in the app. It plays once and never loops.
- Feed distance: d = min(slot y - rest top - 20, cap). The cap is 560 px on the web and 400 dp in the app. A taller receipt does not take longer: the steps get longer, not more numerous. The part past the cap starts outside the slot (already printed) or stays clipped below it.
- Why eight steps of 115 ms: a step needs about five frames (85 ms) to read as one jolt and not as a slide, and the 30 ms dwell is the line being printed. Each step of about 68 px uncovers three or four receipt lines. With 4 steps it reads as a slideshow. With 16 or more it blurs into a smooth slide and goes past 1.4 s. This is a rare delight moment (a section scrolled into view, a sheet opened to share), so it is allowed past the 300 ms UI rule. Every single move stays at 200 ms or less.
- Why it rises: paper going up out of a slot below gives the head first, then the lines, then the total, which is reading order. Feeding down from a slot above would show the barcode first.

**Rules: website**
- The Till roll prints once when 35% of the stage is in view (IntersectionObserver, `once`).
- Switching Till roll / Statement prints the new face. The old paper fades out over 120 ms, then the feed starts. The Statement face feeds the same way, with its stub coming out last.
- Replay: the button on the printer prints again.
- Interrupt: a click or tap on the stage, a press on replay or the switch mid-run, or the stage leaving view (under 10% visible) jumps to the complete pose.
- The resting HTML is the complete pose, so no JS, screenshots and reduced motion all show the printed receipt.
- The share satellite ("November" + Share pill) is dropped. The printer is the section's one ink object (see open decisions).

**Rules: app share sheet**
- The first page prints into the preview once per sheet open. The print starts when the sheet has settled and the first page is measured. If that takes more than 600 ms after open, there is no print and the page simply shows, so the effect never delays the sheet.
- Other pages never print. They come into view by swipe as on K65.
- Changing Paper / Ink or Subscriptions / Spending does not replay. At that point the sheet is a tool and the person is comparing or about to save, and a replay would put a wait before every Save. One print per open keeps it a delight and not a cost.
- Interrupt: a tap on the preview, a pager drag, a tab or Paper change, or a sheet drag jumps to the complete pose (printer gone, peek and dots in).
- Saved and shared images never include the printer. The printer lives only in the on-screen preview panel, outside the off-screen capture views.
- A short receipt in the single-page ScrollView feeds only the panel's visible height. The rest is already below the slot, and when the printer leaves it is simply there to scroll.

**Haptics: no.** No tick per step and no tick at the end. The person did not cause each step, and eight ticks in one second read as a buzz, not as print. On most Android motors it is mush. Emil's rule is one haptic per semantic event the user caused, and the print is an entrance. The existing haptics (review, cancel, scanning) stay the app's vocabulary.

**Reduced motion**
- Website: no feed. The receipt fades in over 200 ms (`ease`) when it scrolls into view. The printer is shown still and the replay button is hidden. The style switch keeps its 150 / 200 ms crossfade.
- App: no printer is rendered. The preview is K65 as today; the page may fade in over 150 ms.

**Build notes: web** (plain HTML, CSS and JS, Receipts section; replaces the 500 ms clip-path reveal)
- Markup: inside `.receipt-box`, a `.print-window` (`overflow: clip`, bottom edge on the slot line) holds `.faces`. Below it sits `.printer` with the mark and a `<button class="printer-replay" aria-label="Print again" hidden>`. Remove `.share-sat` and the `Tap` circle.
- Only the paper's `transform` animates. The window is static, so no clip-path is animated.
- Arm: with motion allowed, JS sets `--d` on the paper itself (not a parent; avoids recalculating children) and a `data-print="armed"` attribute, which applies `transform: translateY(var(--d))`. JS also unhides replay.
- Play: `paper.animate(frames, { duration: 1005, delay: 120, fill: 'backwards' })`. The frames are built in JS from d: for each step k, a hold keyframe at offset (k-1)·115/1005 with `easing: 'cubic-bezier(0.23,1,0.32,1)'`, then a keyframe at +85/1005 (+200/1005 for step 8) at translateY(d - k·d/8). Remove `armed` in the same frame. With `fill: 'backwards'` the end state is the plain CSS rest, so nothing has to be committed.
- Jump to the end: `anim.finish()`. Replay: animate the old paper's opacity to 0 over 120 ms, set `armed`, set opacity back to 1, then play.
- `prefers-reduced-motion: reduce`: never arm; use the existing `.motion` gate and a 200 ms opacity fade.
- Tokens are already in `styles.css` (`--hero`, `--hero-line`, `--hero-fill`, `--hero-soft`, `--ease-out`). Add no stylesheet.

**Build notes: React Native** (Reanimated 4.7; share sheet preview panel)
- The paper offset is a shared value on the first page's wrapper only: `useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }))`. No layout animation, no `entering`, and no animated height.
- Sequence: `y.set(withDelay(120, withSequence(...steps)))`, where step k is `withDelay(k > 1 ? 30 : 0, withTiming(d - k*d/8, { duration: k < 8 ? 85 : 200, easing: Easing.bezier(0.23, 1, 0.32, 1) }))`.
- The printer is an absolute `Animated.View` at the bottom of the preview panel (the panel already clips). Its translateY goes 0 to its own height and its opacity 1 to 0: `withDelay(1125, withTiming(…, { duration: 200, easing }))`. The peek and dots get `withDelay(1225, withTiming(1, { duration: 150 }))` on opacity. The printer unmounts once its exit ends (`scheduleOnRN` in the callback, never per frame).
- Clipping at the slot: the printer covers the paper below the slot, and the panel clips the rest. No extra clip view is needed, because the printer is wider than the roll.
- Once per open: a `printed` ref in the sheet; reset only when the sheet unmounts. Not keyed on tab, paper or pages.
- Finish: `cancelAnimation` on all three values, then set them to the end (y 0, printer gone, extras 1). Hook it to the panel's touch start, the pager's `onScrollBeginDrag`, the tab and Paper `onChange`, and sheet dismiss.
- `useReducedMotion()`: no printer, y 0, extras 1.
- The off-screen capture views are untouched, so captures never include the printer.
- `share-sheet.tsx` and `receipt-pages.tsx` are being changed for the pager bugs. Build this on top of that work.

**Open decisions for Bernard**
1. **Share satellite on the website.** I'd drop it: the printer and the satellite would be two ink objects in one section, and the printer now carries the "this makes a receipt" story. Or keep it and start the print with the Share press, as on W01.
2. **Replay control.** A small icon on the printer (drawn), or the whole printer as the button with no icon. The icon is easier to find. The whole bar is calmer.
3. **App print on tab change.** Drawn as no replay. If Spending should feel new when you switch to it, print the first switch to each tab once.
4. **Website in dark.** Not drawn. The printer would be #1F1F23 with its #2E2E33 edge on #0E0E10, and the paper stays white, as the W build already does.

**Build notes: app (2026-11-21).** `src/components/receipt-printer.tsx` holds `usePrint` (the three shared values, once per open, the 300 ms settle wait and the 600 ms late cut-off) and `Printer`. The printer row is the panel's full width in the panel's own colour, with the 188 bar centred, because the single-page roll (259 wide at 0.72) is wider than the bar and would otherwise show beside it below the slot. The paper is held out of sight until the first page is measured. `PagePager` takes `firstStyle` / `extrasStyle`. Any touch on the panel, and the Subscriptions / Spending and Paper / Ink switches, call `finish()`. The mark is `assets/images/mark-glyph-dark.png`, copied from the site.

**Build notes: app follows the site (2026-11-26).** Asked for: "the printer in the app is not the same as the one on the site". The app's printer is now the website's machine, not the 188 x 36 bar. It sits at the top of the share sheet's preview, 12 in, drawn at the receipt's scale (0.72), so printer and paper are one picture as on the site: head row (mark tile, speaker, Print again), the `mouth` screen with the receipt's name and figure over the status ("Adding up your month…", "Printing your receipt…", "Ready to share", spinner swapping to a check), and the slot, sized 10 wider than the paper each side. The first page hangs from the slot with a straight top and feeds down in the site's ten pushes (8 10 12 13 14 13 11 9 6 4 %, 130 ms linear, 50 ms stops, 1.75 s) after 500 ms of "Adding up". Only the paper feeds: its foot starts at the slot, so the first push shows paper; a split page's "1 / 2" waits and fades in with the dots and the next page's peek (which fade out with the paper on a reprint). The slot eases to a new width over 200 ms. The printer stays. Print again and a Subscriptions / Spending switch fade the paper out (120 ms) and print again after 250 ms; Paper / Ink and Split only jump to the end; a touch on the preview jumps to the end. Sound is the site's soft one, off until the speaker turns it on (`subtrack.sound`); web only, since the build has no audio module, so native shows no speaker. No haptics in the feed. Reduced motion: the printer shows printed, without Print again or the speaker. New token `mouth` (#0A0A0B, #050506). Frames P03/P04 in subtrack.pen still show the old bar.

## P06/P07 · Long receipt: Split or One image (2026-11-21)

Asked for: when exporting or sharing, choose split pages or one long list. A "Long receipt" row (`Split` / `One image`, small segmented) sits under the Paper row in the share sheet, only when the receipt runs past one page. On Export my data it sits beside Paper / Ink, Spending only, when the month is long. One saved choice (`receiptSplit` in prefs, Split by default) drives all three: the share sheet, Export, and the day slip. One image saves the whole receipt as one tall picture, and the preview scrolls. Frames: P06 `X3Cfpe` (Split), P07 `vAMi4` (One image).

## I · iOS (2026-11-23)

Design only: no code changed, nothing committed. New row in subtrack.pen at y 56000 (light) and y 57100 (dark). Every frame is an iPhone 16 (393 x 852) with the Dynamic Island (126 x 37 black pill, status bar 54) and the home indicator (134 x 5 at y 839). PNGs are in `design/ink-preview/`, named by frame id.

**Decisions (Bernard's)**
- iPhones don't let apps read texts. Detection on iOS = a Shortcuts personal automation + Gmail + receipt scan. The automation is a message trigger ("Message contains GHS") with one action: subtrack's "Add payment text", given the Message and its Sender. It runs without asking.
- Look = Ink with iOS conventions: same cards, colours and Geist; chevron back with back swipe; iOS sheets. Not Liquid Glass.
- Tested in the iOS Simulator for now.

**Decisions (this pass)**
- I03 is a 4-page pager, not one long screen. Each page has one ink card with a simple drawing of that Shortcuts screen, and the tap target is the one sun element. The person flips between apps, so "Open Shortcuts" stays the primary on pages 1 to 3. The app returns to the same page. Page 4's primary is "Done", which goes to I04.
- I03 follows iOS 27 Shortcuts (mapped in the Simulator, 23 Nov). iOS 27 has "Unified Automations": no Automation tab, the trigger lives inside a shortcut, and there is no Run Immediately step (the trigger's options show Automation on, Confirm Before Run off by default).
  1. I03a `ix0HF` / `hAX1O`: All Shortcuts, tap the round + (bottom centre). The "Describe a Shortcut" screen opens; tap Edit (top right). "In Shortcuts, tap +, then Edit."
  2. I03b `YCCGB` / `M8qzU`: in the bottom search sheet tap the Automation chip, search "Message", pick Message. Change the trigger's first [Sender] chip to Message so it reads "Message contains [Text]", type GHS. "Add Message. Set it to contains GHS."
  3. I03c `ZKM8f` / `LKMKM`: search "subtrack", tap "Add payment text" under the subtrack app. The card reads "Add [Message] from [Sender]" and the shortcut renames itself "Add payment text". "Search subtrack. Tap Add payment text."
  4. I03d `CExG6` / `cH2Xg`: tap [Message], Select Variable, the Message chip under the trigger. Tap [Sender], Select Variable, Message, then Sender from its properties. "Set Message and Sender from the trigger."
- iOS 27 draws variables as blue chips on white cards. The drawings echo that loosely in ink: variable chips are a lighter grey on `heroFill` cards, and only the thing to tap is sun.
- iOS 17 to 26 differs: a separate Automation tab (Automation › New Automation › Message), then Run Immediately, then add the action. If iOS 26 and older are supported, I03 needs a second set of pages picked by `Platform.Version`. Not drawn.
- One automation, any sender: "Message contains GHS" (Bernard, 23 Nov). No sender list to type or save as contacts.
- subtrack's action takes two inputs: "Add payment text [Message] from [Sender]", both from the Shortcut Input (Message content, Message › Sender). Personal texts with GHS reach the action too; the parser trusts only payment senders and drops the rest. The two input chips are the one sun element on I03d, read as one pair.
- I02's logo strip is labelled "Works with": any MoMo or bank text with GHS.
- Test: text yourself "GHS 1 test". "Send a test" (I04a, I06) opens Messages to your own number with that text filled in (`sms:` link with a body). The test is the one case where an own-number sender is trusted.
- No O07 inbox scan on iOS. When Gmail is connected, O07 runs as it does now, reading emails only. When Gmail is skipped, the flow goes from I04 to Results, or to Home empty. No new frame.
- I05 Results shows only what Gmail found ("Found 6 in Gmail"). MoMo-paid plans (DStv, MTN Data, the gym) arrive later as texts come in.
- I04a waiting uses the searching mascot at xl, so it has no ink card. I04b shows the first payment on the ink card, with the message behind it.
- I06: the status card says "Shortcut working" with the time and sender of the last text. Its one action is "Send a test" (accent), which works as on I04a. The list is the senders that have texted so far, with when each last texted; no "No texts yet" rows. "Set up again" reopens I03. iOS has no Stop button: turning it off means deleting the automation in Shortcuts.

**Frames** (light, dark)
- I01 Welcome `w63Jxv`, `xHJhB`: "Every subscription, from your texts and Gmail."
- I02 Texts `f7pJU`, `mgFP4`: replaces O04. "Set up Shortcut", "Skip for now".
- I03a New shortcut `ix0HF`, `hAX1O`
- I03b Message trigger `YCCGB`, `M8qzU`
- I03c Add action `ZKM8f`, `LKMKM`
- I03d Variables `CExG6`, `cH2Xg`
- I04a Waiting `BEiOC`, `a755n`
- I04b First text in `X8Cx9`, `Jpd95`
- I05 Results `OdwM4`, `kfEpE`
- I06 Settings › Payment texts `j7VIL`, `SslBL`
- I07 Home `iDjpi`, `X0Aks`
- I08 Share sheet `tYBGH`, `YR26p` (from P06)

**Answered (23 Nov)**
- Trigger: "Message contains GHS", any sender, so sender IDs and the Contacts limit no longer matter.
- Test: text yourself "GHS 1 test"; Send a test opens Messages to self.
- Payment alerts (K42): hidden on iOS.
- Gmail on iOS waits for an iOS Google sign-in (client ID and redirect); until then I05 and the Gmail step are not live on iOS.

**Open questions**
- Minimum iOS: 27 only, or also 17 to 26 (needs the older I03 pages)?
- How does the parser tell a payment sender from a person when Sender is a phone number or contact name? A list of known sender IDs is still needed for that check, but only in code.

**Build notes**
- Changes on iOS (behind `Platform.OS === 'ios'`): `onboarding/permission.tsx` becomes I02. New `onboarding/shortcut.tsx` (I03 pager) and `onboarding/shortcut-test.tsx` (I04). `onboarding/sms-denied.tsx` has no iOS role. `onboarding/scanning.tsx` reads Gmail only. `onboarding/results.tsx` shows Gmail counts. `settings/sms` becomes I06. Hide K42 Payment alerts. Gmail needs the iOS Google sign-in first.
- Native: an App Intent "Add payment text" with two String parameters, the message body and the sender. It needs a config plugin or a local Expo module in Swift (`AppIntents`), with an App Group so the intent can write into the app's store while the app is closed. The parser is the same TypeScript one; the intent queues the raw text and the app parses it on next open. Or the intent runs a JS-free Swift parser. Pick one.
- "Open Shortcuts": `Linking.openURL('shortcuts://')`. There is no deep link into "new automation".
- Same as Android: Ink tokens, every tab screen, Home, Calendar, Insights, the add flow, Review, receipts and the share sheet layout, Gmail, AI sort.
- iOS chrome: back is `chevron-left` with the native back swipe (expo-router stack defaults). Content starts under the 54 status bar (safe-area top). The bottom safe area is 34: onboarding footers pad 42, and the floating tab bar's bottom sits at 818 (y 754, 64 tall), above the home indicator.
- I08: present as an iOS sheet (`presentation: 'formSheet'` or the existing sheet with a 36 x 5 grabber), top at 64, 20 radius, a close button (30 px `fill` circle, x) in the head, and a 1 px hairline top edge in dark. "Share" opens the system share sheet. "Save 3 images" needs the add-to-Photos permission (`NSPhotoLibraryAddUsageDescription`).
- Pencil: element bounds read +50 px off in some copied frames. Check against the exported PNG, not `Get` bounds.

## S · Scan flow: the stack keeps reading (2026-11-23)

Bernard: the scanning screen is "one ink card on an empty canvas", bare during a long Gmail read; redesign it in Claude Design. Drawn on the Claude Design canvas "subtrack scan flow" (https://claude.ai/artifact/7Y8t3zbivKMbreUrhQB4mp), light and dark. Design only: no app code changed.

**Chosen: A · Stack** (Bernard, 23 Nov, "as drawn"). Rejected: B · Feed (every email ticks past in a list; too much motion, noisiest screen in the app) and C · Mascot (searching Stack at xl, no ink card; finds shrink to logos, breaks the stack from Welcome to Results).

**The idea.** The reading screen (`components/reading-screen.tsx`, K17 Reading) stops being a lone ink card. It becomes the O07 layout from the first frame: the stack at the top (far grey tab, near grey card with what is being read, ink card in front), the finds list under it, one secondary button at the foot. Same mesh and grain as the rest of onboarding. Nothing jumps between reading, sorting and Results.

**Layout (390 x 844, onboarding):** top padding safe-area + 24 (frame: 68), gutter 20, gap 20. Stack: far card inset 50, radius 18, 16 tab; near card inset 20, radius 22, content padding 14 / 16 / 18; ink card radius 24, padding 20, gap 16. Ink card: caption (13, `heroSoft`), the 48 / 52 figure "N found" (tabular), the 12 px sun bar on `heroFill`, then a row: count left (`heroSoft`, body), time or "Done" right (`heroInk`). Finds: one `surface` group, radius 20, newest on top, rows 64 high (36 logo, name, amount), clipped by the bottom of the room. Foot: `secondary` button.

**States** (artboard names on the canvas)
- **S1 Reading texts:** near card shows "Your texts · This year" and a strip of five sender logos (MTN MoMo, Telecel Cash, Ecobank, GCB, MTN). Figure "0 found", waiting bar, "MoMo and bank texts". The list is one row: the searching mascot at sm 64 and "None yet" (`inkSoft`).
- **S2 Sorting texts:** the O07 replay as built (the text being read on the near card, "412 of 812 texts", "About 6 s"), finds land on top.
- **S3 Asking Gmail:** near card: envelope glyph, "Gmail", the account email. Caption "Reading your Gmail", the figure keeps the texts' count ("3 found"), waiting bar, "Asking Gmail for receipts". The texts' finds stay in the list.
- **S4 Reading Gmail:** near card is the email being read: sender logo, sender, date, subject, two lines of body. Real bar, "390 of 501 emails", "About 20 s". Gmail finds land on top of the texts' finds.
- **S5 Done:** bar full, "501 of 501 emails", "Done"; the foot button goes (an empty 52 px slot so nothing shifts). Success haptic, hold 900 ms, then Results.
- **S6 Results (O08):** unchanged.
- **S7 Gmail stopped** (new): Gmail fails partway. Caption "Gmail stopped answering", the figure keeps what was found, the bar fill turns `#55555B` (stopped, not sun), the row "230 of 501 emails", then `accent` "Try again" inside the card (the card's one sun element). Foot button "Carry on without the rest" goes to Results with what was found.
- **S8 Gmail didn't connect (O05b, K15):** unchanged.
- **G1 Settings › Gmail, checking:** Check now (and reading after connecting an account) no longer swaps the page for the reading screen. The status card becomes the progress: heading "Checking your Gmail", caption "390 of 501 emails", the 6 px system bar. The accounts group stays. New finds land at the top of "Found in your email" with "New" as the row subtitle (`inkSoft`), toggles as usual. The pinned primary reads "Checking…" at 40% and does nothing.
- **G2 Settings › Gmail, checked:** card heading "N new from Gmail", caption "Checked just now", `accent` "Review N" inside the card (opens Review). Nothing new: "Nothing new" / "Checked just now", no action. The "N waiting in Review" toast and the automatic push to `/review` go. The pinned primary is "Check now" again. The "New" subtitles stay until the page is left.

**Flow changes**
1. Texts replay while Gmail loads. Order: read texts (S1), replay the texts' stream (S2) while Gmail is read in parallel, then Gmail live (S3 if it hasn't answered yet, else S4), then Done. The figure and the list carry across phases; Gmail finds are shown live as they come, so the replay only replays the texts and nothing shows twice.
2. "Keep going in the background" becomes "Finish in the background". It works during the Gmail read too: it opens Results with what has been found so far, and Gmail carries on in the background (as the older-mail pass already does).
3. iOS (BRIEF › I): no texts, so the flow starts at S3.

**Data the build needs**
- `loadMail` / `syncGmail` progress must report, besides `read, total, found`: the email just looked at (`from`, `subject`, `date`, a body snippet, the brand slug when known) and each find (`brand`, `name`, `amount`). Today they report counts only.
- If the current email isn't available, the near card falls back to S3's Gmail account card.
- The time left on S4 is from the read rate so far; hide it until about 50 emails are read.

**Motion** (ease.out unless said; Emil's rules, DESIGN.md › Motion)
- Near card: content crossfades in 150 ms, at most one change every 600 ms so it can be read. Never per email.
- Figure: each new number rises 14 px into place, 180 ms (the O07 ticker). Light haptic per find.
- A find drops onto the list from 12 px above with opacity, 240 ms; the column eases down as one transform, 220 ms (as built in O07).
- Bar fill: 200 ms. Waiting: a 30% chunk slides the track, 1200 ms ease.inOut, both ways, until Gmail answers (the 300 ms cap does not apply to an indicator). Keep the Android fix: `translateX: 0` on the fill and `cancelAnimation` once there is a count.
- Stopped: the fill colour changes in 150 ms; the Try again button fades in, 200 ms from scale 0.96.
- Settings card swapping between status and progress: crossfade 150 ms; height change 200 ms.
- Reduced motion: crossfades only; the waiting chunk sits still in the middle.

**Build notes**
- Merge `ReadingScreen` and Scanning's `Sorter` into one screen that holds the stack and the list across phases; the onboarding `CardStack`, `Message` and `FoundRow` already exist in `components/onboarding.tsx` and `app/onboarding/scanning.tsx`.
- `ReadingScreen` is no longer used by `settings/gmail.tsx`: the Status card gets a progress mode instead.
- Accessibility: the figure is a polite live region ("6 found so far"); the count row is a polite live region at most every 2 s; the list stays hidden from the reader during the scan, as built.

**Not done:** not built; no `break-ui`, `review-animations` or `design:design-critique` pass yet (run them on the build). The canvas artboards were not rendered or screenshot-checked.

### S build notes (2026-11-23)

Built as drawn, Android and iOS from one code path (iOS starts at Gmail, as BRIEF › I says). `tsc` and `expo lint` clean on the changed files. Checked on web at 390 x 844, light and dark: S2 replay, S4 Gmail reading with live finds, S5 Done, Results; G1 checking and G2 "Nothing new" in Settings › Gmail.

- `components/reading-screen.tsx` is now `ScanView` (stack, figure ticker, bar, finds list, "None yet" row with the sm searching mascot, foot button, optional sun action) plus `ScanBarView` (fill and waiting chunk always both mounted, so neither carries the other's animated style; the fill sits off-track until measured) and `useThrottled`.
- `app/onboarding/scanning.tsx`: one screen for S1 to S7. Texts are read, Gmail starts, the texts replay; Gmail's finds join once the replay is through. Done and Stopped follow from the Gmail state. Done lists the full scan (Gmail's plans on top). "Finish in the background" leaves Gmail running; once it ends and onboarding is saved, `syncGmail(true, undefined, 0)` turns what it kept into Review cards. Dev: `/onboarding/scanning?preview=texts|gmail|both`.
- `data/gmail.ts`: `MailProgress` gets a fourth argument, `MailPeek` (sender, subject, date, and the plan when the brand is known), from `peekOf()`. Only receipts that parse are peeked, so personal mail never shows on the card behind.
- `data/onboarding.ts`: `runScan({ withMail: false })` scans the texts alone for the replay.
- `app/settings/gmail.tsx`: the page stays while it checks; Status card in progress mode, live finds on top marked "New", then "N new from Gmail" with Review N, or "Nothing new". The toast and the push to Review are gone.

**Deviations**
- Near card on the texts step reads "Your texts" with no "This year" (the read window isn't a year).
- Settings "Checking…" pinned button is not dimmed to 40% (`SettingsScreen` has no disabled state); it does nothing while a check runs.
- Gmail receipt amounts show in their own currency on the scan ("US$10.00"). Results now converts them: `brandFor` in `data/onboarding.ts` turns a plan billed in another currency into the home one at today's rate (`homePer`), charges too, as Review cards do (24 Nov; web preview: "AI and work" GH₵ 70 became GH₵ 394). With no rate yet (offline, first run), amounts stay as billed, as Review cards already do.

**Not verified:** S1 and S3 are too short on web to screenshot; S7 Stopped and the Try again path were not forced; nothing run on an Android phone or the iOS Simulator; no version bump or build.

## O · Step motion: re-dealing the stack (2026-11-24)

Bernard: "we need to animate the onboarding steps", then picked "Re-deal the stack" over a sideways push and a plain per-step entrance. Built in `components/onboarding.tsx`, so every step on `OnboardingStep` gets it (Country, SMS permission, SMS denied, Gmail, Gmail failed, AI sort, the iOS Shortcut steps). Welcome (its unfold), Scanning and Results keep their own motion. Not committed.

- The steps still crossfade over one mesh (150 ms, `_layout.tsx`), so the ink card never seems to move. On top of that each step deals itself in, ms after mount, ease.out, transform and opacity only:

| Part | Move | ms @ start |
| --- | --- | --- |
| Far grey card | up 20 px from under the next card, opacity 0 to 1 | 240 @ 0 (opacity 200) |
| Near grey card | same | 240 @ 40 |
| What the ink card holds (not the card) | up 8, opacity | 240 @ 80 |
| Title | up 8, opacity | 240 @ 120 |
| What belongs to the title (strip, rows, chip) | up 8, opacity | 240 @ 160 |
| Button and quiet link | up 8, opacity | 240 @ 200 |

- Back: the step being left plays it the other way, all parts at once, down and out in 150 ms (exit faster than enter). The step it returns to was kept mounted, so it crossfades back without dealing again.
- Reduced motion: opacity only, no delays.
- The step pill keeps its 200 ms fill. No haptic: nothing the user caused lands.
- Mechanics: a `Deal` context set by `OnboardingStep`; `CardStack` and the step's parts wrap in `Dealt` (Reanimated `entering` / `exiting`) only inside it.

**Checked:** Bernard ran it on the Android release build (24 Nov): forward through every step, back from each, a fast double tap on Next. Done.

## O · Stack stories: one animation per step (2026-11-24)

Bernard: "for the onboarding animate each stack. try the /stageshow". Drawn on the Claude Design canvas, page "Onboarding motion" (https://claude.ai/artifact/7Y8t3zbivKMbreUrhQB4mp#page-motion), light and dark. Approved ("Approve, build them") and built. Not committed; goes in the build after 1.0.22.

Each story plays once on entering the step, on top of the shared deal (grey cards @0 and @40, title @120, strip or list @160, buttons @200). Every move 240 ms or less, ease.out, transform and opacity only. Reduced motion: the end state, fades only. No haptics.

- **M1 Country:** "Ghana cedi" @80, the mark rolls up into its 44 px slot @80 (masked); the chips pop from 0.96 @220, 260, 300, 340. Picking another row: the old mark rolls up and out while the new one rolls in (180 ms), the chips pop again 30 ms apart.
- **M2 Texts (SMS permission, and I02 on iOS):** the facts we keep are marked in reading order, each landing on the ink card a beat later: "GHS 42.00" @280, GH₵ 42 @300; "BOLT" @400, Bolt chip @420; the time @520, Today 08:10 chip @540. The balance and fee fade to 40% @660.
- **M3 Gmail:** the stack gains two receipt tabs behind Netflix's: YouTube (`far`, inset 64) @0 and Spotify (`stack2`, inset 42) @60, each rising 16 px; Netflix's receipt comes forward @120 (28 px). "GH₵ 140.00" marked @360, figure @380, Netflix chip @460; the date marked @560, its chip @580; the card number fades @660.
- **M4 AI sort:** each "Never sent" cross pops from 0.8, @120, 180, 240. "We send" @280; each item @320, 380, 440, its arrow coming from the bottom left (5 px) @340, 400, 460.

**Build notes**
- `components/onboarding.tsx`: `Dealt` is exported and takes `x` and `scale` besides `by`; `useBeat(ms)`; `Mark` (a sun marker behind kept words, or 40% for `dim`); `Message` takes `body` (marked text, `text` stays the read-out) and `whenAt`; `KeepCard` takes `at` for the figure and each chip; `BackCard` takes `at` and `by`; `CardStack` takes `staged`, so a step that stages its own front isn't also dealt as one block.
- Steps: `country.tsx` (the roll, keyed by country, absolute in a masked slot), `permission.tsx` (`SmsRead`, both the Android and iOS branches), `gmail.tsx` (`Tab`), `ai.tsx`.
- **Deviation:** the marker and the 40% fade switch in one step instead of sweeping across, because React Native can't animate the background of words inside a line of text.

**Checked:** `tsc` and `expo lint` clean. End states of all four steps and a country re-pick checked on web at 390 x 844 (the preview pane was throttled, so in-between frames weren't seen). No console errors. Not yet felt on a phone.

## K · Trials, refunds, double charges, search (2026-11-27)

Four features, drawn before building. New row to the right of the Ink rows (x 9000 on, y 25360); dark copies 6600 below.

- **K05r Spending · refund and twice** `p6MF3t` (dark `rPJIg`): a refunded charge stays in its day, the amount struck through in ink-soft, the subtitle "Refunded" in success; it is left out of the day and month totals. The card's label row adds "GH₵ 131 refunded" on the right in hero-soft. The later of two same charges minutes apart says "Twice in 4 min" in danger (the earlier one stays plain). A search button joins share in the nav; the back button gets a 40 px spacer so the title stays centred.
- **K05s Spending · search** `V9dRU` (dark `riK4z`): the nav becomes back plus a search field (surface, focused ink border, clear button). One caption line, "3 payments · GH₵ 392" (refunded ones shown, not counted). Results from every month, grouped by day; no ink card, month chips or category chips while searching.
- **K50r Payment · refunded** `v6vRN` (dark `V2DqVE`): the card's figure is struck through in hero-soft, with a hero-fill chip "Refunded 3:48 pm" under it. "Not refunded" (secondary) sits above "Remove from spending".
- **K50t Payment · charged twice** `HLm8F` (dark `ozPmL`): a group right under the card: "Charged twice?" in danger with a danger-soft copy glyph, "Also GH₵ 42 at 2:20 pm", chevron to the other charge; under it a plain "It's fine" row.
- **K26t Review · free trial** `Dp6yt` (dark `KeWfR`): the trial's Review card. Subtitle "Free trial · then monthly"; the figure is the price after the trial; the sun chip "Free until Thu 4 Dec" is the one attention chip. The evidence is the email's subject from Gmail.
- **K04t Subscription · on trial** `dMMDh` (dark `HV7KP`): sun chip "Free until Thu 4 Dec · in 7 days" in place of "Next"; no Charges section yet; reminder row "Remind me the day before".
- **K01t Home · trial ending** `YDNkH` (dark `KgUXk`): a trial row reads "Free trial" under the name and "Ends tomorrow" (danger at two days or fewer) under the amount.
- **K27t Notifications** `NTAfR` (dark `vlrmF`): "Calm trial ends tomorrow · Then GH₵ 49.99 a month"; "Charged twice at Bolt? · GH₵ 42 at 2:20 pm and 2:24 pm" with the danger-soft glyph.
- **K43t Default reminder · trials** `Wx6FC` (dark `v8bE7`): a last group with one toggle, "The day before a free trial ends" (the `trials` setting).
- **Not drawn:** a trial whose email gives no price (the card's figure reads "Free", the chip "Until Thu 4 Dec"); the search empty state (the existing empty state, "Nothing matches").
- **PNGs:** `design/ink-preview/` (file name = frame id).

## Canvas cleanup (2026-11-27)

Bernard asked to remove the screens no longer needed. Deleted 213 top-level items from subtrack.pen; 171 remain.
- **Mood A and Flat (185):** every numbered 01–35 screen with its variants, light and dark; the 12f–19h Flat set; `_Base Screen`, A · Design System, Mascot States (coin), Widgets & Reminders, App Icon, W1 Website, R1–R4 receipts and the two Receipt export frames.
- **Section labels (6):** the "§ …" headings of the Mood A board.
- **Rejected Ink options (4):** O-B Ink room (splash, welcome), K63-A and K63-C.
- **Old Ink onboarding (18):** K10–K18, light and dark, replaced by O00–O08.
- Backup of the file before the cleanup: `design/subtrack.before-cleanup-2026-11-27.pen`. Frame ids logged in older entries of this brief for those screens no longer exist.

## Canvas arranged in sections (2026-11-27)

Bernard asked to arrange the screens and label each section. Every screen sits in one of ten sections, top to bottom, each headed by a label frame ("§ …": sun #FFD23F fill, radius 28, Geist 64 in #111113, 56 above its first row): Onboarding · Android (y 0), Onboarding · iOS (2591), Home, calendar and insights (4915), Subscriptions and notifications (7593), Add and review (9901), Spending (12209), Settings (14959), Receipts and sharing (17539), Dialogs and toasts (20157), Website (22465).
- In each section the light frames run left to right in number order, and each dark copy sits straight under its light frame (P04 under P03, W03 under W01, W04 under W02). K24 has only a dark frame, so it sits in the dark row with a gap above.
- The new frames sit next to the screen they extend (K01t after K01, K05r and K05s after K05, and so on).
- The "6600 px below" rule for dark copies no longer holds: dark copies are now one row below their light frame. Frame ids are unchanged.

## K · Audit of the new frames (2026-11-27)

Bernard asked for an audit against the UI skills (DESIGN.md, Emil's rules, make-interfaces-feel-better, break-ui, an outside critique). Fixed in light and dark:
- **Rows:** new rows use 36 px tiles (DESIGN.md and the app), not 32. Subtitles say one thing ("Games", "Transport", "Refunded").
- **K05r:** the live TopUp Live row is a different purchase (≈ GH₵ 79), so the frame shows one refunded charge, not a look-alike; today's total is GH₵ 165; the card stat reads "≈ GH₵ 131 refunded" (≈ when it holds a converted amount).
- **K05s:** the field is 52 high, the caret ink (yellow isn't allowed there), the clear button has a 48 tap area. The caption counts what's shown: "3 payments · 1 refunded · ≈ GH₵ 392", aligned with the day labels. Day heads carry no totals while searching (the caption has the one figure).
- **K50t:** "Charged twice?" is ink (the danger-soft tile carries the urgency), "Same amount at 2:20 pm", and the dismissal reads "Both mine".
- **Trials:** 4 Dec 2026 is a Friday: "Free until Fri 4 Dec". K26t subtitle is "Monthly" (the chip already says free), and its chip has no icon, like K04t's. K04t reads "Free until Fri 4 Dec · in 7 days" (the day the trial started), subtitle "Health". K01t's card counts the trial's first charge: "GH₵ 390 still to come".
- **K27t:** the double-charge note ends with when, like the others: "GH₵ 42 at 2:20 and 2:24 pm · 1 h ago".
- **K43t:** the switch has its own group label, "Free trials", and reads "Remind me the day before". It applies at once, like other switches; Save is for the reminder above.
- **DESIGN.md:** added the alert tile under Components, and that a passing state of a screen (search) has no ink card.

Build rules from the audit (not drawn):
- A refund on another day says the day: "Refunded 12 Dec".
- Three or more same charges say the count: "3 times in 8 min" / "Charged 3 times at Bolt?".
- In notifications the place truncates to one line; search rows from another year show the year.
- One result reads "1 payment".

Open, for Bernard:
- Refunds are matched up to 60 days later, so an old month's total can drop when a late refund lands. Partial refunds don't match (the amount must equal the charge).
- K50r's evidence box shows the charge text, not the refund email.
- Older labels carried over from earlier screens are longer than two words ("Remove from spending", "Not a subscription", "I've cancelled this"). The evidence box is a card inside the ink card. Both are older than this work.

### Build notes: trials, refunds, double charges, search (2026-11-28)

Built as drawn and audited; checked in the web preview (light and dark) with test entries, then removed.
- **Spending** (`app/spend/index.tsx`): search and share on the right, a 40 spacer beside back. Refunded charges stay in their day by time, crossed out (`line-through`, inkSoft) with "Refunded" in success; the card's label row adds "≈ GH₵ X refunded" when the month has any. The latest charge of a group says "Twice in 4 min" / "3 times in 8 min" in danger. Search replaces the header with back and the field; the month chips, card, category chips and To sort hide; results come from every month (refunded included, crossed out), grouped by day with the year when it isn't this year, no day totals, at most 150 shown; the caption counts and sums what counts. Android back closes the search first. No animation into search (used often).
- **Payment** (`app/spend/[id].tsx`): refunded: struck figure, a hero-fill chip "Refunded 3:48 pm" (the date when the refund came another day), "Not refunded" (secondary) with a toast and Undo. Charged twice: the alert group under the card, "Charged twice?" / "Charged 3 times?", "Same amount at 2:20 pm" (opens the other charge), "Both mine" / "All mine" with a toast and Undo.
- **Trials:** Review card (`app/review.tsx`) shows "Monthly", the price (or "Free" with "Until Sat 5 Dec" when the email gave none) and the sun chip. Plan page (`app/sub/[id].tsx`): category only, "Free until Fri 4 Dec · in 7 days", no Charges section until the first charge, and the reminder row reads "Remind me the day before" and opens Default reminder when trial reminders are on. Home rows (`components/sub-row.tsx`): "Free trial", "Ends tomorrow" (danger at two days or fewer). Default reminder (`app/settings/reminder.tsx`): the "Free trials" switch, applied at once.
- **Notifications:** the double charge uses the alert tile (new `alert` badge tone), one note per group on its latest charge, times joined ("2:20 and 2:24 pm").
- **Found while building:** texts without a transaction number were keyed by day, place and amount, so two same charges on one day became one entry (the second was never counted). They're now keyed with the message time too (`idFor`), old entries still match (`legacyId`, also for removed payments), and `dedupe` keeps two texts at different times apart. Receipts from mail keep the old key.

## K · Cut list: worth a look, and what cancelling saves (2026-11-28)

From the Dribbble study (Subly's "what if I cancel", overlap and price-rise insights). Bernard picked it first. Logic in `app/src/domain/cut-list.ts` (tested); not built into screens yet.
- **K03c Insights · worth a look** `t3GFo5` (dark `N7fhGn`, at y 6290 because the light frame is 1175 tall): a "Worth a look" section between the ink card and "Where it goes", replacing the lone price-rise row. One group, rows by biggest saving first: an overlap ("3 streaming plans", "Keep one, save up to GH₵ 2,868 a year", two stacked 26 px logos in the 36 slot), a price rise ("Netflix went up 17%", "GH₵ 120 to GH₵ 140 since August"), a plan gone quiet ("Bodyworx Gym", "No charge since September"). Each opens its sheet or plan. No section when there's nothing to say.
- **K03d Overlap sheet** `xQID9` (dark `gFyyA`): over Insights. "3 streaming plans" with "a year" on the right, one success line "Keep one, save up to GH₵ 2,868 a year", then the plans with their source and yearly cost, each opening its plan page.
- **K04c Subscription · if you cancel** `w6n4v` (dark `jNWWk`): a group above "I've cancelled this": "If you cancel" with "GH₵ 840 a year" in success; and, when the plan overlaps others, "2 more streaming plans · Netflix and Showmax", opening the overlap sheet.
- **Rules:** overlaps count only streaming, music, cloud storage and AI and work tools (two internet plans are a phone bundle and broadband, not one too many). "Keep one" saves everything but the cheapest. A plan is quiet after two cycles with no charge, only when it was read from texts or mail.

### Cut list build notes (2026-11-28)

Built as drawn: `app/(tabs)/insights.tsx` (Worth a look, in Subscriptions scope; it replaces the lone price-rise row), `app/overlap/[category].tsx` (the sheet, a route opened as a bottom sheet; a plan in it opens with `router.replace` after the sheet slides away) and `app/sub/[id].tsx` (If you cancel, and the "N more … plans" row). Checked in the web preview.
- **Deviation:** in AI and work only the chat assistants overlap (ChatGPT, Claude, Perplexity, Gemini): the sample data showed "6 AI and work tools" lumping Figma, Notion and Canva, which do different jobs. The row reads "2 AI assistants".
- The overlap row's two logos are the two dearest plans in the group; the savings figure assumes you keep the cheapest.

## K25 Rescan audit, and a mobile direction to compare (2026-11-28)

**Rescan audit** (mobile-app-ui-design skill against the built screen and K25): the done state carried things that no longer say anything. Drawn as K25r `Jjqyx` (dark `euGWd`) and K25n `J98OVy` (dark `Q3txQ`):
- The progress bar stays full and yellow after the read is done: progress only matters while it runs. Cut when done.
- "Done" on the card repeats what the figure and the button already say. Cut.
- "412 texts read · charges updated" and "Since 1 Nov" were two meta lines; now one label, "412 texts since 1 Nov". "Charges updated" said nothing a person acts on.
- Every found row opened Review, the same as the button: one action, not three. Rows are plain.
- "Review 2 new" repeated the figure and broke the two-word rule: "Review".
- Nothing new but cards waiting (K25n): "Nothing new" with the sun chip "3 waiting" and "Review".

**Mobile direction** (Bernard: "most of the screens are being treated as though it was a web desktop layout instead of a modern clean mobile layout"). New section "§ Mobile direction" at y 30200, each beside the current frame:
- M01 Home `GxVRX` next to "Now · K01 Home" `PfQG8`; M25 Rescan `qbqVz` next to "Now · K25 Rescan" `L7t8Tl`.
- What changes: large left-aligned titles (34 bold) in place of the centred 17 px bar title; plain 24 px icons, no grey circles; lists sit on the page edge to edge (no white boxes on grey); rows 76 high with 48 px logos, 17 px names and amounts, 15 px detail, the amount on the name's line; the ink card 16 from the edge, radius 28, a 56 px figure; quick rows (to review, safe to spend) as plain rows; the main action a 56 high pill.
- Not decided: whether the whole app moves this way. Nothing is built.

## M · Mobile redesign, main screens (2026-11-28)

Bernard: "Redesign every screen", then "use inspiration you got for the design" and, for Rescan, "i dont like the current rescan screen design get inspiration". Drawn in a new area at y 30200, "§ M · Mobile · main screens". Nothing built.
- **M01 Home** `l0OHGp`: large title and a bell; the ink card with the month and two pills ("12 plans", sun "GH₵ 340 to come", from SubPilot's status pills); "This week", a 7-day strip with the plans' logos under their days and today in ink (Keitoto's bill calendar); two tiles, "Safe to spend" and "Could save" (Asib's and Subly's KPI tiles); "New to review" as a plain row; "Coming up" edge to edge, 76 high rows, 48 px logos, name and amount on one line.
- **M03 Insights** `a1OkjS`: title with a "Subscriptions" scope pill; full-width pill segmented; the ink card with the year bars; four tiles (Plans, Average plan, Due this week, Could save in success), from Subly; "Worth a look" with tags on each row ("Overlap", "Price up", "Quiet"), from Subly's insight tags; "Where it goes" edge to edge.
- **M05 Spending** `Rccc8`: plain back, search and share; large title; month pills; the ink card carries the month pulse, a bar per day, today in sun, days ahead faint (Purrweb's Spending Pulse); category tiles; plain "Payments to sort"; day groups edge to edge with refunded and twice states.
- **M04 Subscription** `ftM9C`: a centred ink card (72 px logo, name, "GH₵ 70 a month", the rise, the sun "Next" pill), then action rows with glyph tiles (Reminder, If you cancel, 2 more streaming plans), the charges list, and "I've cancelled this" as a pill (the subscription detail pinned on Pinterest).
- **M25 Rescan** reading `Nds09`, found `alqa8`, nothing new `fDP4l`: the Stack mascot in the middle (searching, celebrate, sleepy), finds float in as small cards with a sun "New" tag (Snip's onboarding), one line of result, a 56 pill "Review" and "Later"/"Done". More than three finds: three cards and a "+N" card. Replaces K25r/K25n.
- **Restyled, to finish** (mechanical pass, not hand-tuned yet): M07 Home empty, M08 Safe card states, M30 Safe to spend, M31 Payday, M02 Calendar.
- Common rules for the rest: 34 bold left titles, plain 24 px icons, lists edge to edge, rows 64 to 80 high, 48 px logos, 17/15 type, ink card 16 from the edge with radius 28, pills 36, buttons 56 pills.

## M · Mobile redesign, every screen (2026-11-28)

Bernard: "Carry it on". Every current screen now has a mobile version, light and dark (61 each), in sections "§ M · Mobile · home, calendar, plans", "add and review", "spending", "settings", "onboarding", and "§ M · Mobile · dark" below (same layout, 11294 lower).
- Hand-drawn from the references: M01 Home, M03 Insights, M05 Spending, M04 Subscription, M25 Rescan (reading, found, nothing new).
- Restyled from the K frames with one transform, then checked by eye: large left titles, plain bar icons, 17/15 type, 48 px logos, 56 pill buttons, 36 chips, 44 segmented, ink cards radius 28.
- Correction: a first pass ran list rows to the edge of their group (no inner padding). Bernard: "the rows dont have horrizontal padding", "the older rows had better horizontal padding". Rows have 16 inner padding again inside rounded white groups. The hand-drawn main screens still run their lists edge to edge on the page with 20 padding: open, see below.
- Fixed by hand: Review's "1 of 5" back to a small counter; Details' amount 44 so it clears "GH₵"; the refunded strike sized to its figure.
- Open: whether the main screens' lists also become rounded white groups like the rest. Superseded K frames stay until the M set is built.
- Rules: `app/DESIGN.md` › Mobile layout.
- Decided (Bernard: "Rounded everywhere"): the main screens' lists are rounded white groups too (Home's Coming up and New to review, Insights' Worth a look and Where it goes, Spending's days and Payments to sort, the plan page's actions and charges). Their dark copies were redone: M01 `Nvqwv`, M03 `N58cXU`, M05 `E1Yuu`, M04 `EWUqj`.
- **MO05b Gmail failed** redone (Bernard: "needs redesign") `esAO1`, dark `zZz59`: same family as Rescan. The sad Stack in the middle with the Gmail account floating above it as a card tagged "Not connected" (danger-soft), then centred "Gmail didn’t connect", one line of why ("Google closed before it finished."), and "Try again" / "Skip Gmail". (A "Payment texts are still on" pill was drawn, then cut: Bernard, "not needed there".) It replaces the left-aligned title under a centred mascot.
- **M21 Pick service** redone (Bernard: "needs redesign") `Owy9h`, dark `KJkYO`: an app-icon grid in place of boxed tiles. Plain close icon, large title, a pill search on `fill`, category pills, four columns of 60 px logos (radius 17) with the name under each and no box; the picked one gets a 2.5 px ink ring and a small ink check badge; "Add your own" as a one-row group; the "Next" pill at the bottom.
- **Pick service search** (Bernard: "the search mechanism and ux needs work"). Today: a plain substring match on the name, the chips swap for "N matches", the grid just shrinks, and with no match the only way on is the bottom button turning into Add "…"; a picked service and a typed name fight over that button. Drawn:
  - **M21s searching** `ZdbT6` (dark `Wwm9Y`): tapping the field moves it to the top with "Cancel"; the title, chips and grid give way to results as rows: "Best match", then "Also", the matched letters in bold and the rest soft, the category under each, "Tracked" on plans you have. The last row is always "Add “…” as a new service". Tapping a result goes straight on to Details (no Next).
  - **M21n no match** `tQjix` (dark `Lb9V7`): "Add “Kwesi Gym”" first, then "Did you mean" with the closest plans.
  - **Matching to build:** ranked (whole name, then start of a word, then inside), aliases ("yt", "amazon prime", "gpt", "apple tv"), category words ("music" lists music plans), one-letter typos for words of four or more letters. The search key picks the best match.
- **M44 Country** redone (Bernard: "needs redesign, the flags are important") `JPDVS`, dark `ezHLH`: real flags (from the `country-flag-icons` package, MIT; PNGs in `design/flags/` made with qlmanage from its 1x1 SVGs), never emoji flags. 36 px circles with the logo line, name and "currency · mark" under it, grouped "Your phone" (the region's country, ticked), "Reads payment texts", "Everywhere else"; a pill search. MO03 onboarding Country uses the same flags (`qqgpe`, dark `JfghQ`). The app's `COUNTRIES` list still carries emoji flags; the build swaps them for the images.

## Receipts: Till roll only (2026-11-28)

Bernard: "we dont need two forms of receipts keep the till roll". Statement is gone from the app: the Settings › Receipt style row and its screen (K63), the `receiptStyle` pref, the Statement branch of every receipt (day slip, month spending, category spending, one subscription, the summary), and the Statement page geometry in K64 pages. Every receipt is a till roll; Paper / Ink stays. An old saved `receiptStyle` in someone's prefs is ignored. `design/receipts/SPEC.md` updated. In subtrack.pen (Bernard: "Yes, delete them"): deleted K63 Receipt style, K63-B Page, M63 Receipt style (each light and dark) and K64b Long receipt · Statement; the "Receipt style" row is gone from K06 and M06 Settings (light and dark); the K62 and M62 share sheets now preview the Till roll summary (`design/receipts/till-roll-summary.png`, exported from K63 before it went) in place of the Statement. Then the website too (Bernard: "Yes, drop it"): the site's receipt printer prints only the Till roll; the Till roll / Statement switch, the Statement face and their CSS and JS are gone (`site/public/index.html`, `app.js`, `styles.css`), and "Print again" still replays. Deployed to subtrack.bernardyamoah.com (pages only; the APK and latest.json unchanged). The switch is gone from W01, W02, P01 and P02 in subtrack.pen.

## Toast: Sileo, ported to the app (2026-11-28)

Bernard: "the toast should feel and behave exactly as https://sileo.aaryan.design/". The old toast (a bottom drawer pill with a check or bin badge) is replaced by a React Native port of Sileo built from its source: same sizes, spring, timings, states, colours and swipe. Board "M61 Toast · Sileo · mobile" (`XD6XQ`) shows the collapsed pill, the open toast with Undo, each state, and light and dark; new variables `k-toast` (#1A1A1A / #F2F2F2) and `k-toast-soft`. It sits at the top centre now, not above the tab bar. Departures: concave fillets instead of Sileo's gooey SVG filter, and a crossfade instead of a blur when one toast replaces another. Rules: `app/DESIGN.md` › Toast.

## M · Mobile redesign built into the app (2026-11-28)

Bernard: "Build it". The mobile layout is in the app (not shipped yet; nothing committed).
- **Shared:** large left titles through `ScreenHeader`, plain bar icons, the 17/15/13 type scale with 22 bold section headings, 16 gutters, ink cards radius 28 and padding 24, 36 chips and pills, 44 segmented, 56 pill buttons, 64 to 76 rows with 44 tiles and 48 logos, rounded groups. Every settings sub-screen gets it through `SettingsScreen`.
- **Built to their frames:** M01 Home (week strip, Safe to spend and Could save tiles, review row), M03 Insights (scope pill beside the title, four tiles, tagged Worth a look rows), M05 Spending (month pulse on the card, category tiles, day headings), M04 Subscription (centred plan card, action rows, charges group, pill cancel), M25 Rescan (mascot stage with finds floating in, "Later" keeps them for Review), MO05b Gmail failed, M21 Pick service with the new search, M44 and MO03 Country with real flags.
- **Pick service search** (`domain/service-search.ts`, tested): ranked whole name, start, alias, word start, inside, category word, one-letter typos; "Did you mean" by word when nothing matches; the search key takes the best match; results open Details directly.
- **Kept from before, not in the frames:** Home's hide-amounts eye beside the bell (the only place it lives); "If you cancel" on the plan page has no chevron (it opens nothing).
- **Dropped with the frames:** Home's Share pill and progress bar (share is on Spending and the plan page); the Insights card foot line on Subscriptions.
- **Not yet checked:** on the phone, and the gate's break-ui, web-design-guidelines and design-critique passes. Onboarding steps, Review and Sort decks, and sheets keep their own headers.

## Type back to the old sizes (2026-11-28)

On the phone (1.0.29, 363 dp wide) Bernard: "the fonts seem larger in the new design". Asked: one step smaller, the old sizes, or keep. Bernard: "Old sizes". The layout stays new; the text goes back to body 15, captions 13, small labels 11, section headings 17 bold, titles 28 bold, figures 40. All 124 M frames were set the same way first (56/52/48 to 40, 40 to 32, 34 to 28, 24 to 20, 22 and 20 to 17, 17 and 16 to 15, 15 to 13, 13 and 12 to 11), then `Text`, `CountUp` and the screens' own sizes.

## Receipts: paper only (2026-11-28)

Bernard: "you didnt remove the paper selector on the share sheet". The Paper / Ink choice is gone from the share sheet and from Settings › Export, and the Ink look with it: every receipt is the till roll on white paper. Deleted the 18 "Paper row" nodes from the share sheet frames in subtrack.pen (K62, K65, P03, P04, P06, P07, I08, M62, light and dark); the Export frames never had it.

## Home counts spending (2026-11-28)

Bernard: "on the homepage it only show data on the subscriptions, and disregards the expenses". Drawn as M01s Home · with spending (`THzXK`, dark `hAoz5`), then built (Bernard: "Build it"): the ink card is "Spent this month", every payment in the log; plans become a pill ("GH₵ 1,719 on plans") beside the sun "to come" one; "Latest payments" (the last three, category and day, "See all" opens Spending) sits under Coming up. With nothing logged yet the card stays on the plans' month. Home's empty mascot now shows only when there are no plans and no payments; with payments and no plans the plans parts hide. Without a balance from texts, the Safe to spend tile shows "Spent today" instead.

## Promos read as payments (2026-11-28)

Bernard: "the parser picks up promotional message and thinks its a transaction". With his OK the phone's 7,710 texts were read over adb into the scratchpad (deleted after) and run through the parser: 1,030 payments, two of them ads, both Stanbic Visa World Cup texts ("spend GHS 6,000 … for a chance to win", "stand the chance to win"). The promo guard now also knows "win", "a chance to win" and "stand the chance"; a wallet text with an amount but no shop is named after the wallet only when it reads as a receipt (an ID, a balance, "successful"). All texts again: 1,028 payments, the two ads gone, nothing else lost. Spending store v4 reads the year once more so the two already saved drop out. Tests use the two ads with the name taken out.

## Accounts in Safe to spend (2026-11-28)

Bernard: "add a way to remove accounts to spend, or edit balance in accounts". Drawn as M30 (rows open their account; a left-out one stays, faded, "Left out", out of the total) and M30a Account (light `LmY91`/`wlXjM`, dark `wo1tk`/`iqdnw`), then built (Bernard: "Build it"). The Account sheet (`app/safe/account.tsx`, from a row on Safe to spend) holds the balance, which you can type over (kept as "Set by you" until a newer text from that account reports one), and "Count in Safe to spend". The last counted account can't be left out (a warning toast says one has to count). Left-out accounts live in the spending store (`leftOut`); typed balances are `manual` balances.

## Toast: a bottom snackbar, not Sileo (2026-11-28)

On the phone Bernard: "i dont think the sileo toast is not the right fit for this". Asked what should replace it (a bottom ink snackbar, a plain top pill, or no toasts); Bernard: "Bottom snackbar". Drawn as M61 Snackbar (Home above the tab bar `lwMHX`, Spending with a two-line message `IghqN`, Account sheet with the last account `KKOxp`; dark `P4KZx0`, `awaTD`), then built (Bernard: "Build it").
- A dark ink pill along the bottom, the width of the tab bar row, 12 above the tab bar or the home bar; message on the left, Undo in sun on the right. No icon, no state colours, no morph.
- Rises 16 px in over 300 ms, leaves in 200 ms; stays 4 s (6 s with Undo); a finger holds it; swipe down puts it away.
- The Account sheet's "One account has to count" is a caption under its switch now: a snackbar there sat on the Save button and read as a second button.
- `showToast(message, { tone, undo })` callers are unchanged; Sileo's `toast.success/error/...` API is gone. Pencil variable `k-snack` (#151517 / #2C2C31). The Sileo board `XD6XQ` and the older bottom pill `rNJNW` are marked "replaced".

## MoMo "OVA" payments named (2026-11-28)

Bernard: "check the OVA texts are they receipts?" Read over adb (copy deleted after): 106 MobileMoney texts say "OVA", MTN's word for the account on the other side. The 68 "Payment for GHS… to … OVA" are real payments (transaction id, fee, balance) and were already counted, under poor names; the 38 "Payment received … from … OVA" are money in and stay out. Bernard: "Fix it".
- "to OVA for Payswitch instore service" (57): "Payswitch In-store" (the text hides the shop; a Payswitch receipt still names it when one comes).
- "to TekPay OVA.Current Balance" (10): "Tekpay"; "to Broadband Bundle OVA.Current Balance" (1): "Broadband Bundle".
- A name no longer runs into "Current Balance" when the text has no space after the full stop, which also fixed "Blupay Africa", "Quickpay Push" and "MTN Bundle".
- Spending store v5 reads the year once more; a re-read now gives saved entries the better name, unless you edited the entry, it belongs to a plan, or the new name is a gateway's and the old one isn't (a shop's receipt named it). On all 7,778 texts: 1,028 payments before and after, only names changed.


## Aave redesign, all screens (2026-12-11)

Bernard: "i want redesign and scrap of the old designs from teh pen.dev file. i want a fresh look and feel of the subtrack app ... we are going to use the aave design system", then "redesign the layouts too". His picks: Aave's violet as the one accent, keep Geist, light and full dark mode, all screens in one go. Old app frames deleted. The file before the redesign is `design/subtrack.before-aave-2026-12-10.pen`, and the website frames are kept on the "Website (old)" page.
- New page "App · Aave": rows A (Home, notifications, Safe to spend, payday), B (Calendar, Insights), C (subscription), D (add, scan, rescan, review), E (spending), F (settings), G (onboarding G01–G10). Dark copies sit 7000 to the right ("· Dark").
- Layout language: dark band hero with one figure, then rails, agendas and tiles. Review and Sort are one card at a time.
- Splash, after "splash screen needs a redesign. also we dont have the logo in there" and "what of the old logo": the old Stack mark (violet bar) and the wordmark on the lavender wash. Welcome shows the mark top left.
- Clash flagged and not yet settled: earlier notes say Bernard turned down violet accents. He picked Aave violet here. The accent is one token, `a-violet`.
- Not built in the app yet.
