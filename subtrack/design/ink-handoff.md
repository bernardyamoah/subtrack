# Ink card redesign: handoff notes (21 Nov 2026)

Written by a second session that received the same redesign request. Bernard chose
the session that drew K01–K06 to own the redesign, so this file hands over what the
second session found. Nothing here was applied: no Pencil writes, no code changes.

Contents:

1. Fixes for the six drawn screens
2. Token contrast, with values that pass
3. Screen inventory for all 46 routes (what each screen shows today)
4. Component and token audit (for the build step)

Sections 3 and 4 are reports from read-only subagents. Their counts come from regex
and were not spot-checked. Sections 1 and 2 were checked directly: section 1 against
the PNGs in `ink-preview/`, section 2 by computing WCAG contrast ratios.

## 1. Fixes for the six drawn screens

The direction holds: one ink card, yellow rationed, one typeface, grouped lists.
These are the gaps between the frames and the app as it works today. The first
session's pitch said routes, layout and copy stay, so most of these are omissions.

| Frame | Problem | Fix |
| --- | --- | --- |
| K03 Insights `V2A0Er` | The "+17%" chip sits on top of the detail text "GH₵ 120 to GH₵ 140 since September". | Let the text wrap, or move the chip under the title. |
| K03 Insights `V2A0Er` | Year shows twelve month bars. The app's Year range shows years ("2024 / 2025 / 2026 so far"), six periods per range. | Match the app's periods, or note the change as a decision. |
| K06 Settings `OOQ5J` | The ink card "3 sources · All on" is filler. Settings has no figure or object, and DESIGN.md gives the card to "the number or object the screen is about". The green dot adds a colour. | Drop the card. Settings can be the one screen without one. |
| K06 Settings `OOQ5J` | Rows missing: "Use AI" (toggle) and "Categories" (value "17"). Theme lost its inline Auto / Light / Dark control. Row names changed ("Payment texts", "Gmail", "Payment notifications", "Default reminder", "Export my data", "Wipe data"). | Restore the rows and the inline theme control. Keep the app's names unless Bernard wants new copy. |
| K05 Spending `X2lXGj` | Not drawn: the month chips (last five months), the "N payments to sort" row, the "in fees" link, the "on subscriptions" pill. | Add them back. Fees and to-sort are the only ways into those pages from here. |
| K05 Spending `X2lXGj` | Category chips read as filters ("All" selected). In the app each chip opens that category's page and shows its amount. | Draw them as links with amounts, or note the change as a decision. |
| K01 Home `Y9SlMK` | Safe to spend is folded into the hero as "Safe today". Nothing opens `/safe`, and its states have no home: over today's share, "Set your payday", no balance read yet. | Give it its own tap target and draw the three states. |
| K01 Home `Y9SlMK` | The hero label is "Spent this month". In the app the hero is this month's subscription total ("This month") with "still to come". | Confirm which number the hero carries. |
| K01 Home `Y9SlMK` | "Wed · in 4 days" is red. The app turns the due label red at two days or fewer. | Keep the two-day rule. |
| K02 Calendar `kL8jp` | Not drawn: the Month / List view toggle, the category filter (Subscriptions mode), the Today button, the paid / to-come line. | Add them, or list them as cut. |
| K02 Calendar `kL8jp` | Days show brand-coloured dots. The app shows logos and, for payment-only days, a short amount. Dots cannot tell two blue brands apart. | Decide with Bernard: dots are cleaner, logos carry more. |
| K04 Subscription `WrF4y` | Reminder is drawn as a toggle. In the app it is a row ("Remind me 2 days before") that opens the Reminder sheet. | Draw it as a row with a chevron. |
| K04 Subscription `WrF4y` | The price-rise state ("Up 17% since Aug") is not drawn. | Add it as a `danger` caption or chip on the ink card. |
| All | Header icon buttons are 40 px (DESIGN.md `IconButton`). The app uses 48 today and Android's minimum target is 48dp. | Keep 48, or keep 40 visually with a 48 hit area. Change "Minimum touch target: 44" to 48 in DESIGN.md. |

## 2. Token contrast

Ratios are WCAG 2 contrast, computed from the hex values in DESIGN.md. Body text
needs 4.5:1.

| Pair (light mode) | Ratio | Result |
| --- | --- | --- |
| `inkSoft` `#6E6E73` on `surface` | 5.07 | Pass |
| `inkSoft` on `canvas` | 4.52 | Pass, barely |
| `inkSoft` on `fill` (chips, segmented track) | 4.17 | Fail |
| `inkFaint` `#A1A1A6` on `surface` | 2.57 | Fail for text |
| `inkFaint` on `canvas` | 2.29 | Fail for text |
| `danger` `#D93D42` on `surface` | 4.47 | Fail |
| `danger` on `canvas` | 3.99 | Fail |
| `danger` on `dangerSoft` | 3.80 | Fail |
| `success` `#1F8A55` on `surface` | 4.35 | Fail |
| `success` on `successSoft` | 3.81 | Fail |

Dark mode passes everywhere except `inkFaint` `#6E6E73` (3.49 on `surface`, 3.80 on
`canvas`). On the ink card, `heroSoft` passes (7.09 on `hero`, 5.86 and 5.40 on
`heroFill`).

Values that pass, found by darkening the current colour until every background
clears 4.5:1:

| Token (light) | Now | Passing value | Ratios (surface / canvas / tint or fill) |
| --- | --- | --- | --- |
| `danger` | `#D93D42` | `#C3373B` | 5.34 / 4.77 / 4.54 |
| `success` | `#1F8A55` | `#1C7C4C` | 5.20 / 4.64 / 4.55 |
| `inkSoft` | `#6E6E73` | `#68686D` | 5.54 / 4.94 / 4.56 |

`inkFaint` should stay as it is and lose "captions" from its use in DESIGN.md:
placeholders and disabled text only. A caption that must be read uses `inkSoft`.

The ui-ux-pro-max checklist for native app UI is at
`~/.claude/skills/ui-ux-pro-max/references/pro-rules.md`. Run it before the build
is called done.

`pick-ui-library` is not installed on this machine. BRIEF.md records its earlier
verdict for this app: zustand is the only curated pick that fits React Native.

## 3. Screen inventory (what each screen shows today)

### 3a. Tabs, subscription, review, add, notifications, reminder

Source: the route files and `src/components` as they stand. The store starts empty, so the example values below come from `src/data/mock.ts`, with today taken as Tue 3 Nov 2026. Amounts display as "GH₵ 1,863", and as "GH₵ ••••" when amounts are hidden. Under GH₵100, pesewas show only when the amount has them.

Notes that apply to every screen:
- Screens sit on a paper background.
- Text uses Nunito (display) and DM Sans.
- Status badges use the accent colours: sun yellow, mint, tomato, grape, sky.
- The tab screens are padded at the bottom so the floating bar never covers content.

#### 1. Bottom bar (`(tabs)/_layout.tsx` and `tab-bar.tsx`)
1. Floating capsule pinned to the bottom of all four tabs. It is 64 tall and fully rounded, with a surface fill, an ink outline and a hard offset shadow. It sits 16 from each side and above the safe area. It is not shown on pushed pages, sheets or modals.
2. The capsule holds four tabs, in order:
   - "Home", with a house icon.
   - "Calendar", with a calendar icon.
   - "Insights", with a bar-chart icon.
   - "Settings", with a gear icon.
3. Each tab is an icon (22) over a 10pt label. The icon is outline when idle and filled when active.
4. The active tab has a soft pill behind it (tinted paper2 with a thin outline). The pill slides between tabs and stretches as it goes. Tab pages switch instantly.
5. At the right end, inside the capsule, is a round 48 button. It is sun yellow with a dark outline and a "+" icon (accessibility label "Add"). It opens the Add sheet.
6. First run redirects to onboarding before the tabs show.

#### 2. Home (`(tabs)/index.tsx`)
1. Route: tab, index. It is a scrolling page with no header bar.
2. Top row:
   - Left, two lines: a small soft line that is "Good morning", "Good afternoon" or "Good evening" by time of day, and "November" in a 22pt heading.
   - Right, two 48 round paper2 buttons.
   - The first is an eye icon that toggles "Hide amounts" / "Show amounts". It shows the toast "Amounts hidden" or "Amounts showing".
   - The second is a bell icon, with a tomato dot when there are unread notifications. It opens Notifications.
3. Hero card, with a sun-yellow fill, 178 tall, tilted -2 degrees:
   - A dark outline and a 4px hard shadow.
   - Label "This month".
   - Count-up total "GH₵ 1,863" (40pt).
   - A black pill reading "GH₵ 1,268 still to come" in sun yellow. A charge due today counts as already paid.
   - When the home currency is GHS, three tilted cedi notes tuck behind the right edge: GH₵50 brown, GH₵20 lilac and GH₵10 green. Other currencies show a plain card.
4. "To review" strip, shown only when something is pending:
   - A rounded paper2 row with a sun count badge (for example "3"), the text "To review" and a chevron.
   - It opens Review.
5. Safe-to-spend card, a paper2 row with the following content:
   - A mint 36 tile with a wallet icon.
   - Label "Safe to spend today".
   - A value such as "GH₵ 85" followed by a soft "of GH₵ 140".
   - On the right, "12 days" over "to payday".
   - A chevron, and a thin 8 tall progress bar of what today has used (ink fill).
   - It opens `/safe`.
6. Safe-card states:
   - Over the day's share: label "Over today’s share", the value in tomato, and the bar in tomato.
   - No payday set: the value reads "Set your payday", with no right block or bar, and the card opens `/safe/payday`.
   - No balance read from texts yet: the card is replaced by a spending card. That card has a mint wallet tile, "Spent in November", "GH₵ X in all" and an optional sun chip "N to sort". It opens Insights on All spending. It renders nothing if there are no expenses.
7. Section "Coming up", with a "History" link and chevron at the right. History opens the subscriptions category in spend.
8. Rows (`SubRow`), up to 6, ordered by next charge:
   - Leading brand logo (46).
   - Title is the name. Subtitle is "Monthly · MTN MoMo".
   - Trailing amount, with a due label under it ("Today", "Tomorrow", "Thu · in 2 days", "Tue 10 Nov"). The due label is tomato when 2 days or fewer away.
9. The first row is filled with the brand colour (Boomplay navy) with white text and a yellow due label. The rest are flat, divided by hairlines. Example rows:
   - "Boomplay Premium", "Monthly · MTN MoMo", "GH₵ 25", "Today".
   - "Netflix", "Monthly · Ecobank card", "GH₵ 140", "Thu · in 2 days".
   - "YouTube Premium", "GH₵ 75", "Mon · in 6 days".
   - "Telecel Broadband", "GH₵ 250", "Tue 10 Nov".
   - "Spotify", "GH₵ 59", "Thu 12 Nov".
   - "iCloud+ 50GB", "GH₵ 15", "Sat 14 Nov".
   - Tapping a row opens the subscription detail page.
10. Primary action: none inline. The "+" in the bar is the add action.
11. States:
    - Nothing tracked: the empty state replaces everything under the top row. It shows a large "wave" coin, the title "Nothing on repeat… yet", a pinned button "Scan my texts", and a quiet text link "Add manually".
    - Hidden amounts: every figure becomes "••••".
    - The review strip, the safe card and the cedi notes are each conditional, as above.

#### 3. Calendar (`(tabs)/calendar.tsx`)
1. Route: tab, with no header bar.
2. Title: "November" in 28pt. The year is added ("November 2027") when browsing a different year. Under it is a soft summary line.
3. Summary line by mode:
   - All: "GH₵ 1,863 · 13 charges" (a "· N payments" part is added if there are logged payments).
   - Subscriptions: "13 charges · GH₵ 1,863".
   - Spending: "N payments · GH₵ …".
4. Segmented control, full width: "All | Subscriptions | Spending".
5. In Subscriptions mode only, a thin 4 tall progress line sits under the segmented control. It is mint, showing paid so far against the month's total (GH₵ 595 paid, GH₵ 1,268 to come).
6. Toolbar row:
   - Left: a two-icon toggle for month view (calendar icon) and list view (list icon).
   - In Subscriptions mode, a filter chip showing "All" (or the chosen category). It opens a "Show" menu.
   - Right: a pill holding a "‹" button, a "Today" button, and a "›" button. "Today" shows only when you are not on today.
7. Filter menu: bottom drawer titled "Show". Rows have a radio icon and these labels: "All", "Streaming", "Music", "Work & AI", "Bills & data", "Health", "Cloud", "Other". The selected row has a filled check circle.
8. Month view, a surface card with outline and shadow:
   - Weekday header "M T W T F S S" (Monday first). November 2026 starts on Sunday, so the first row has six blanks.
   - Day cells are 52 tall, with the number on top. A day with charges shows up to two overlapping 20px brand logos, plus a "+N" dark bubble if there are more.
   - A day with only payments shows a short amount such as "₵40".
   - The cell tint deepens with the day's total: under GH₵100, GH₵100 to 300, over GH₵300. Day 1 totals GH₵570 (DStv and MTN), so it gets the darkest tint with dark text.
   - Today has an ink ring. The selected day has an outline and a hard shadow. Past days have dimmer numbers.
   - Swiping sideways changes the month, and the grid slides in the direction of travel.
9. Day panel under the grid, with a heading such as "Tue 3 Nov":
   - A sub-line: "1 charge", "N payments", "paid" for past days, "A free day" if empty, or "No payments" in Spending mode.
   - The day's total at the right, as a heading ("GH₵ 25").
   - Then `SubRow`s for that day (Boomplay Premium, "Monthly · MTN MoMo", "GH₵ 25", "Today").
   - If there are payments, a "SPENT" label and a list of payment rows.
   - On a free, non-past day, a pill "＋ Add" at the right of the header opens `/new/brand` with that date.
10. When the selected day is free and there is a later charge, a "NEXT UP" label appears under the day panel. A paper2 card shows the brand logo, the name, "Thu 5 Nov · Ecobank card", "GH₵ 140", and "In 2 days" / "Tomorrow" / "Today". Tapping it jumps to that day.
11. Payment row (`ExpenseRow`): a category icon or brand logo, a name title, a subtitle of "Category · Paid from · note", and a trailing amount over a time such as "4:12 pm".
12. List view replaces the grid and day panel. It is grouped by week with a soft label such as "1–8 NOV", with the week's total at the right.
    - Each charge row has a date column ("5" over "Thu", or "Paid" for past days) and a card with a 36 logo, name, source label and amount.
    - Past rows are at 60% opacity. Payments appear below in a paper2 list.
    - An empty list says "Nothing this month." (or "Nothing in this category this month.").
13. Primary action: none. Rows open the subscription detail page.
14. Nothing tracked and no payments: the title shows the month, then a "sleepy" coin with "A quiet month", a pinned button "Add a subscription" and a text link "Log a payment".

#### 4. Insights (`(tabs)/insights.tsx`)
1. Route: tab, with no header bar.
2. Top row: the title "Insights" at the left, and a small segmented control "Week | Month | Year" at the right (default Year). The control is hidden when there is nothing to show.
3. A second full-width segmented control, "Subscriptions | All spending", appears only if spending is logged. Home's spending card opens the tab on "All spending".
4. Subscriptions scope, big card: grape purple, outlined, with a shadow.
   - Label "This year" ("This week" or "This month" for the other ranges).
   - Count-up total, for example "GH₵ 23,676" (monthly plus yearly plans, 1,973 a month, times 12).
   - A bar chart of six periods on white translucent bars: weeks labelled "27/9" … "Now", months "Jun … Nov", or years "2024 / 2025 / 2026 so far".
   - Tapping or dragging selects a bar. The selected bar turns sun yellow with a floating amount tip, and a dotted average line crosses the chart.
5. Section "Where it goes": a paper2 card with a donut chart.
   - The centre shows "₵1,973" over "a month". Tapping a slice shows its percentage and name instead.
   - Beside the donut is a legend: colour swatch, name, short amount. Streaming ₵834, Internet ₵400, AI & work ₵370, Health ₵270, Music ₵84, Cloud ₵15.
6. Price-rise card, shown only if a tracked plan's charge has gone up:
   - A tomato-soft card with a logo (42).
   - Title "Netflix went up 17%".
   - Detail "GH₵ 120 → GH₵ 140 since August".
   - A tomato starburst sticker reading "+17%" overlaps the top-right corner. Tapping opens the subscription.
   - The percentage, amounts and month here are illustrative. The mock data has no charge history, so the real values depend on scanned charges.
7. All spending scope:
   - The same purple card, with the label "Spent this year", "Spent this month" or "Spent this week", plus its bars.
   - "Where it goes": the top four categories plus "Everything else", with the centre label "this year" / "this month" / "this week".
   - A category-rise card, for example "Groceries is up 24%", with detail "GH₵ 620 so far, GH₵ 500 in all of October".
   - A "N payments to sort" row, with a sun badge showing the count.
   - A heading "Latest payments" with a "See all" link. Below it is a paper2 list of 4 payment rows, each subtitled "Category · Tue 3 Nov".
8. Primary action: none. A "See all" link opens the full spending list.
9. States:
   - No subscriptions in the Subscriptions scope: a "searching" coin with "Nothing to chart yet" and a pinned button "Add a subscription" (opens the Add sheet).
   - Switching scope crossfades the content, and totals count up to their new values.

#### 5. Settings (`(tabs)/settings.tsx`)
1. Route: tab. The title is "Settings" (28pt). There is no header control.
2. Four groups, each with a small spaced label and a rounded paper2 box of rows. A row is a leading 20 icon, a bold label, a soft value or a control at the right, and a chevron when it opens a page.
3. SOURCES:
   - "Payment texts" (message icon), value "On".
   - "Gmail" (envelope icon), value "Connect". It reads "Sign in" if an account is signed out, "N accounts" for several, or "On".
   - "Payment notifications" (bell icon with badge), value "On" or "Off".
4. REMINDERS:
   - "Default reminder" (bell icon), value "2 days · 8 am".
5. APP:
   - "Theme", with a compact dark three-way control "Auto | Light | Dark" at the right and no chevron.
   - "Use AI", with a toggle at the right (off by default).
   - "Categories", value "17".
   - "Currency", value "🇬🇭 ₵", with " (converted)" appended if shown in another currency.
   - "Export my data".
6. DATA:
   - "Wipe data" (trash icon).
7. Footer: a centred soft line "subtrack 1.0.15 (16)". After an over-the-air update it adds " · 3f2a1c". The text can be selected.
8. Primary action: none. Rows push sub-screens, and the toggle and theme control change in place. The "Default reminder" row opens a bottom-sheet screen.
9. States: none beyond the values above. Hidden amounts has no effect here.

#### 6. Subscription detail (`sub/[id].tsx`)
1. Route: pushed page with no tab bar. The top of the screen is filled with the brand colour (Netflix red, Boomplay navy). A paper sheet with rounded top corners (30) holds the rest.
2. Header (on the brand colour):
   - A white 48 round back button (arrow) goes back.
   - A white 48 round "…" button ("More options") opens the menu.
3. Under the header on the brand colour:
   - The 52 logo with a white outline, next to the name in 28pt white ("Netflix").
   - A big white price "GH₵ 140" (48pt) with "/ month" beside it ("/ week" or "/ year" for other cycles).
   - A sun-yellow chip "Next: Thu · in 2 days", with a calendar icon.
   - A white chip "Up 17% since Aug", in tomato with a trend icon. It shows only if the price has risen.
4. Three stat tiles in a row (paper2): "₵560" "paid so far", "4×" "charges", "Aug '26" "since". The values are illustrative. A plan added today shows "₵0", "0×" and "Nov '26".
5. Section "Charges": a paper2 list of up to 6 rows, newest first.
   - Row: "5 Nov" with the source label "Ecobank card" under it, and the amount "GH₵ 140" at the right.
   - A small tomato-soft chip such as "+₵20" appears next to the date if that charge rose.
   - If no charges yet, a soft line reads "No charges yet. The first one is due thu · in 2 days." The due text is lowercased.
6. Reminder row: a paper2 card with a bell icon, "Remind me 2 days before" and a chevron. It reads "Reminder off" when off. It opens the Reminder sheet.
7. Primary action: none loud. At the bottom is one quiet pill button, paper2 with a tomato scissors icon, labelled "I've cancelled this". It opens the confirm drawer.
8. Menu drawer, titled with the plan name ("Netflix"):
   - "Edit details".
   - "Reminder".
   - "Delete" (tomato, separated).
9. Confirm drawer "Delete Netflix?":
   - Body: "This only removes it from subtrack, not from the service."
   - Buttons "Keep" and "Delete" (tomato).
   - After confirming, a toast "Netflix deleted" with Undo.
10. Confirm drawer "Cancelled Netflix?":
    - Body: "Cancel it with Netflix first."
    - A change row "Monthly total → −GH₵ 140".
    - Buttons "Keep" and "Mark cancelled" (tomato). Confirming goes to the Cancelled screen.
11. Missing plan: a "sad" coin with "This subscription is gone" and a pinned button "Back to Home".

#### 7. Cancelled (`cancelled/[id].tsx`)
1. Route: full-screen celebration. It fades in, the back swipe is disabled, and the whole screen is mint green. It has no header and no tab bar.
2. Header controls: none.
3. Sections top to bottom:
   - A large "celebrate" coin that pops in, with confetti.
   - The one loud figure, a counting-up yearly saving in 64pt dark: "GH₵ 1,680", with "back in your pocket every year" under it. For Netflix at GH₵140 a month, 140 × 12 = 1,680. A weekly plan multiplies by 52 and a yearly plan by 1.
   - A white receipt card, tilted -2 degrees, with an outline and hard shadow. It shows a 40 logo, the name "Netflix", the line "GH₵ 140 / month", and a white tomato-outlined "CANCELLED" stamp that slams on after the card lands.
4. Primary action: "Done", a dark pill pinned at the bottom (goes back). Secondary: a text link "Undo" below it, which restores the plan and returns to its detail page.
5. States:
   - The plan is removed from the list as the screen opens.
   - With reduced motion, the confetti is replaced by five still confetti pieces, and the number and card appear without animation.
   - If the plan is not found, the screen renders nothing.

#### 8. Review (`review.tsx`)
1. Route: full-screen modal. It has no tab bar.
2. Header, a three-part row:
   - Left, a 48 round close "✕", which goes back.
   - Centre, a dark pill "3 to review" in sun yellow.
   - Right, a 48 round undo arrow ("Undo"), dimmed until a decision has been made.
3. Heading "Is this a subscription?" (title size).
4. Card stack, centred:
   - Up to 2 cards peek behind, set back and tilted.
   - The top card is 412 tall, surface fill, thick outline and a hard shadow.
   - Card top is a 120 tall band in the brand colour, with the 46 logo at the left and a sun chip with a sparkle icon at the right. The chip reads "Very likely" or "Likely". The name sits at the bottom in white, for example "Spotify".
   - Card body: a big "GH₵ 59" (38pt) with "/ month" next to it. Below that is a row of three pills such as "Seen 4×", "Thu 12 Nov" and "Ecobank" (the source with " card" and "MTN " removed).
   - At the bottom is a paper2 "speech bubble" with a small line "From ECOBANK · 12 Oct" and the SMS text of the matching message.
   - The card name, amount and source above are illustrative. There is no pending sample data.
5. Swiping right shows a green "KEEP" stamp tilted on the card's left. Swiping left shows a tomato "NOPE" stamp on the right. A commit needs more than 110px of drag or a flick.
6. Three round action buttons at the bottom:
   - Left, 72, tomato with a white-on-dark "✕" ("Not a subscription").
   - Centre, 54, surface with a pencil ("Edit details"), which opens details prefilled from the card.
   - Right, 72, mint with a check ("Keep").
7. Primary action: Keep (swipe right) is the main action. The other two are secondary.
8. All caught up state, shown when the queue is empty:
   - A "celebrate" coin and the title "All caught up".
   - A summary line "Kept 2 · dismissed 1 · +₵209 a month". With nothing reviewed it reads "Nothing to review."
   - If something was kept, a surface list of up to 3 rows: logo, name, "Monthly · MTN MoMo", amount. A soft line "and N more" follows if there are more than 3.
   - Below the list is a line such as "GH₵ 2,072 a month now".
   - Header: only the close "✕", plus Undo if a decision has been made.
   - Pinned button "Done".
   - Each decision gives a haptic.

#### 9. Add sheet (`add.tsx`)
1. Route: bottom sheet over the current tab, opened by the "+" button. It has a dim scrim and a drag handle. Tapping the scrim, or dragging the sheet down, closes it. It fits its content.
2. Header: the sheet title "Add". There is no other control.
3. One section: four tall card rows, each a surface card with outline and shadow. A row has a 50 rounded coloured tile with an icon, a bold label and a chevron.
   - "Log a payment", a grape tile with a banknote icon. Opens `/spend/log`.
   - "Add a subscription", a sun tile with a pencil icon. Opens `/new/brand`.
   - "From a receipt", a sky tile with a document-scan icon. Opens `/new/scan`.
   - "Rescan my texts", a mint tile with a refresh icon. Opens `/new/rescan`.
4. Primary action: none. Each row is a choice. The sheet slides away first, then the chosen flow replaces it.
5. States: none.

#### 10. Notifications (`notifications.tsx`)
1. Route: pushed page with no tab bar.
2. Header, a three-part row:
   - Left, a 48 round back arrow.
   - Centre, the title "Notifications".
   - Right, a text link "Mark all read". It is dimmed when nothing is unread.
3. The feed is built from app data. Two groups, "TODAY" and "EARLIER", each with a small spaced label. A group is hidden if it has no items.
4. Row, a card with a thin outline (a thick outline with a surface fill when unread, no fill when read):
   - Leading, either a 40 brand logo or a 40 tile with an icon (sun, tomato or mint).
   - Title (up to 2 lines) with a small time at the right, and a soft detail line under it.
   - A tomato dot at the far right when unread.
   - Tapping marks it read and opens the target.
5. Example rows for today (Tue 3 Nov):
   - TODAY: "Boomplay Premium renews today", "GH₵ 25 from MTN MoMo", "8:00".
   - TODAY: "Netflix renews in 2 days", "GH₵ 140 from Ecobank card", "8:00".
   - TODAY, only if there are pending items: a sun inbox tile, "3 new to review", "Spotify, Netflix and Canva look like subscriptions.", "7:40". This row sits second in the list.
   - EARLIER: a tomato up-trend tile, "Netflix went up 17%", "GH₵ 120 → GH₵ 140 since August", with the date as its time.
   - EARLIER: a mint check tile, "Scan finished", "14 subscriptions · GH₵ 1,973 a month", "1 Nov".
   - Charge reminders cover plans due within 2 days. The review row and the price-rise and scan rows appear only when those events exist. Their names and dates here are illustrative.
6. Primary action: none. "Mark all read" is the only header action.
7. Empty state: a "sleepy" coin with "All quiet", and no button.

#### 11. Reminder (`reminder/[id].tsx`)
1. Route: tall bottom sheet (88% of screen height), opened from the detail page's reminder row or menu. It has a scrim and a drag handle. A missing plan renders nothing.
2. Header: the sheet title "Reminder". There is no other control.
3. Live preview card (dark panel, rounded):
   - A centred date label such as "Tue 3 Nov", or "No reminder" when off.
   - A fake lock-screen notification: a cream card with the app icon, "subtrack" and the time "8:00 am" at the top.
   - Headline "Netflix renews in 2 days", or "Netflix renews today" for "On the day".
   - Detail "GH₵ 140 from Ecobank card on Thu 5 Nov", and the brand logo (36) at the right.
   - The card is at 35% opacity when the reminder is off, and the preview redraws as options change.
4. Toggle row: a surface card, "Remind me" with a toggle at the right.
5. Section "HOW EARLY": a scrolling row of chips: "On the day", "1 day", "2 days", "3 days", "1 week". The selected chip is sun yellow with a dark outline.
   - If the lead time has already passed for this cycle, a tomato note reads "Starts from the next charge."
6. Section "WHAT TIME": chips with an icon and a time:
   - "Morning · 8:00 am", with a sunrise icon.
   - "Midday · 12:00", with a sun icon.
   - "Evening · 6:00 pm", with a moon icon.
7. Toggle row "Again on the day", with a bell-waves icon and a toggle. It shows only when "How early" is more than 0 days.
8. Both sections are at 40% opacity and not tappable while "Remind me" is off.
9. Primary action: "Save reminder", a sun pill pinned at the sheet bottom. It saves, closes the sheet, and shows the toast "Reminder set for Netflix" (or "Reminder off for Netflix") with Undo. If the reminder is on, it also asks for notification permission.
10. Secondary actions: none. Dismiss by scrim tap or dragging down, which discards unsaved changes.

#### Shared components used most
- `Screen`: scrolling tab page on paper, padded for the status bar and the floating bar. Used by Calendar, Insights and Settings.
- `TabBar`: the floating capsule with the "+" button.
- `PressCard`: the pressable surface used by cards, buttons and icon buttons.
- `Text`: the typography wrapper (variants title, heading, name, label, detail, body, display).
- `Button`: the pill primary action (sun, or dark tone). Used in empty states, Done, and Save reminder.
- `IconButton`: the 48 round icon button used for Back, Close and Undo.
- `BrandIcon`: the rounded brand logo tile, with a yellow initial tile for brands that have no artwork.
- `SubRow`: the subscription list row (logo, name, "Cycle · source", amount, due label). Used on Home and Calendar.
- `ExpenseRow`: the payment list row. Used on Calendar and in Insights, All spending.
- `EmptyState`: the coin, title and pinned button, with an optional quiet link. Used by Home, Calendar, Insights and Notifications.
- `Mascot`: the coin character, in states wave, sleepy, searching, sad and celebrate.
- `Segmented`: the sliding-pill segmented control. Used for Calendar's mode, Insights' range and scope, and Settings' theme.
- `Sheet`: the bottom sheet, which is the basis of `Menu` and `Dialog`. Used by Add and Reminder.
- `Menu` and `Dialog`: the bottom drawer for more options and the confirm drawer (Keep / confirm, tomato when destructive). Used on the detail page and the Calendar filter.
- `Group` and `Row` (in `settings-list`): the Settings grouped rows.
- `Toggle`: the switch used in Settings and Reminder.
- `ChipRow`: the scrolling row of option chips, used in Reminder.
- `CountUp`: the big counting-up figure. Used on Home's hero and Insights' card.
- `SpendBars` and `CategoryDonut`: the Insights charts.
- `Burst`: the tomato starburst sticker for price rises.
- `SafeCard` and `SpendingCard`: the Home daily-number cards.
- `toast` (`showToast`): the dark toast, with an optional Undo.

### 3b. Onboarding and the add flows

Inventory of the 16 onboarding and manual-add screens. Money shows as "GH₵ 140" with no decimals on whole amounts, because the home currency is the cedi.

#### ONBOARDING FLOW

**`onboarding/_layout.tsx`**
- Stack with the "push" transition on a paper background. No header of its own; each screen draws its own.
- Order: Welcome (`index`), then Country, then SMS permission, then Gmail, then Use AI, then Scanning, then Results.
- A step already done is skipped. SMS is skipped if READ_SMS is already granted or the country has no texts. Gmail is skipped if an account is already signed in. AI is skipped if `aiSortOk` is already on.
- Step labels, with the country step counted first: all four steps shows "Step 1 of 4" through "Step 4 of 4". Country without texts gives "Step 1 of 3".
- Branch screens carry no step label: `gmail-failed`, `sms-denied`, `scanning`, `results`, and the Welcome screen.
- If nothing is connected after the last step, onboarding ends and goes to Home (`/(tabs)`) with no scan.

**`index.tsx` (Welcome, with Splash on top)**
1. Full-screen root of the onboarding stack. First screen of the flow. Next is Country.
2. No header, no back, no step.
3. Splash overlay, about 1.1s, then it fades out:
   - Full-bleed sun-yellow background.
   - Logo coin, 120px, tilts to -6 degrees as it pops in.
   - Wordmark "subtrack", 52px.
   - Tagline "every cedi that leaves on repeat".
4. Welcome body, top to bottom:
   - Illustration, "detect" art, vertically centred:
     - SMS bubble, tilted -1.5 degrees. Sender "Ecobank", text "Your card ending 4471 was debited GHS 140.00 at NETFLIX.COM."
     - A round sun-yellow disc with a down arrow.
     - A Netflix subscription row: logo, "Netflix", "Monthly · Ecobank card", "GH₵ 140", due label "Thu 5 Nov" (relative to today, so it may read "Tomorrow" or "in N days").
   - Title: "Every cedi that leaves, found for you."
5. Primary action: "Get started", pinned at the bottom under the title. No secondary action.
6. States: none beyond the splash.

**`country.tsx` (Country step)**
1. Pushed page. Comes after Welcome, goes to SMS permission or Gmail or AI or Scanning.
2. Header: back chevron (goes back) on the left. Right: "Step 1 of 4" (or "of 3" if the country has no texts).
3. Sections:
   - Hero: tilted sun-yellow badge with a globe icon.
   - Title: "Where do you pay from?" on two lines.
   - Country row, a tappable card:
     - Leading: flag emoji 28px.
     - Title: "Ghana".
     - Subtitle: "GH₵ · Ghana cedi".
     - Trailing: underlined "Change". Tapping the card opens `/settings/country` (a separate screen) and the choice comes back here.
     - Default country comes from the phone's region.
   - Mint box "What works here", four lines with check or minus icons:
     - "Payment texts from MoMo and banks" (Ghana). Other countries read "Payment texts from your banks".
     - "Alerts from MoMo and bank apps" (Ghana). Other countries read "Alerts from your bank apps".
     - "Gmail receipts".
     - "Anything you add yourself".
   - A country without texts shows "Payment texts aren’t read here yet" with a minus icon, dimmed. The same applies to "Bank app alerts aren’t read here yet".
4. Primary: "Continue", pinned to the bottom. No secondary.
5. States:
   - Country without texts or alerts: dimmed minus lines, the SMS step is dropped, and the step total drops by one.
   - Setup re-run with data already kept: the home currency stays and the new one is shown converted.

**`ai.tsx` (Use AI)**
1. Pushed page. Last setup step, goes to Scanning. Only shown if AI is not already on.
2. Back chevron. Right: "Step 4 of 4" (it varies with skipped steps).
3. Sections:
   - Hero: tilted grape-purple badge with sparkles.
   - Title: "Let AI sort your payments?" on two lines.
   - Mint box titled "We send", three check lines:
     - "Shop names and email subjects".
     - "How often you pay, roughly".
     - "Notes you type when paying".
4. Primary: "Use AI", pinned to the bottom. Secondary: text link "Not now", centred under the button. Both go to the next step.
5. States: none.

**`permission.tsx` (SMS permission)**
1. Pushed page. Comes after Country, goes to Gmail or AI or Scanning. On a denial it goes to `sms-denied`.
2. Back chevron. Right: "Step 2 of 4".
3. Sections:
   - Hero: tilted sun-yellow badge with a lock and shield.
   - Title: "Here’s exactly what we read." on two lines.
   - Mint box "We read", three check lines:
     - "Alerts from MoMo, Telecel Cash, AT Money".
     - "Payment alerts from your banks".
     - "Just the amount, shop and date".
     - Under the lines, a wrapping row of 24px sender logos: MTN MoMo, Telecel Cash, AT Money, Ecobank, GCB, Stanbic, Absa, Fidelity, CalBank.
4. Primary: "Allow SMS access", pinned to the bottom. It shows the Android system prompt for READ_SMS and RECEIVE_SMS together. Secondary: link "Skip SMS".
5. States: denied goes to `sms-denied`. On web, it continues with the sample inbox.

**`gmail.tsx` (Gmail explainer)**
1. Pushed page. Comes after SMS, goes to AI or Scanning. On failure it goes to `gmail-failed`.
2. Back chevron. Right: "Step 3 of 4".
3. Sections:
   - Hero: tilted sun-yellow badge with an envelope.
   - Title: "Here’s what we read in Gmail." on two lines.
   - Mint box "We read", three check lines:
     - "Receipts from shops and apps".
     - "Renewal and billing emails".
     - "Just the amount, shop and date".
     - Under the lines, 24px logos: Netflix, Spotify, YouTube, Google One, ChatGPT, Notion, Duolingo, Canva, DStv.
4. Primary: "Continue with Google". Secondary: link "Skip Gmail".
5. States:
   - Connecting: the button reads "Connecting…" and is disabled.
   - Cancelled in the Google sheet: stays on this screen.
   - Failed: goes to `gmail-failed`.

**`gmail-failed.tsx`**
1. Pushed page after a failed Gmail connect. No step label. Retry success or skip replaces this screen with the next step.
2. Back chevron only.
3. Sections:
   - Hero: tilted tomato-red badge with a white envelope-crossed icon.
   - Title: "Gmail didn’t connect." on two lines.
   - Conditional green pill with an SMS icon, "Payment texts are still on". It shows only if SMS was connected.
4. Primary: "Try again". Secondary: link "Continue without Gmail".
5. States: while connecting, the button reads "Connecting…" and is disabled.

**`sms-denied.tsx`**
1. Pushed page after the SMS permission is denied. No step label.
2. Back chevron (goes back to the welcome if there is nothing to pop). No title in the header.
3. Sections:
   - Tilted tomato-red badge with a muted-speech icon.
   - Title: "No SMS access — no problem."
   - Two selectable action rows (ChoiceRow, kind "action"):
     - Row 1: sun-yellow 48px tile with a bell icon. Title "Read payment notifications". Subtitle "Use app alerts instead". This opens the Android notification-access settings.
     - Row 2: light-blue tile with a pencil icon. Title "Add manually". Subtitle "Type them in". This finishes onboarding and goes to Home.
4. No bottom button. A small underlined link "Allow it in Settings", centred near the bottom, opens the Android app settings.
5. States: returning from Android Settings with SMS allowed or notification access on continues automatically to the next step (Android only).

**`scanning.tsx`**
1. Full-screen replace. Comes after the last setup step. Goes to Results automatically. No back, no header controls.
2. Phase A, "texts" reading:
   - Dark full-screen "Reading" screen: the searching mascot (large), title "Reading your texts".
   - For texts there is no count and no bar.
   - If Gmail is connected, phase B follows.
3. Phase B, "Gmail" reading:
   - Same dark screen, title "Reading your Gmail".
   - A progress bar. Before a count arrives, a short bar slides along the track and the line reads "Asking Gmail for your receipts…".
   - Then "142 of 300 emails", plus a line "3 receipts so far" or "No receipts yet".
4. Phase C, "Sorter" (paper background):
   - Top row: label "Reading your texts" or "Reading your texts and Gmail", then "Done" when finished. On the right, a small mascot: searching, then celebrating.
   - Big count, 112px: "0", "1", "2"… with the word "found" beside it. The number rolls up from below.
   - Stack of found cards, newest on top. Each card has a logo, the name, the cycle ("Monthly"), and the amount. Examples:
     - Netflix, Monthly, GH₵ 140.
     - Spotify, Monthly, GH₵ 59.
     - ChatGPT Plus, Monthly, GH₵ 260.
   - Bottom: a sun-yellow progress bar. Under it, on the left, "240 of 480 texts · 12 emails". On the right, a lock icon and "On this phone".
5. No actions. After the "Done" state holds about 0.9s, it moves on automatically.
6. States:
   - Phase A, B and C are described above.
   - Done: "Done" label with the celebrating mascot.
   - Haptic tap per find. A success haptic on done.

**`results.tsx`**
1. Full-screen replace after Scanning. Ends with Home. Optionally pushes `/review` on top if some repeats need checking.
2. No header controls. Sun-yellow full-screen background.
3. Sections, found variant:
   - Label "We found" and a big figure, "12 subscriptions" (or "4 to check" if only review items).
   - Dark pill: "GH₵ 1,853" in yellow plus "every month".
   - 2-column grid of stack tiles, with 3 overlapping tilted logos at the top, a category dot, the title, and a line "3 subs · GH₵ 600". The four stack titles:
     - "Streaming".
     - "Internet & data".
     - "AI & work".
     - "Health, music & more".
   - A line "N more need(s) a quick look" if there are review items.
   - A white strip: wallet icon, "Plus 22 other payments", "Sorted into your spending, 5 to check". It shows only if there are other payments.
4. Primary: "See my subscriptions", or "Review them now" if there are review items. Dark button, pinned to the bottom.
5. Empty variant, shown when nothing is found and nothing is waiting (`?empty=1` forces it in dev):
   - Paper background, large searching mascot.
   - Title "No subscriptions found yet".
   - Label "ADD ONE IN A TAP" over chips with logos: Netflix, Spotify, YouTube Premium, ChatGPT, iCloud, DStv. A chip adds that brand through `/new/details`.
   - Primary: "Add one yourself", which opens `/new/brand`.
   - Link: "Allow access to texts".

#### NEW (manual add) FLOW

**`new/_layout.tsx`**
- Stack. Push transition on a paper background. `scan` uses a fade over a dark `#0E0D0C` background.
- Flows:
  - Manual: Brand picker, then Details, then the new subscription's page `/sub/[id]`.
  - Receipt: Scan, then Receipt, then `/sub/[id]`, with Details as an edit detour.
- `rescan` is the Home rescan flow.

**`new/brand.tsx` (step 1 of 2)**
1. Pushed page. Goes to `/new/details`.
2. Header: close "x" on the left (goes back). Right: "Step 1 of 2".
3. Sections:
   - Title: "What do you pay for?".
   - Search field, a pill: magnifier icon, placeholder "Search 50 services".
   - Filter chips, one scrolling row. Single choice, the selected chip is dark with yellow text:
     - "Popular worldwide".
     - "Streaming".
     - "Music".
     - "Work & AI".
     - "Cloud".
     - "Health & life".
     - "Bills & data".
     - "Gaming & social".
     - "Africa & local".
   - While a query is typed, the chips are replaced by "3 matches".
   - Logo grid, 4 columns. Each cell has a 64px logo and the name. A selected logo gets a yellow check badge and a lift shadow. If already tracked, a "tracked" caption sits under it.
4. Primary, pinned to the bottom, label depends on state:
   - Nothing chosen, no query: "Pick a service". It does nothing.
   - A logo selected: "Next: price & date".
   - A query typed with no selection: `Add “Showmax”`.
5. States: the grid crossfades when the filter or query changes. No empty-results state is coded: with no matches the grid is blank.

**`new/details.tsx`**
1. Pushed page. Also used for fixing a detection from Review, and for editing a tracked subscription (`subId`). Ends by dismissing to `/sub/[id]`.
2. Header: back chevron on the left. Centre title "Details", or "Edit details" when reviewing or editing. No step indicator.
3. Sections, top to bottom:
   - Identity row: a 60px logo (or a yellow tile with the first letter for a custom name), the label "Name", and a big name input with the placeholder "e.g. Showmax". Example value "Netflix".
   - "AMOUNT": a field showing "GH₵" and a big number input, placeholder "0.00".
   - "REPEATS": a three-way segmented control. "Weekly", "Monthly" (default), "Yearly".
   - "NEXT CHARGE": a date field with a left chevron (a day earlier), a calendar icon with a date like "Thu, 5 Nov 2026" (a day later on the right). Default is today plus 30 days. Tapping the date opens a calendar drawer.
   - "PAID FROM": chips with logos. "MoMo" (default), "Ecobank", "Telecel", "GCB", "Stanbic".
   - "CATEGORY": chips. "Streaming", "Music", "Work", "Internet", "Health", "Cloud", "Other".
   - Review only: a grey chat bubble, "Detected from Ecobank" plus the original text.
   - New only: a "Remind me" card with a bell icon, "Remind me", "2 days before it renews", and a toggle (default on).
4. Primary, pinned to the bottom: `Add Netflix` for a new one (just "Save" with no name). "Save changes" when reviewing or editing.
5. States:
   - Errors appear on Save:
     - Amount: "Enter an amount above GH₵ 0".
     - Name: "Give it a name".
   - Confirm dialog:
     - New: title `Add Netflix?`. Lists Name, Amount ("GH₵ 140 / month"), Next charge, Paid from. Buttons "Not yet" and "Add".
     - Edit or review: title "Save changes?". Lists only the changed fields, with before and after. Buttons "Not yet" and "Save". If nothing changed, the body says "Nothing has changed.".
   - Toasts after saving, with Undo: `Netflix added`, `Netflix saved`, or "Details updated".

**`new/receipt.tsx` ("Check what we found")**
1. Pushed page after Scan. Its "Add" button opens a confirm dialog.
2. Header: back chevron. Centre title "Check what we found".
3. Sections:
   - Source card: a small receipt thumbnail, "Duolingo receipt · 14 Oct", a shield icon with "Read on device", and an underlined "Change" that returns to Scan.
   - Result card, Duolingo green:
     - Logo and "Duolingo".
     - Plan line "Super Duolingo · Individual".
     - Price "GH₵ 85" with "/ month".
     - White chips: "Next: Sat 14 Nov", "Remind 2 days before".
   - Evidence list, four tappable rows. Each has a status dot (green check = sure, yellow "?" = check, red = missing), a key label, a value, and a pencil icon:
     - "Service", "Duolingo".
     - "Amount", "GH₵ 85".
     - "Repeats", "Monthly".
     - "Paid from", "Ecobank •• 4471", with a bank logo and a yellow "Check this" tag.
   - A missing value reads "Not found, tap to add". A row opens `/new/details` with the values filled.
4. Primary: "Add Duolingo", or "Fill in the details" if the parse failed.
5. States: confirm dialog `Add Duolingo?` with a list of the found fields, "Not yet" and "Add". After it, a toast "Duolingo added" with Undo.

**`new/rescan.tsx` ("Rescan texts")**
1. Pushed from Home, replaced with Review.
2. Header: back chevron, centre title "Rescan texts".
3. Phases:
   - Reading:
     - Yellow card with "Reading your texts…".
     - Two grey skeleton rows.
   - Finder (after reading):
     - Yellow summary card:
       - Small line "Since 12 Oct · 482 messages" (or "Last 12 months · …").
       - Big title "2 new found", counting up.
       - Dark progress bar.
       - Optional dark pill "3 waiting in Review".
       - Line "14 tracked, up to date" or "charges updated".
     - Label "NEW", then cards: a logo, the name "Audiomack", the subtitle "Monthly · MTN MoMo", the amount "GH₵ 20", and a red "New". A new card arrives about every 0.7s; a skeleton row shows while scanning.
4. Primary, pinned to the bottom, changes with state:
   - While scanning: "Scanning…" (the button does nothing).
   - When done and found: "Review 2 new".
   - If some are only waiting: "Review 3 waiting".
   - Otherwise "Done".
5. States:
   - Nothing new: title "Nothing new".
   - "No repeats yet" variant, shown if nothing is tracked, waiting or found: the card line reads "Last 12 months · N messages". The primary becomes "Add a subscription" (opens `/new/brand`). A text link "Senders we read" sits below it.
   - Web preview adds two fake new charges (Audiomack and Google One).

**`new/scan.tsx` ("Scan a receipt")**
1. Full-screen push, fade transition, dark. Goes to Receipt.
2. Header over the camera:
   - Close "x" circle on the left (goes back).
   - Title "Scan a receipt" in the middle.
   - Flash toggle on the right, a bolt icon (slashed when off).
3. Layers:
   - Camera viewfinder, full-bleed. Without a camera (web, or permission denied) it shows a tilted sample Duolingo receipt on a dark brown card instead (lines such as "Total charged GHS 85.00", "Card Visa •• 4471", "Next billing 14 Nov 2026").
   - Four yellow corner brackets framing the receipt area.
   - After about 1.2s, a yellow pill at the top: sparkle icon and "GH₵ 85 · monthly".
   - Bottom stack:
     - Status pill with a green dot: "Hold steady", then "Got it. Tap to capture".
     - Mode switch, a two-segment pill: "Camera" (selected, white) and "Screenshot". Tapping "Screenshot" opens the photo picker.
     - Bottom row: a gallery tile on the left, which opens the photo picker. A big round shutter (white ring, yellow centre) in the middle, which captures and goes to Receipt. An empty spacer on the right.
4. No separate primary button.
5. States: permission is asked on open. Without camera access the sample receipt shows.

#### Shared components used most
- `SetupScreen`: setup step shell with back, step label, hero, title, content, pinned primary and optional secondary link. Used by Country, AI, Gmail, Gmail failed, SMS permission.
- `StepBadge`: the 64px tilted square icon badge at the top of setup steps and `sms-denied`.
- `ReadBox`: tinted box with a title and check lines ("We read", "We send"), optional logo row.
- `Button`: the primary action everywhere. Tones used: default yellow and "dark".
- `IconButton`: back and close controls.
- `BrandIcon`: logos for services, banks and senders.
- `ChoiceRow`: rows on `sms-denied`.
- `ChipRow`: scrolling chip rows for filters, "Paid from" and category.
- `Segmented`: the Weekly, Monthly, Yearly switch.
- `Dialog`: the confirm sheet on Details and Receipt.
- `DateDrawer`: calendar drawer on Details.
- `Toggle`: the "Remind me" switch.
- `Mascot`: Scanning, Results empty state, Reading screen.
- `ReadingScreen`: the dark "Reading…" screen.
- `SubRow`: the Netflix row on Welcome.
- `SmsBubble`: the SMS bubble on Welcome.
- `PressCard`: tappable cards in Rescan.
- `Text`: all text.

Files read: everything under `/Users/bernard/Documents/New project 2/subtrack/app/src/app/onboarding/` and `/Users/bernard/Documents/New project 2/subtrack/app/src/app/new/`, plus `src/data/onboarding.ts`, `src/domain/onboarding-flow.ts`, `src/data/sample-receipt.ts`, and the shared components named above.

### 3c. Settings, spending and safe to spend

#### Content inventory: settings, spend and safe screens

Currency shorthand used below. `cedi()` prints "GH₵ 186". `cediShort()` prints "₵186".

All amounts follow the "Show amounts in" currency setting. When amounts are hidden, they are masked as "₵••••".

Sample payments come from `src/data/sample-sms.ts`: SHOPRITE ACCRA MALL ₵186, BOLT ₵42, KOFI MENSAH ₵900 (fee ₵2.50), ECG PREPAID ₵300, CHURCH OF PENTECOST ₵200, and so on.

Screens that use `SettingsScreen` share one frame (see the end).

#### settings/country.tsx
1. Pushed page. Opened from Settings > Currency ("Country" row, `from: settings`), and from onboarding. The same file serves `pick=currency`, opened from the "Show in" row.
2. Header: back chevron, then the title "Country" (or "Show amounts in" in currency mode), then an empty 48px spacer.
3. Sections:
   - Search field: a full-width pill, 52px high, with a magnifier icon. Placeholder "Search countries" or "Search currencies".
   - Group "COUNTRIES" (or "CURRENCIES"): a list of rows.
     - Country row: flag emoji (22px) on the left, name ("Ghana", "Nigeria", "United Kingdom", "Côte d'Ivoire"), then the currency short mark on the right ("₵", "₦", "KSh", "£", "$", "€", "CFA", "R", "₹"). There are 18 countries.
     - Currency row: short mark as text on the left ("₵", "$", "£", "€", "₦", "KSh", "R", "CFA", "A$"), name ("Ghana cedi", "US dollar", "Pound sterling", "Euro"), and the ISO code on the right ("GHS", "USD"). There are 11 currencies.
     - The selected row has a dark filled circle with a sun-yellow checkmark, labelled "Selected". Other rows have a blank trailing slot.
4. No primary button. Tapping a row selects it.
   - Country mode: saves and goes back.
   - Currency mode: shows a toast, "Showing amounts in US dollar", and returns to Settings.
5. States:
   - The search filters by name or code. There is no empty-result copy.
   - Toast "No rate for that currency yet" when a currency has no exchange rate.

#### settings/currency.tsx
1. Bottom sheet over Settings (transparent modal). Title "Currency".
2. Header: sheet grabber and title only. There is no back button. Drag down or tap the scrim to close.
3. Sections:
   - Group "HOME" with two chevron rows.
     - "Country": flag 🇬🇭 on the left, value "Ghana" on the right.
     - "Show in": a 40x28 grey chip showing "₵", value "Ghana cedi".
   - Group "OTHER CURRENCIES":
     - Info row: trend-line icon, label "$1 = GH₵ 12.40" (the euro is used instead when the dollar is home), value "Today". The value is "Yours" when you have set a manual rate. The label is "No rate yet" if no rate exists.
     - Input row: label "Use my own rate", then a right-aligned decimal field, 120px wide. Placeholder "₵ per $1".
4. No footer button. Changes apply immediately.
   - Leaving the rate field sets it and shows the toast "Using GH₵ 12.40 per $1".
   - An empty or zero rate shows "Back to today's rate".
5. States: "Today", "Yours" and "No rate yet" variants on the rate row. There are no dialogs.

#### settings/export.tsx
1. Pushed page. Title "Export my data".
2. Header: back, title, spacer.
3. Sections:
   - Segmented tab control: two pills, "Subscriptions" and "Spending". The active one is dark with sun-yellow text.
   - Month chips: shown only on the Spending tab, and only when there is more than one month with spending. Chips such as "Nov", "Oct", "Sep", with the active one dark.
   - Preview (this is exactly what gets saved):
     - Subscriptions tab, default: a yellow sticker receipt. It shows the month ("November 2026"), "14 subscriptions" and the month's total loud, with the note "a month · GH₵ x a year". The table columns are "PLAN" and "₵ A MONTH". Each row has a brand logo, a name ("Canva Pro" with a small "yearly" tag), a dotted leader and an amount. The footer reads "subtrack · Printed 21 Nov 2026".
     - Subscriptions tab, "One for each subscription" on: a single-plan receipt preview. It has a brand logo, name, fields "AMOUNT" ("GH₵ 420 / month"), "NEXT CHARGE" ("Tue, 1 Dec"), "TRACKING SINCE" and "PAID SO FAR".
     - Spending tab: a paper till-roll receipt. Header: logo, "subtrack", "NOVEMBER 2026 · 15 PAYMENTS", "Printed …". Then "ITEM" and the currency mark, and day blocks such as "SAT 1 NOV" with a subtotal. Lines show a name ("Bolt") and an amount, with a meta line "8:20 AM · TRANSPORT · MTN MOMO". Then "BY CATEGORY" with colour dots, and "TOTAL SPENT" large. The last line is "15 PAYMENTS · MTN MOMO, CASH".
   - Group "OPTIONS":
     - Subscriptions tab only: "One for each subscription", a toggle row with a stacked-squares icon.
     - "Spreadsheet (CSV)": a chevron-less row with a table icon. It shares or downloads a CSV.
4. Primary action: pinned at the bottom, "Save receipt image". It reads "Save 14 receipts" when the one-each toggle is on, and "Making it…" while busy. It is hidden when the current tab is empty.
5. States:
   - Nothing at all to export: a sleepy mascot with the title "Nothing to export yet". No button.
   - An empty tab shows "No subscriptions yet" or "No spending yet" (sleepy mascot, no button).
   - Toasts: "Receipt saved", "14 receipts saved to Photos", "Exported 14 subscriptions", "Exported 15 payments".
   - Error toast: "Couldn't make the file. Try again." (red tone).
   - Phone: opens the share sheet "Your subtrack receipt". Saving one receipt per plan asks for Photos permission.

#### settings/gmail.tsx
1. Pushed page. Title "Gmail". Variants are below.
2. Header: back, title, spacer.
3. Sections, with the main state first (signed in and reading):
   - Status card, mint: mail icon in a white circle. Title "Reading receipts" (or "Still reading older mail"). Detail "ama@gmail.com · Checked Fri, 4:12 pm". With several accounts the detail starts "2 accounts". While reading older mail it shows "1,240 looked at so far".
   - Group "ACCOUNTS":
     - Account row: a coloured circle with the initial (sky, grape, mint, bubble or sun), email as the title, and "Checked Fri, 4:12 pm" as the subtitle. The subtitle can also be "Not checked yet".
     - A signed-out row shows "Signed out" in red and a sun-yellow "Sign in" pill.
     - Last row: a circle with a plus icon, "Add another account".
   - Group "FOUND IN YOUR EMAIL" (shown only if services were found). Each row has a brand logo, a service name ("Netflix", "Spotify") and a toggle ("Read Netflix receipts"). The group is dimmed to 50% when every account is signed out.
4. Primary action: pinned "Check now" ("Checking…" while busy). When all accounts are signed out it is "Sign in again" ("Signing in…"). Tapping a signed-in account row opens the remove dialog.
5. States:
   - Not connected: a sky-blue status card "Gmail isn't connected", plus a "What it reads" box (mint, check marks) with "Receipts from shops and apps" and "Renewal and billing emails". Below that is a row of 24px brand logos (Netflix, Spotify, YouTube, Google One, ChatGPT, Notion, Duolingo, Canva, DStv). The button is "Continue with Google" ("Connecting…").
   - All signed out: a plain card with a red badge and an unsubscribe-envelope icon. Title "Signed out of Gmail", detail the email or "2 accounts".
   - Reading: a full-screen dark page with the searching mascot. Title "Reading your Gmail". Progress bar with "142 of 300 emails" and "3 receipts so far". Before a count exists it shows "Asking Gmail for your receipts…" and "No receipts yet". It stays up for at least 1.4s.
   - Dialog, bottom drawer: title "Remove ama@gmail.com?" with buttons "Keep" and a red "Remove".
   - Toasts: "3 waiting in Review" (this also opens Review), "ama@gmail.com connected", "Gmail didn't connect", "Nothing new", "Sign in again to check", "ama@gmail.com removed".

#### settings/notifications.tsx
1. Pushed page. Title "Payment notifications".
2. Header: back, title, spacer.
3. Sections:
   - Off state: a sun-yellow status card with a bell-badge icon, title "Notification access is off". Nothing else.
   - On state: a mint status card, title "Reading payment notifications", detail "Last Fri, 4:12 pm · 128 read · 9 of 10 apps". The first part reads "None yet" if nothing has been read.
   - Group "APPS WE LISTEN TO": 10 rows. Each has a brand logo, a name (MTN MoMo, Telecel Cash, AT Money, Ecobank, GCB, Stanbic, Absa, Fidelity, CalBank, Standard Chartered) and a toggle ("Read MTN MoMo alerts").
4. Primary action: pinned. "Allow in Settings" when off. "Notification access settings" when on. Both open the Android system screen. There is no secondary action.
5. States: off or on. The page re-checks access when the app returns to the foreground.

#### settings/reminder.tsx
1. Bottom sheet from Settings. Title "Default reminder".
2. Header: grabber and title.
3. Sections:
   - Status card, bubble pink: bell icon. Title is the live summary, such as "3 days before, 8:00 am". Detail is "New subscriptions", or "All 14 subscriptions" when apply-to-all is on.
   - Label "HOW EARLY" with a chip row: "Day of", "1 day", "2 days", "3 days", "1 week". The selected chip is sun yellow.
   - Label "WHAT TIME" with chips: "Morning 8am", "Midday", "Evening 6pm".
   - Group "EXISTING SUBSCRIPTIONS": one row with a layers icon, "Apply to all 14" and a toggle.
4. Primary action: footer button "Save". It opens the confirm dialog.
5. States:
   - Dialog "Save default reminder?" with a change table. Row "Default": "2 days before, 8:00 am" struck through, then an arrow, then "3 days before, 8:00 am". An "Applies to" row ("All 14 subscriptions") is added only when the toggle is on. Buttons "Not yet" and "Save".
   - Toasts: "Default reminder saved" or "Reminders updated for 14 subscriptions". The sheet then closes.

#### settings/sms.tsx
1. Pushed page. Title "Payment texts".
2. Header: back, title, spacer.
3. Sections:
   - Status card, mint: message icon. Title "Reading payment texts", detail "Checked Fri, 4:12 pm · 10 of 10 senders". The first part reads "Not checked yet" if there is no scan time.
   - Group "SENDERS WE READ": 10 rows, each a brand logo, name and toggle ("Read MTN MoMo alerts"). Names: MTN MoMo, Telecel Cash, AT Money, Ecobank, GCB, Stanbic, Absa, Fidelity, CalBank, Standard Chartered.
   - Group "WHEN THE APP IS CLOSED": a battery icon row, "Background activity", value "Phone settings", chevron. It opens the system app settings.
4. Primary action: pinned "Scan now" (goes to the rescan flow). Secondary, red text link: "Stop reading texts".
5. States:
   - Off: a red-tomato status card with a message-off icon, "Not reading texts". The button is "Start reading again". There is no secondary action.
   - Dialog "Stop reading texts?" with buttons "Keep" and a red "Stop".
   - Toast "SMS reading is off" with an Undo action.

#### settings/wipe.tsx
1. Pushed page. Title "Wipe data".
2. Header: back, title, spacer.
3. Sections:
   - One card of five checkbox rows. Each row has a leading icon, a bold title and a subtitle, with a checkbox on the right (a dark rounded square with a sun-yellow check). "Subscriptions", "Review queue" and "Spending" start ticked.
     - "Subscriptions": "14 plans, their charges and reminders"
     - "Review queue": "3 cards waiting, and the 2 you turned down"
     - "Spending": "15 payments and your 2 "always file here" rules"
     - "Your categories": "2 you made (the standard ones stay)", or "You haven't made any"
     - "Settings": "Reminders, theme, dollar rate, onboarding"
   - Below the card, the confirm control (fades in and out).
4. Primary action: inline below the card, not pinned. A red-outlined pill, "Hold to wipe 3 things". It fills with red over 2 seconds of holding, then reads "Wiped". Release early and it snaps back. There is no other button.
5. States:
   - One item ticked: "Hold to wipe this".
   - All five ticked: "Hold to wipe everything".
   - None ticked: the button is replaced by the grey line "Pick at least one thing to wipe."
   - Outcomes:
     - Settings or everything ticked: back to onboarding, with the toast "Everything on this phone was wiped" or "Settings wiped".
     - Otherwise: back to Settings, with the toast "Wiped spending" or "Wiped 3 things".

#### spend/index.tsx
1. Pushed page with no tab bar. Opened from Insights ("All spending") and from the Home spending card.
2. Header: back, title "Spending", spacer.
3. Sections:
   - Month chips: a horizontal scroll of the last 5 months, such as "Nov", "Oct", "Sep", "Aug", "Jul". The active chip is dark with sun-yellow text. The rest are grey.
   - Big figure card, mint, with a hard offset shadow:
     - Label "Spent so far in November" (past months: "Spent in October").
     - A large counting-up total, "GH₵ 1,834".
     - A 12px segmented split bar of the top 5 category colours, plus grey for the rest.
     - A dark pill "₵318 on subscriptions", shown only if greater than 0.
     - An outlined pill "₵8 in fees" with a chevron (opens Fees). It is replaced by plain "15 payments" when there are no fees.
   - "To sort" row (shown only when something is waiting): a sun-yellow square holding the count, text "4 payments to sort", chevron. Opens the sort deck.
   - Category chip row, each chip pressable: a colour dot, label, and short amount. For example "Groceries ₵398", "Transfers ₵1,050", "Transport ₵69". Each opens the category page.
   - Day groups, newest first:
     - A day header with a grey label "TODAY · FRI 21 NOV" (or "SAT 1 NOV"), the day total "GH₵ 1,100" and a chevron. It opens the day slip.
     - A card of payment rows. Each row has a leading brand logo or category icon, a title ("Shoprite Accra Mall"), and a subtitle "Groceries · MTN MoMo" (with "· $7.99" or a note in quotes if present). Trailing: the amount "GH₵ 186" with the time "4:12 pm" below it, and "≈" before converted amounts.
     - If the day has MoMo fee entries, they collapse into one extra row: a grey fees icon, "MoMo fees & E-levy", "Fees · 2 payments", amount. It opens Fees.
4. Primary action: none on this screen (the empty state has one). Everything else is a tappable row.
5. States:
   - Empty month: a sleepy mascot with the title "Nothing spent yet in November" (past months: "Nothing spent in October") and a button "Log a payment". The month chips stay visible.
   - Fees pill versus payment count, and "so far" wording for the current month only.

#### spend/[id].tsx
1. Pushed page. The top area's colour is the payment's category colour, with a white-corner sheet below. Opened from any payment row.
2. Header: back button only, top left. No title.
3. Sections:
   - Coloured top:
     - A brand logo (40px) or a white category-icon tile.
     - The name in 24px type, such as "Shoprite Accra Mall".
     - The amount at 48px, "GH₵ 186" (prefixed "≈ " if foreign).
     - A foreign-currency line "$7.99 at GH₵ 12.40 each", shown only for converted payments.
     - A dark pill "Fri, 3 Oct · 4:12 pm" (adds "· logged by hand" for manual payments).
   - White sheet, first card of rows (label on the left, value and chevron on the right):
     - "Category": "Groceries" (tappable, except for Subscriptions)
     - "Paid from": "MTN MoMo" (tappable only for hand-logged payments)
     - "Date": "Fri, 3 Oct" (hand-logged only)
     - "Note": an inline text field, right-aligned, placeholder "Add a note", max 60 characters
   - Plan link card (shown only for plan charges): "A charge for your Netflix plan" with a chevron. It opens the plan.
   - Toggle card (shown only when a rule applies): "Always file Shoprite Accra Mall here" with a toggle. Not shown for gateways, Subscriptions or To sort.
   - "FROM YOUR TEXTS" (shown only if the SMS is still in the inbox): a grey box with "MobileMoney · Fri, 3 Oct" and the full message body.
4. Primary action: none. Red text link at the bottom, "Remove from spending" (or "Delete payment" for hand-logged). It removes at once, with a toast "Removed from your spending" or "Payment deleted" and Undo.
5. States: three sub-sheets open from the rows.
   - Category sheet: a grid of 3-column tiles with an "Edit categories" underlined link and a "New category" tile.
   - "Paid from" sheet: a list of radio rows, "Cash", "MTN MoMo", "Telecel Cash", "AT Money", "Ecobank card", "GCB card", "Stanbic card", "Absa card", "Fidelity card", "CalBank card", "Standard Chartered", "Gmail receipt".
   - "When" date drawer: a month grid, Monday-first (M T W T F S S), today ringed, the chosen day in sun yellow. It allows up to 365 days back and no future dates.
   - Changing the category crossfades the top colour over 200ms.

#### spend/categories.tsx
1. Pushed page. Opened from the category sheet's "Edit categories" and "New category", and from the pencil on a category page. Query params can open the editor straight away (`create`, `edit`).
2. Header: back, title "Categories", spacer.
3. Sections:
   - One card of draggable rows, each 52px high:
     - Left: a grip icon (a lock for Subscriptions, which is always first and cannot be dragged).
     - A 32px coloured category icon.
     - The name: "Subscriptions", "Groceries", "Eating out", "Transport", "Data & airtime", "Bills & utilities", "Rent & home", "Health", "Personal", "Clothing", "Family & gifts", "Giving", "Cash", "Savings & investing", "Transfers", "Fees", "Other".
     - A detail such as "4 in Nov" (empty if none this month), then a chevron.
     - A dragged row lifts and scales up, and the others make room.
4. Primary action: pinned footer button "New category" with a top hairline.
5. States: an editor bottom sheet, opened by a row or by "New category".
   - A 56px live icon preview beside a name field. Placeholder "School fees", max 24 characters.
   - Label "ICON": 2 rows of 6 icon buttons (12 icons, starting with graduation cap, child care, pets, fitness).
   - Label "COLOUR": 8 colour circles.
   - Button "Add category" for new, or "Save" for edit. It is disabled when the name is empty.

#### spend/category/[id].tsx
1. Pushed page. Opened from a category chip on Spending (params `id` and `month`).
2. Header: back, title = the category name ("Groceries"). Right slot: a pencil icon button "Edit Groceries" (opens Categories with `edit`), shown only for your own categories. Otherwise an empty spacer.
3. Sections:
   - Big card, white with a shadow:
     - A 44px category icon.
     - Label "November so far" (past months: just "October").
     - A counting-up total "GH₵ 398" at 30px.
     - A delta pill, shown only when last month had spend and the change is non-zero: "₵120 more than Oct" (red tint) or "₵45 less than Oct" (green tint).
     - A 6-bar chart for the last six months, 96px high, with month labels "Jun" to "Nov". The current month's bar is filled in the category colour.
   - "WHERE" (shown only if more than one place): a card of up to 5 rows. Each has a name ("Shoprite Accra Mall"), a subtitle "3 payments" (or "Cash · 1 payment") and an amount, with a 6px progress bar in the category colour underneath.
   - "ALL 4 PAYMENTS": a card of payment rows with the subtitle "Fri, 3 Oct · MTN MoMo" (adds · "note" if present).
4. No primary action. Row taps open the payment page.
5. States: the list header reads "NOTHING HERE IN OCTOBER" with no card when the month is empty. The "so far" label applies to the current month only.

#### spend/day.tsx
1. Pushed page with no tab bar. Opened from a day header on Spending, from Safe to spend ("Today's payments"), and from elsewhere. Param `date`.
2. Header: back, title "Today" or "Fri, 3 Oct", spacer.
3. Sections:
   - Till-roll receipt (the preview is the saved image):
     - Header: logo, "subtrack", "FRI 3 OCT 2026 · 2 PAYMENTS", "Printed …".
     - A dashed perforation line.
     - Time-of-day blocks. Each has a label ("MORNING", "AFTERNOON", "NIGHT" or "NO TIME") with a subtotal. Each line has a time ("4:12 pm"), a name, a dotted leader and an amount.
     - A perforation line.
     - Footer row "THAT DAY" (or "TODAY" for the current day) with a big total "GH₵ 228".
     - For today only: "Safe today GH₵ 120 · GH₵ 42 left" (or "… over").
     - A barcode with a code such as "ST-0310-0228".
   - Button "Save image": a pill with a download icon.
4. Primary action: inline "Save image" under the receipt. Toast "Slip saved", or "Couldn't save the slip". It shares a PNG on phone ("Your day on subtrack") or downloads it on web.
5. States: an empty day shows only the grey centred "No payments" and no button.

#### spend/fees.tsx
1. Pushed page. Opened from the "in fees" pill and the fee rows on Spending (param `month`).
2. Header: back button only, on a grey (Fees colour) top. No title in the bar.
3. Sections:
   - Grey top:
     - A white tile with a receipt icon next to the heading "Fees in November".
     - A huge total at 64px, "GH₵ 8".
     - A dark pill "₵96 in 2026" (the year total) beside the text "on 3 payments".
   - White sheet with sections (each a label over a card of label and value rows):
     - "BY KIND" (shown if any): "E-levy" with "2 payments", "Transfer fees" with "2 payments", "Bank charges" with "1 charge". Each has an amount on the right. A fourth kind, "Other fees", is possible. The rows are sorted by amount.
     - "BY ACCOUNT" (shown if any): "MTN MoMo" with an amount.
     - "LAST 6 MONTHS": a card with 6 small bars, month labels "Jun" to "Nov", and the current one dark.
4. No actions. Rows are static.
5. States: sections hide when empty, and "1 charge" and "1 payment" take the singular. The chart always shows, even if every bar is the 4px minimum.

#### spend/log.tsx
1. Full-screen modal. Opened from the empty state's "Log a payment" and other add entry points. The param `category` preselects a category.
2. Header: a close X on the left, title "Log a payment", and on the right a date pill, "Today", "Yesterday" or "Sat, 1 Nov", with a down chevron. The pill opens the date drawer.
3. Sections:
   - Amount display, large and centred: "GH₵ 0" in grey while empty, then "GH₵ 85" in dark.
   - Note chip: a pencil icon and "Add a note". Tapping turns it into a text field with placeholder "Lunch with Ama". Once set it shows as “Lunch with Ama”.
   - Two field buttons side by side (each with a small caps label and a value):
     - "CATEGORY" with a category icon and "Groceries" (the default).
     - "PAID FROM" with a green tile (a banknote icon for cash) and "Cash" (the default).
   - Number pad: 4 rows by 3 columns of keys, "1 2 3 / 4 5 6 / 7 8 9 / . 0 [backspace]". A long press on backspace clears the amount. It allows 2 decimals and 7 digits at most.
4. Primary action: pinned "Save" (disabled at 0). It becomes "Save GH₵ 85" once an amount is entered. The toast is "GH₵ 85 logged under Groceries" with Undo.
5. States: three sheets, shared with the payment page.
   - Category tile grid.
   - "Paid from" list.
   - "When" date drawer (365 days back).

#### spend/sort.tsx
1. Full-screen modal. Opened from the "payments to sort" row. It is a card deck with several phases.
2. Header: a close X on the left. On later steps, a dark pill "2 of 7" in the middle. On the right, an Undo arrow once something has been filed (an empty spacer otherwise).
3. Phase A, start step (shown only when there are 2 or more askable places, and you have not started):
   - Big title "7 places\nto sort." with the sub-line "12 payments · GH₵ 1,480".
   - A fanned deck card. The top card lists the first 3 places. Each row has a store icon (a card icon for gateways), a name, "3 payments · Oct" or a date, and the total.
   - Footer, if more places remain: "+4 more places".
   - Primary button "Sort with AI" (sparkle icon), pinned. Text link "Sort them myself".
4. Phase B, card by card:
   - Heading "Where did this go?" (or "Where did these go?" for several payments).
   - Sun-yellow banner (shown only when AI suggestions are ready): "3 suggestions ready" with a dark pill "Accept all".
   - White row "Sort the rest with AI" (shown only before AI has run): grape sparkle tile, chevron. Shows "Sorting…" while busy.
   - Card stack: two coloured cards tilted behind the main card, sky and bubble pink. The main card holds:
     - A store icon, the name ("Max Mart", or "Paid through Paystack" for gateways), the subtitle ("3 payments · Oct – Nov" or "Fri, 11 Oct · MTN MoMo"), and an optional pill "Name it" with a pencil.
     - A big total, "GH₵ 140".
     - A mini list of up to 3 dated amounts with "+2 more". A single payment instead shows its source text in a grey box: "From MobileMoney · Fri, 11 Oct" and the message.
   - Label "FILE IT UNDER" (or "FILE ALL 3 UNDER"), then a horizontally scrolling chip row of categories. The AI pick comes first (yellow with a sparkle), then Groceries, Eating out, Transfers, Bills & utilities, then the rest. Each chip has an icon and a label.
   - Optional white row, gateway cards with several payments only: "Different shops? Sort these one by one".
   - Text links "Skip for now" and, when more than one place remains, "Rest under Other".
5. States:
   - End screen: a celebrating mascot, title "All sorted", "7 places · 12 payments". A card lists the top 3 categories, each with an icon, name, "4 payments" and sum, then "and 2 more". Then "GH₵ 1,480 filed", with confetti. Button "Done". With nothing filed: a sleepy mascot, "Nothing to sort", "Done".
   - Dialog "Sort with AI?" with the body "Place names and your notes go to TypeSafe. Never your texts or balances." Buttons "Not yet" and "Sort them".
   - "Name this place" sheet: a field (placeholder is the raw place name), the line "In texts  SHOPRITE ACCRA MALL" (monospace), button "Save name".
   - Toasts: "AI isn't available right now", "Sorted 3 places", "Suggestions ready", "Nothing it could tell", "Filed 3 places".

#### safe/index.tsx
1. Pushed page with no title and no tab bar. Opened from the Home "safe to spend" card.
2. Header: back button only, on a mint top.
3. Sections:
   - Mint top:
     - Label "Safe to spend today" (or "Over today's share by" when negative).
     - A huge figure at 64px, "GH₵ 120". It is red-brown when over.
     - A dark pill "of GH₵ 180 · GH₵ 60 spent" beside the text "12 days to payday" (singular "1 day").
   - White sheet:
     - "IN YOUR ACCOUNTS": a card of rows, label "MTN MoMo · 4:12 pm" (the time is today's time, a weekday this week, or a date before that) and the balance on the right, "GH₵ 640".
     - "DUE BEFORE PAYDAY": rows such as "Netflix · 5 Nov" with "− GH₵ 140" on the right. When none: a single row "Nothing due".
     - Grey math strip: "GH₵ 2,160 ÷ 12 days" on the left, "GH₵ 180 a day" bold on the right.
     - Card with 2 chevron rows:
       - "Payday": "28th · Fri, 28 Nov" (opens the payday sheet).
       - "Today's payments": "2 · GH₵ 60" (opens the day slip), or "None yet" with no chevron or action.
4. No primary action. Both link rows are secondary navigation.
5. States: over-budget variant (title, colour). A blank paper page shows while there is no payday or safe data. Singular and plural day wording.

#### safe/payday.tsx
1. Bottom sheet over Safe to spend. Title "Payday".
2. Header: grabber and title.
3. Sections:
   - Segmented control, dark, full width: "Monthly" and "Weekly".
   - Monthly:
     - Day grid card: 5 rows by 7 columns, numbered 1 to 31, with the chosen day filled dark with sun-yellow text. The default is 28.
     - Radio row "Last working day". Choosing it clears the day selection.
   - Weekly: one card with a row of 7 buttons "Mon, Tue, Wed, Thu, Fri, Sat, Sun". Fri is the default.
4. Primary action: footer button "Save · the 28th", or "Save · Last working day", or "Save · Fridays". Saving gives a success haptic and closes the sheet.
5. States: Monthly versus Weekly layouts. There are no dialogs or toasts.

#### Shared components used most
- `SettingsScreen`: the frame for every settings page. It has back chevron, centred title and a 48px spacer. Content scrolls. The pinned primary button (and optional red or ink secondary link) sits at the bottom. In sheet mode it becomes a bottom sheet with the button in the footer.
- `Group` and `Row` (`settings-list`): a titled grey card of rows. A row has a leading icon or logo, a label, an optional detail line and tag, and a trailing value, toggle or chevron. `RowIcon` supplies the icons.
- `StatusCard`: the coloured card at the top of settings pages. It has a white circular icon badge, title and detail. In its alert form the card stays plain and the badge is coloured.
- `Toggle`: the switch inside rows on SMS, notifications, Gmail, reminder and export.
- `Dialog`: the bottom-drawer confirm. It has an optional body or a change table, with buttons "Keep" or "Not yet" next to the confirm.
- `Sheet`: the bottom-sheet base for the currency, reminder, payday, category-editor, picker and name sheets.
- `ExpenseRow`: the payment row on Spending, categories and fees. Leading logo or icon, name, "category · source" subtitle, amount and time.
- `CategoryIcon`: the coloured category tile used on rows, chips and the editor.
- `ToSortRow`, `EmptyState` and `ChipRow`: the to-sort row, the mascot empty state, and the horizontal chip rows.
- `CategoryPicker`, `SourcePicker` and `DateDrawer`: the three pickers used by the payment page and Log a payment.
- `Button`, `IconButton`, `HoldButton`, `Segmented` and `CountUp`: the primary pill button, the round icon button, the hold-to-confirm wipe button, the segmented switch, and the counting-up figure.
- `BrandIcon`, `ReadBox`, `ReadingScreen` and `Mascot`: brand logos, the "What it reads" box, the dark Gmail reading screen, and the coin mascot.
- `DayReceipt`, `ItemsReceipt`, `StickerReceipt`, `SubReceipt`: the till-roll and sticker receipts used by the day slip and Export.

## 4. Component and token audit

The audit below is complete and nothing was edited. Counts come from regex over `src` (174 files). Dynamic access such as `accent[n.badge.tone]` is invisible to them.

### 1. How theming works
- **Hook:** `useTheme()` in `src/theme/theme.tsx:24` returns `{ mode, pref, c }`.
  - `c` is `{ ...palette[mode], ...accent }`, one flat colour object.
  - 83 call sites destructure `{ c }`, 2 destructure `{ c, mode }`, and 1 takes `{ pref }`.
  - `calendar.tsx:44` passes `c` down as `ReturnType<typeof useTheme>['c']`.
- **Static imports:** 82 import lines pull from `@/theme/tokens` (66 from `@/theme/theme`).
  - The `accent`, `fonts`, `radius`, `border`, `space`, `layout`, `elevation` and `motion` tokens are always imported statically.
  - No component reads accents via `c.sun` or `c.tomato` (0 hits); accents are read as `accent.x` (`accent.sun` 76 refs, `accent.onAccent` 70).
- **Light/dark:** `ThemeProvider` (`theme.tsx:15-22`) reads `usePrefs(s => s.theme)` from `src/data/prefs.ts`.
  - The stored values are `'light' | 'dark' | 'system'`, saved under key `subtrack.theme`.
  - `system` falls back to `useColorScheme()`.
  - `app.json:9` has `userInterfaceStyle: automatic`.
  - The web shell sets `theme-color` from the app theme (`src/navigation/web-shell.ts:46`).
- **Fonts:** `useFonts` is at `src/app/_layout.tsx:55`, importing `Nunito_900Black` and the DMSans weights 500, 600 and 800 (lines 3-5).
  - The root returns null until fonts load (`_layout.tsx:60`).
  - Font names are hardcoded as strings in 6 files:
    - `src/app/settings/wipe.tsx:98`
    - `src/app/settings/currency.tsx:50`
    - `src/app/cancelled/[id].tsx:184`
    - `src/app/sub/[id].tsx:177`
    - `src/app/new/receipt.tsx:178`
    - `src/app/onboarding/index.tsx:37`
- **Type scale:** `src/components/text.tsx` has 7 variants (`display`, `title`, `heading`, `name`, `body`, `detail`, `label`) and forces `tabular-nums` on all of them.
  - JSX usage counts: label 192, name 102, detail 70, heading 27, body 22, title 18, display 17.
  - DESIGN.md names are `display`, `title`, `heading`, `body`, `bodyRegular`, `caption`, `micro`. So `name`, `detail` and `label` have no direct equivalent, and `bodyRegular` and `micro` are new.

### 2. Token usage (references / files)
Palette keys are read as `c.x`.

| Key | refs | files |
|---|---|---|
| paper | 48 | 29 |
| paper2 | 78 | 38 |
| surface | 77 | 36 |
| ink | 91 | 42 |
| inkSoft | 38 | 21 |
| inkFaint | 27 | 19 |
| line | 100 | 44 |
| shadow | 27 | 20 |
| solid | 16 | 16 |
| tomatoSoft | 5 | 4 |
| mintSoft | 3 | 3 |
| tint1 | 6 | 4 |
| tint2 | 1 | 1 |
| tint3 | 3 | 1 |

Accents are read as `accent.x`.

| Key | refs | files |
|---|---|---|
| sun | 76 | 48 |
| tomato | 40 | 26 |
| mint | 19 | 18 |
| grape | 9 | 7 |
| sky | 7 | 5 |
| bubble | 7 | 6 |
| onAccent | 70 | 37 |
| lineOnAccent | 61 | 34 |

Other token groups:

| Key | refs | files |
|---|---|---|
| fonts.display | 11 | 5 |
| fonts.body | 3 | 2 |
| fonts.bodySemi | 5 | 5 |
| fonts.bodyStrong | 7 | 6 |
| radius.sm | 10 | 8 |
| radius.md | 61 | 36 |
| radius.lg | 25 | 14 |
| radius.pill | 8 | 6 |
| border.width | 91 | 51 |
| border.soft | 57 | 28 |
| space.gutter | 47 | 24 |
| space.section | 0 | 0 |
| space.item | 0 | 0 |
| layout.maxWidth | 17 | 13 |
| elevation.offset | 30 | 23 |
| motion.press | 1 | 1 |
| motion.release | 1 | 1 |
| motion.fast | 17 | 14 |
| motion.base | 47 | 19 |
| motion.move | 12 | 7 |
| motion.surface | 15 | 9 |
| easing.out | 12 | 12 |
| easing.inOut | 0 | 0 |
| easing.drawer | 3 | 3 |
| easing.pop | 1 | 1 |

- **Unused:** `space.section`, `space.item`, `easing.inOut`.
- **Barely used:** `motion.press` and `motion.release` are each referenced once, both in `press-card.tsx`.
- **Spacing:** layouts use literal numbers instead; only `space.gutter` is widely used.
- **Duplicate easing:** `Easing.bezier(0.23,1,0.32,1)` is repeated as a literal in `choice-row.tsx:11`, `count-up.tsx:13`, `new/details.tsx:30`, `spend/categories.tsx:25` and `spend/[id].tsx:53`.

**Accent colours by file.** Counts are in parentheses where above 1.
- **grape (9 refs):**
  - `app/add`
  - `settings/gmail`
  - `(tabs)/insights` (2)
  - `cancelled/[id]`
  - `spend/sort` (2)
  - `onboarding/ai`
  - `components/confetti`
- **sky (7):**
  - `app/add`
  - `settings/gmail` (2)
  - `cancelled/[id]`
  - `spend/sort` (2)
  - `components/confetti`
- **bubble (7):**
  - `settings/reminder`
  - `settings/gmail`
  - `cancelled/[id]`
  - `spend/sort` (2)
  - `onboarding/sms-denied`
  - `components/confetti`
- **mint (19), 18 files:**
  - `app/add`
  - `safe/index`
  - `settings/notifications`
  - `review`
  - `settings/sms`
  - `settings/gmail` (2)
  - `(tabs)/calendar`
  - `cancelled/[id]`
  - `spend/index`
  - `new/receipt`
  - `new/scan`
  - `onboarding/results`
  - `onboarding/gmail-failed`
  - `components/confetti`
  - `components/spending-card`
  - `components/toggle`
  - `components/safe-card`
  - `components/toast`
- **tomato (40), 26 files:**
  - Routes: `notifications`, `review` (3), `settings/sms`, `settings/gmail` (2), `(tabs)/index`, `reminder/[id]`, `cancelled/[id]` (3), `new/details` (3), `sub/[id]` (5), `new/receipt`, `new/rescan`, `spend/[id]`, `spend/sort`, `onboarding/gmail-failed`, `onboarding/sms-denied`.
  - Components: `confetti`, `hold-button` (3), `burst`, `icon-button`, `safe-card` (2), `dialog`, `loop-tiles`, `sub-row`, `settings-screen`, `toast`, `menu`.
- **Dynamic accent access:** `notifications.tsx:56` uses `accent[n.badge.tone]`. Category and brand colours are raw hex in data files (see section 7).
- **tint/soft keys:**
  - `tomatoSoft` is used in `insights.tsx:184` and `:229`, `read-box.tsx` and `sub/[id].tsx:150`.
  - `mintSoft` is used in `read-box.tsx`.
  - `tint1/2/3` are used in `calendar.tsx` (44, 86, 91, 417, 483), `safe-card.tsx:29`, `spend/index.tsx:155`, `(tabs)/index.tsx:82` and `spend/category/[id].tsx:72`.

### 3. Hardcoded values (`src/components` + `src/app`)
Totals:
- quoted hex: 150 (35x `#1E1712`, 34x `#FFFFFF`, 12x `#1E1712B3`, 7x `#1E171240`)
- rgba(): 1 (`new/scan.tsx`)
- numeric `fontSize`: 262
- numeric `borderRadius`: 171
- `borderWidth` literals: 55
- `fontWeight`: 0

Ten worst, ranked by the sum of hex + rgba + fontSize + borderRadius + borderWidth:

| file | hex | rgba | fontSize | radius | bw | sum |
|---|---|---|---|---|---|---|
| app/new/scan.tsx | 22 | 1 | 6 | 14 | 4 | 47 |
| app/spend/sort.tsx | 0 | 0 | 19 | 9 | 7 | 35 |
| components/receipt.tsx | 8 | 0 | 19 | 5 | 1 | 33 |
| app/(tabs)/index.tsx | 13 | 0 | 7 | 7 | 2 | 29 |
| components/items-receipt.tsx | 3 | 0 | 16 | 2 | 3 | 24 |
| app/(tabs)/calendar.tsx | 0 | 0 | 12 | 11 | 1 | 24 |
| app/spend/index.tsx | 7 | 0 | 7 | 6 | 1 | 21 |
| app/sub/[id].tsx | 6 | 0 | 5 | 5 | 4 | 20 |
| app/new/receipt.tsx | 10 | 0 | 5 | 5 | 0 | 20 |
| components/sticker-receipt.tsx | 3 | 0 | 11 | 3 | 2 | 19 |

- **Receipt and sticker files:** `receipt.tsx`, `items-receipt.tsx`, `day-receipt.tsx`, `spend-receipt.tsx` and `sticker-receipt.tsx` are printed-paper artefacts. `receipt.tsx:1-5` fixes its own `INK`, `PAPER #FFFDF7`, `SOFT` and `FAINT`.
- **Literal animation timings:** about 25 literal durations (listed in section 5) sit beside `motion.*` references.
- **Hardcoded `boxShadow`:** 38 `boxShadow` strings in `src`. Only `(tabs)/index.tsx:169` hardcodes `0 4px 0` instead of using `elevation.offset`.

### 4. Components
Route counts are the number of `src/app` files importing the component. "Outline" means the 2px `border.width`. "Offset" means the hard shadow. `PC` means built on `PressCard`.

| component | renders / props | outline | offset | accents | press feedback | routes |
|---|---|---|---|---|---|---|
| brand-icon | logo tile `{slug,size,outline,label}` | 1 `border.width` | no | sun | none | 20 |
| burst | starburst price sticker `{label,size}` | no | no | tomato | none | 1 |
| button | `{label,onPress,tone:'primary'\|'dark',disabled,icon}`, h58 pill, sun fill (dark = `#1E1712`) | via PC | via PC | sun | PC: translateY 4, 120/160ms, out | 13 |
| category-icon | tinted square from `category.color` | 1px literal | no | sun | none | 6 |
| category-picker | tile sheet `{open,value,onPick,onClose}` | yes | no | sun | bg to paper2, no motion | 2 |
| chip-row | horizontal scroller `{gutter}` | no | no | none | n/a | 6 |
| choice-row | radio/checkbox/chevron row `{lead,title,detail,...}` | yes (`border.width`) | yes, grows when selected | sun | selected lifts 2px, shadow 4, 200ms out | 1 |
| confetti | 56 pieces `{origin,count,delay}` | no | no | all 6 | none | 2 |
| count-up | animated total `{value,prefix,color}` | no | no | none | none | 4 |
| date-drawer | month grid in a Sheet `{open,value,min,max,onPick,onClose,title}` | yes | no | sun | bg swap | 3 |
| day-receipt | till-slip day view | no | no | none | none | 1 |
| dialog | confirm drawer `{open,title,body,changes,confirmLabel,destructive,...}` | via PC, soft 1.5 | via PC | sun, tomato | PC | 7 |
| empty-state | mascot + title + action `{state,title,action,...}` | no | no | none | none | 7 |
| expense-row | `{e,categories,first,sub,onPress,hideCategory}` | no | no | none | bg swap | 9 |
| hold-button | `{label,onConfirm}` | yes | no | tomato | fill sweeps 2000ms linear, snaps back 200ms | 1 |
| icon-button | 48px round `{ios,android,label,onPress,dot,fill}` | PC with `borderWidth:0` | shadow transparent | tomato | PC drop | 16 |
| icon | SymbolView `{ios,android,size,color}` | no | no | none | none | 28 |
| items-receipt | itemised month receipt | no | no | none | none | 1 |
| loop-tiles | endless quick-action strip | yes (PC + chip border) | transparent | tomato | PC | 0 (unused) |
| mascot | PNG poses `{state,size:sm\|md\|lg\|xl}` | no | no | none | none | 5 |
| menu | action drawer `{open,onClose,items,title}` | yes | no | tomato | bg swap | 2 |
| press-card | the primitive `{fill,outline,shadow,onPress,style}` | yes, `border.width` | yes | none | translateY 4, 120ms in, 160ms out, out curve, haptic, no scale | 7 |
| read-box | "we read / never read" box | yes | no | none | none | 4 |
| reading-screen | dark full-screen reader with bar | no | no | sun | none | 2 |
| receipt | exports `INK,PAPER,SOFT,FAINT,Perforation,Barcode,Ticket,SummaryReceipt,SubReceipt` | 2px `LINE` literal | no | none | none | 2 |
| safe-card | daily safe-to-spend | no | no | mint, tomato | bg paper2 to tint1 | 1 |
| screen | scroll scaffold | no | no | none | n/a | 5 |
| segmented | `{options,value,onChange,tone}` | no | no | sun | pill slides left+width 200ms out | 5 |
| settings-list | `Group`, `Row`, `RowIcon` | no | no | none | bg to paper2 | 8 |
| settings-screen | scaffold | no | no | tomato | n/a | 8 |
| setup-screen | scaffold | no | no | none | n/a | 5 |
| sheet | scaffold + `useSheet()` | yes (top, `border.width`) | no | none | drag | 5 |
| sms-bubble | `{from,text,style}` | yes | yes (4) | none | none | 1 |
| source-picker | source sheet | soft | no | sun | bg swap | 2 |
| spend-receipt | month category receipt | no | no | none | none | 0 (dead) |
| spending-card | home entry to the log | soft | no | mint, sun | bg swap | 0 (used only by safe-card) |
| status-card | `{fill,ios,android,title,detail,alert}` | yes | yes | none | none | 4 |
| step-badge | tilted badge | yes | yes | none | none | 6 |
| sticker-receipt | `StickerReceipt` + `SpendSticker` | yes (3) | yes | sun | none | 1 |
| sub-row | `{sub,onPress,featured}` | PC, `borderWidth:0` | transparent | tomato | PC drop | 3 |
| tab-bar | floating capsule + sun plus button | yes (2 + soft) | yes (`:131`) | sun | scale 0.94 instant (`:158`) | 1 |
| text | `{variant,color,soft}` | no | no | none | n/a | 40 |
| to-sort-row | `{count}` | soft | no | sun | bg swap | 2 |
| toast | `showToast(msg,{tone,undo})` + `Toaster` | yes | no | mint, sun, tomato | none | 17 |
| toggle | `{value,onChange,label}` | yes | no | mint | knob slides 22px, 200ms out | 9 |
| charts/category-donut | `{slices,selected,onSelect,size,centre}` | soft | no | none | segment lifts, spring 0.8 | 1 |
| charts/spend-bars | `{data,height,ink}` | 2px bar border | no | sun | none | 1 |

- **PressCard consumers:** `button`, `dialog`, `icon-button`, `loop-tiles`, `sub-row`. Imported by 7 routes directly and by 5 other components.
- **Button variants:** the DESIGN.md set has five (`primary`, `accent`, `secondary`, `ghost`, `danger`). The current `Button` has two (`primary` and `dark`).
- **`onboarding/results.tsx:87`:** pressed scale is 0.96, instant, with no timing.

### 5. Motion facts
**Duration over 300 ms**
- `motion.surface` is 360 and is a token over the 300 ms cap:
  - `components/sheet.tsx:57`
  - `components/toast.tsx:46`
  - `navigation/app-stack.tsx:22`
  - `components/charts/spend-bars.tsx:26` and `:70`
  - `app/new/rescan.tsx:130`
  - `app/review.tsx:208`
- Derived durations of `surface + 100` or `+ 140`, giving 460 or 500:
  - `app/cancelled/[id].tsx:93` and `:105-107`
  - `app/spend/sort.tsx:42` (CARD_IN), `:633` and `:638`
  - `app/onboarding/results.tsx:34`
- Literal durations:
  - `components/reading-screen.tsx:27`: 1200 repeat, in-out quad.
  - `components/charts/category-donut.tsx:59`: 700 sweep.
  - `components/charts/category-donut.tsx:34`: 320 spring.
  - `components/charts/spend-bars.tsx:65`: 380 spring.
  - `components/count-up.tsx:14`: 700 (once per value change).
  - `app/review.tsx:316`: 320 spring.
  - `app/review.tsx:347`: 420 spring.
  - `app/onboarding/index.tsx:25`: 500 spring.
  - `components/hold-button.tsx:36`: `HOLD_MS` (2000 per its doc comment), linear, intentional.
- Delay: `cancelled/[id].tsx:28` has `STAMP_AT = CARD_AT + 380`.
- Exactly 300: `sheet.tsx:84` and `date-drawer.tsx:87` (springs).

**Ease-in curves**
- No `Easing.in` anywhere. The one in-out is `Easing.inOut(Easing.quad)` at `reading-screen.tsx:27`.
- `motion.easing.inOut` is defined but never used.

**Springs with visible bounce.** Damping ratio is below 0.9 unless noted.

| ratio | location |
|---|---|
| 0.6 | `onboarding/index.tsx:25`; `cancelled/[id].tsx:93`; `spend/sort.tsx:638` |
| 0.75 | `cancelled/[id].tsx:105-107`; `spend/sort.tsx:532`, `:633`; `onboarding/results.tsx:34` |
| 0.8 | `sheet.tsx:84`; `review.tsx:316`, `:347`; `category-donut.tsx:34` |
| 0.85 | `date-drawer.tsx:87`; `spend-bars.tsx:65` |
| stiffness 170, damping 15 (`TRAIL`) | `tab-bar.tsx:28` |

- Pop overshoot bezier `(0.34,1.56,0.64,1)` is used at `cancelled/[id].tsx:20` and `:119`, and `new/brand.tsx:43`.
- `categories.tsx:122` uses ratio 1, so no bounce.

**Scale-from-0**
- None found. Smallest entry values:
  - `new/brand.tsx:42`: 0.6
  - `cancelled/[id].tsx:90` and `spend/sort.tsx:637`: 0.8
  - `review.tsx:321`: 0.95
  - `onboarding/results.tsx:149`: 0.96
  - `cancelled/[id].tsx:101`, `sort.tsx:536`, `:644`: 0.94
- `cancelled/[id].tsx:116` enters the stamp from 1.8, scaling down.
- `rescan.tsx:178` says "scale from .97" in a comment, but the code is `FadeIn` only.

**Layout-property animation**
- `components/segmented.tsx:45`: `left` + `width`.
- `components/tab-bar.tsx:89`: `left`, `width`, `height`, `top` (springs).
- `components/reading-screen.tsx:23`: `width`.
- `components/charts/spend-bars.tsx:30`: `height`.
- `app/(tabs)/calendar.tsx:290`: `LinearTransition` on a `%` width bar.
- `app/notifications.tsx:34` and `app/spend/categories.tsx:25`: `LinearTransition`.
- `components/press-card.tsx:32` animates `boxShadow`, not a layout property.
- `components/choice-row.tsx:41` animates `boxShadow` too.

**Reduced motion**
- Detected with Reanimated's `useReducedMotion()`. There is no `AccessibilityInfo` use.
- **Respect it (18 files):**
  - Routes: `cancelled/[id]`, `new/brand`, `onboarding/index`, `onboarding/results`, `onboarding/scanning`, `review`, `spend/[id]`, `spend/sort`.
  - Components: `category-donut`, `spend-bars`, `choice-row`, `count-up`, `date-drawer`, `press-card`, `segmented`, `sheet`, `tab-bar`, `toast`.
- **Animate without checking it (15 files):**
  - Components: `confetti`, `hold-button`, `reading-screen`, `empty-state`, `toggle`.
  - Routes: `settings/wipe`, `notifications`, `spend/index`, `(tabs)/insights`, `new/rescan`, `new/scan`, `(tabs)/calendar`, `new/details`, `reminder/[id]`, `spend/categories`.
- `cancelled/[id]` gates `Confetti` on `reduce`.

### 6. Shared scaffolds
- **`screen.tsx`**
  - Props: `{children, tabBar=true, gap=16}`.
  - `ScrollView` on `c.paper`. Padding top is `insets.top+10`, bottom `insets.bottom+(tabBar?120:32)`, horizontal `space.gutter`.
  - Max width `layout.maxWidth` (560), centred, `flexGrow:1`.
  - No header or footer.
- **`settings-screen.tsx`**
  - Props: `{title, children, primary?:{label,onPress}, secondary?:{label,onPress,destructive?}, sheet?, closeRef?}`.
  - Header: back `IconButton` (to `/settings`), centred `name` title, and a 48px spacer. A top padding of `insets.top+12`.
  - Content: gutter 20, gap 18, bottom padding 170, no max width.
  - Footer: absolute, `paper` background, `Button` plus a text link. The link is `tomato` if destructive. Padding `12 / insets.bottom+24`, gap 14.
  - `sheet` mode renders `<Sheet>` with the primary as footer and drops the secondary.
- **`setup-screen.tsx`**
  - Props: `{step?, title, children, action, onAction, secondary?:ReactNode, disabled?, hero?}`.
  - Header: back button plus a `label` step string. Title is a `title` variant, vertically centred with optional `hero` above it.
  - Content: gutter 20, gap 16, bottom padding 160.
  - Footer: same absolute bar as settings, with one `Button` plus a `secondary` node.
- **`reading-screen.tsx`**
  - Props: `{title, read=0, total=0, found?, unit='emails'}`.
  - A full-screen dark scaffold with hardcoded `INK #1E1712` and `CREAM #FFF4E0`. No header or footer.
  - Padding is insets plus 40 horizontal; it centres a `Mascot` and a sun progress bar.
  - It ignores the theme completely.
- **`sheet.tsx`**
  - Props: `{title?, children, footer?, tall?, closeRef?, onDismiss?}`.
  - Panel is `c.paper` with a 2px `c.line` border, top radius `radius.lg+4` (30), and max width `layout.maxWidth+40`.
  - Handle is 44x5 `c.inkFaint`; optional `name` 18px title.
  - Body: gutter padding, gap 18. Footer: gutter padding, top 8, gap 12.
  - Scrim is hardcoded `#1E171299` (`sheet.tsx:93`).
  - Drag-to-dismiss at 120 px or a flick of 800.
- **`dialog.tsx`**
  - Props: `{open,title,body?,changes?:{label,from?,to}[],confirmLabel,destructive?,onConfirm,onCancel,children?}`.
  - Wraps `Sheet` in a `Modal`. Footer is two `PressCard` pills of height 54 (Cancel with soft border, confirm sun or tomato).
  - A destructive dialog fires a haptic when it opens.
  - Hardcodes `#FFFFFF` for tomato text at `:69`.

### 7. Mood A colours that bypass `tokens.ts`
- **Widgets:** `src/widgets/this-month.tsx:18-23` and `src/widgets/next-charge.tsx:22-27`.
  - Each declares `ink #1E1712`, `ring #3A2F27`, `cream #FFF4E0`, `creamSoft #FFF4E099`, `creamFaint #FFF4E066` and `sun #FFD23F`.
  - They use Jetpack Compose via `expo-widgets` (`'widget'` worklet, `@expo/ui`) and cannot import the theme.
  - They also hardcode `fontSize` and `fontWeight` (`next-charge.tsx:34-58`, 72px figure) and use system fonts, not Nunito or DM Sans.
- **`app.json`:** `:16` adaptive icon background `#FFD23F`, `:39` splash background `#FFD23F` (`:43` dark splash `#1E1712`), `:93` notification colour `#FFD23F`.
- **`android/app/src/main/res/values/colors.xml`:** `splashscreen_background`, `iconBackground` and `notification_icon_color` are all `#FFD23F`. `colorPrimary` is `#023c69`, which is unrelated to Mood A. There is also a `values-night/colors.xml`. The `android/` directory is generated, so edit `app.json` instead.
- **Assets:** `assets/images/splash-icon*.png`, `mascot*.png` and `assets/expo.icon`.
- **`src/data/phone-sync.android.ts:84`:** notification channel `lightColor: '#FFD23F'`.
- **`src/data/spending.ts`:**
  - `:26-42` has 17 category colours as hex: `#3DDC97`, `#FF5A36`, `#5BC0EB`, `#FFD23F`, `#FFB547`, `#C9A7FF`, `#FF9EC7`, `#7FD1C7` and others.
  - The Subscriptions category is `#1E1712`.
  - `:45` has `toSortCategory #FFD23F`.
  - `:62` has `categoryColors`.
  - `category-icon.tsx:11` compares `category.color === '#1E1712'`.
- **`src/data/categories.ts:5-11`:** subscription category colours, including `#8B5CF6` (grape) and `#B8AFA4`.
- **`src/data/brands.ts:144-157`, `src/data/review-items.ts:17-20`:** brand colours and `#3A3A40` or `#111111` fallbacks. Per DESIGN.md, brand colours should stay.
- **Component and route literals in Mood A colours:**
  - `components/receipt.tsx:1-5` (`INK`, `PAPER #FFFDF7`)
  - `components/reading-screen.tsx:11-12`
  - `components/sheet.tsx:93`
  - `components/button.tsx:9` (`'#1E1712'` dark tone)
  - `components/dialog.tsx:69`
  - `app/sub/[id].tsx:28` (`fill="#FFFFFF"`)
  - `app/new/scan.tsx` (22 hexes, including `#FBF8F2`)
  - `components/charts/spend-bars.tsx:12` (`ink='#FFFFFF'`) and `:31` (`'#00000000'`)
  - 78 files-worth of hex hits overall for `1E1712|FFF4E0|FFFDF7|FBE7C6|FFD23F` in `src/app` + `src/components`.
- **`src/navigation/app-stack.tsx` and `src/app/_layout.tsx:46`:** these pass `c.paper` into screen backgrounds, so they follow `tokens.ts`. They will break if `paper` is renamed.
- **Key renames:** every `c.paper`, `c.paper2`, `c.line`, `c.solid`, `c.shadow` and `c.tint*` call site (about 300 refs) breaks at compile time if keys are renamed.
  - Dynamic string access (`accent[n.badge.tone]`) and the hex-based category colours will not be caught by the compiler.
