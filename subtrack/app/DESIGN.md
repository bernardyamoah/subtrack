# subtrack design system: Ink card

> **Next system (2026-12-11): Aave.** Every app screen is redrawn on the "App · Aave" page of `design/subtrack.pen` (61 light, 61 dark). Home and the tab bar are built on it; every other screen is drawn only, and this file still describes them as the shipped Ink card app until the build moves over. The new rules:
> - **Layout:** Home is a light canvas with the month ring as its one loud element: a 300px ring (track `a-fill`, the month gone by in `a-text`, today a violet dot), each charge's logo on its day (the next one large on an `a-violet-soft` halo), and what's left to pay in the middle (52px, weight 500). Under it one stacked ink card for what needs a look and the next three charges as flat rows. Flows that decide one thing at a time (Review, Sort spending) use one dark card with ticks on top.
> - **Tab bar:** flat full-width bar, top hairline, violet + pill in the middle.
> - **Colour:** one accent, violet `#998EFF` (`a-violet`), with `#0F0F10` text on it. All colours are `a-` tokens with light and dark values. No shadows. One lavender wash (`a-wash`) on the splash.
> - **Type:** Geist at 400 and 500 only.
> - **Shape:** 20 for cards and groups, 24 for featured cards, 28 for sheets and dialogs, pills for buttons and chips, 12 for logos.
> - **Logo:** the Stack mark from `design/icon/icon.svg`, with a violet bar instead of sun. Tokens `a-mark-*`. SVGs: `design/assets/icon/mark-violet.svg` and `mark-violet-dark.svg`.
> - **Built so far:** Home and the tab bar are built on Aave; tokens are `a*` keys in `src/theme/tokens.ts`.


Replaces Mood A (Tactile & Playful). Chosen 21 Nov 2026.

Source of truth for values: `src/theme/tokens.ts`. This file explains the rules;
if the two disagree, fix the code to match this file or update both together.

## The idea

Each screen has **one dark ink card**. It holds the number or object the screen
is about (this month's total, the calendar month, the subscription you opened).
Everything else is quiet: white grouped lists on a light grey canvas, split by
hairlines. Yellow is the only accent, and it is rationed.

Ask "what's the one thing?" before adding colour, a border or a card.

## Mobile layout (2026-11-28)

Bernard: the Ink screens read "as though it was a web desktop layout instead of a modern clean mobile layout". These rules sit on top of everything below and win where they differ. Drawn in subtrack.pen under "§ M · Mobile …" (light) and "§ M · Mobile · dark".

- **Titles.** Every screen opens with its title as a 28/34 bold (700) large title on the left, under a 44 high bar that holds only icons (back left, actions right). No centred 17 px bar titles. Sheets and dialogs keep their small heading. A counter ("1 of 5") stays small.
- **Icons in bars.** Plain 24 px glyphs in a 44 hit area, no grey circle behind them.
- **Type.** The old sizes stay (Bernard, 28 Nov, after 17/15 on the phone: "the fonts seem larger in the new design", then "Old sizes"): body and row titles 15, row detail and captions 13, small labels 11, section headings 17 bold, the ink card's figure 40, the screen title 28 bold. Only the layout is new.
- **Rows.** 64 to 80 high, 48 px logos (radius 14), 44 px glyph tiles (radius 12), name and amount on the first line, detail and time on the second.
- **Lists.** Every list, on every screen, is a rounded white group (radius 20) 16 from the screen edge, with rows padded 16 inside it; a lone row (New to review, Payments to sort) is a one-row group. Section headings sit 20 from the edge, above the group. Bernard, after a pass that ran rows to the group's edge: "the older rows had better horizontal padding", then "Rounded everywhere".
- **Ink card.** 16 from the screen edge where it is the hero, radius 28, padding 24. Status as pills inside it (36 high, 15 px): one sun pill at most.
- **Buttons.** 56 high pills (radius 999), 17 px labels. The main action sits at the bottom in thumb reach.
- **Chips and segmented.** Chips 36 high; segmented 44 high, full width, pill.
- **Patterns from the references** (Dribbble, 28 Nov): a 7-day strip with logos under their days (Home), two summary tiles (Safe to spend, Could save), tagged insight rows ("Overlap", "Price up", "Quiet"), the month pulse (a bar per day on the Spending card, today in sun), a centred plan card with action rows, and the mascot with found plans floating in as cards (Rescan).
- **In code** (built 28 Nov): `ScreenHeader` (`components/header.tsx`) draws every title (tab top level, `onBack`, `onClose`); `Text` variants `largeTitle` 28 bold, `section` 17 bold, `body` 15, `caption` 13, `micro` 11, `display` 40 (the ink card figure steps down to 34 past 12 characters); `space.gutter` 16 (titles and headings add 4); `radius.card` 28, `radius.tile` 12; `IconButton` is a plain 24 px glyph in 44 (a disc only with `fill` or `onInk`); `Button` 56 pill; `Chip` 36; `Segmented` 44; `Row` 64 (76 with its 44 tile); `SubRow` and `ExpenseRow` 76 with 48 px logos; the mascot screens share `components/mascot-stage.tsx`; flags are `components/flag.tsx` (SVG from country-flag-icons, never emoji).

## Colour

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `canvas` | `#F2F2F0` | `#0E0E10` | Screen background |
| `surface` | `#FFFFFF` | `#18181B` | Grouped lists, inputs, sheets |
| `fill` | `#E9E9E6` | `#232327` | Segmented track, pressed rows, chips, icon buttons |
| `hairline` | `#E4E4E1` | `#27272B` | Dividers inside groups, input borders |
| `ink` | `#111113` | `#F5F5F2` | Primary text, primary button fill |
| `inkSoft` | `#68686D` | `#A1A1A6` | Secondary text, captions, inactive icons |
| `inkFaint` | `#A1A1A6` | `#6E6E73` | Placeholders and disabled only, never text that must be read |
| `hero` | `#151517` | `#1F1F23` | The ink card (steps up in dark, never down) |
| `heroLine` | none | `#2E2E33` | 1px edge on the ink card in dark only |
| `heroInk` | `#F5F5F2` | `#F5F5F2` | Text on the ink card |
| `heroSoft` | `#A1A1A6` | `#A1A1A6` | Secondary text on the ink card |
| `heroFill` | `#26262A` | `#2C2C31` | Chips and tracks inside the ink card |
| `mouth` | `#0A0A0B` | `#050506` | The receipt printer's screen and paper slot, a step below `hero` |
| `logoLine` | `#1111131F` | `#FFFFFF2E` | 1 px inner outline on every brand logo, so dark logos hold on dark surfaces. On the ink card (calendar) logos take a 1.5 px `#F5F5F247` outer ring instead |
| `heroDanger` | `#FF7A7E` | `#FF7A7E` | Price-rise text on the ink card |
| `sun` | `#FFD23F` | `#FFD23F` | The accent |
| `onSun` | `#111113` | `#111113` | Text on `sun` |
| `danger` | `#C3373B` | `#FF6369` | Price rises, overdue, destructive text |
| `dangerSoft` | `#FCE8E8` | `#3A1C1E` | Danger tint behind danger text |
| `success` | `#1C7C4C` | `#4CC38A` | Saved money, cancelled-and-confirmed |
| `successSoft` | `#E2F4EA` | `#15291F` | Success tint |

**Where yellow goes (and nowhere else):**
1. The add (+) button in the tab bar.
2. The one figure or chip inside the ink card that needs action or attention
   (for example "GH₵ 340 still to come", the selected day on the calendar).
3. Progress fills (safe-to-spend bar, scan progress).
4. The primary button *inside* an ink card or sheet header.

On the canvas the primary button is `ink` with `canvas` text, not yellow.

**Brand logos** keep their own colours. They are the only other colour in lists.

**Charts:** single-hue. Bars and donut slices are `heroInk` at stepped opacity
(100 / 70 / 45 / 28 / 16 %) on the ink card, or `ink` at the same steps on
`surface`. The current or largest item is `sun`. No rainbow legends: the legend
is a list with the amount, ordered largest first.

## Type

One family: **Geist** (`@expo-google-fonts/geist`). Numbers always set
`fontVariant: ['tabular-nums']`.

| Role | Size / line | Weight | Tracking | Use |
| --- | --- | --- | --- | --- |
| `display` | 40 / 44 | 600 | -1.2 | The ink card's figure |
| `title` | 28 / 34 | 600 | -0.6 | Screen title (Calendar, Insights) |
| `heading` | 17 / 22 | 600 | -0.2 | Section headings, sheet titles |
| `body` | 15 / 20 | 500 | 0 | Row titles, button labels |
| `bodyRegular` | 15 / 22 | 400 | 0 | Paragraphs, descriptions |
| `caption` | 13 / 18 | 400 | 0 | Row subtitles, section labels |
| `micro` | 11 / 14 | 500 | 0.2 | Calendar weekday letters, chart axis |

Section labels above a group are `caption` in `inkSoft`, sentence case, no
uppercase eyebrows. Hierarchy comes from weight and colour, not size jumps.

## Words

Say it once and get out of the way.

- No eyebrows, kickers or greetings above a title. No caption under a title.
- No helper sentences. If a screen needs a paragraph to be understood, fix the
  screen. Destructive dialogs get one short line of consequence at most.
- A group gets a label only when its rows do not explain themselves
  ("Senders we read", "Due before payday"). Settings groups have none.
- A figure appears once per screen. Do not repeat a total in a header, a chip
  and a row.
- Units and cycles go on the heading once ("Where it goes · a month"), not on
  every row.
- Buttons are one or two words ("Save", "Next"). The nav title carries the rest.

## Shape

| Token | Value | Use |
| --- | --- | --- |
| `radius.sm` | 10 | Brand icons (36 px), small chips |
| `radius.md` | 14 | Inputs, buttons, rows when standalone |
| `radius.lg` | 20 | Grouped lists, sheets' top corners |
| `radius.xl` | 24 | The ink card |
| `radius.pill` | 999 | Segmented control, status chips, tab bar, + button |

Rule: containers 20-24, controls 14, icons 10, toggles and selectors pill.

Borders are 1 px `hairline`. No 2 px outlines and no hard offset shadows
anywhere. The only shadow is on floating layers (sheet, tab bar, toast):
`0 8 24 rgba(17,17,19,0.08)`, none in dark (use `heroLine` edge instead).

## Spacing

4 pt base: `4, 8, 12, 16, 20, 24, 32, 40`.

- Screen gutter: 20.
- Between sections: 24 (`space.section`).
- Inside a group row: 14 vertical, 16 horizontal; 12 gap between icon and text.
- Ink card padding: 20.
- Minimum touch target: 48 (Android). A 40 px visual control gets a 48 hit area.

## Components

**InkCard.** Every screen that has a figure or object gets one; Settings has none. `hero` fill, `radius.xl`, 20 padding. Holds: a `caption` label in
`heroSoft`, the `display` figure in `heroInk`, then at most one row of support
(a chip, a bar or two small stats). One per screen. Never nest a card inside it.
Drop the label when the nav title or the figure already says it. A passing state
of a screen (Spending while you search) has no card: its one figure is a `caption` line. On a settings
sub-page the card is the status: a `heading` and one caption line, no label and
no status chip, and its one action is an `accent` button inside the card.
Only one chip on the card is `sun`; the rest are `heroFill`.

**Group.** `surface` fill, `radius.lg`, rows divided by `hairline` inset 16 from
the left (aligned to the text when rows have icons). Optional `caption` label
above, 8 below it.

**Row.** 36 px brand icon (`radius.sm`) or 20 px glyph, title (`body`),
subtitle (`caption`, `inkSoft`), trailing amount (`body`, tabular) or chevron.
Pressed: background `fill`. Urgency is a small `danger` caption ("Tomorrow"),
not a coloured row. The subtitle says one thing (the source, the category or
the date); the cycle shows only when it is not monthly. A list that mixes brand
logos and glyph tiles uses 36 px for both so the titles line up.

**Alert tile.** A row that is itself a warning (a payment charged twice) leads with a
36 px `dangerSoft` tile holding a `danger` glyph, in place of the brand logo or category
glyph. The title stays `ink`; the tile is the urgency. Used on Payment and Notifications.

**Button.**
- `primary`: `ink` fill, `canvas` text, height 52, `radius.md`.
- `accent`: `sun` fill, `onSun` text. Only inside an ink card or a sheet, or the
  one main action of onboarding.
- `secondary`: `surface` fill, 1 px `hairline`, `ink` text.
- `ghost`: no fill, `ink` text; pressed `fill`.
- `danger`: `surface` fill, `danger` text (destructive confirm uses hold).
One primary per view.

**Segmented.** `fill` track, pill. Selected thumb is `surface` with the floating
shadow in light, `heroFill` in dark. Text `body`, `inkSoft` / `ink` when selected.
Thumb slides (transform), 200 ms ease-out.

**TabBar.** Floating pill, `surface`, floating shadow, 4 items as icon + `micro`
label: active `ink`, inactive `inkSoft`, no selected pill background. The + is
a separate 56 px `sun` circle to its right.

**IconButton.** 40 px circle with a 48 hit area, `fill` background, `ink` 20 px glyph. On the ink
card: `heroFill` with `heroInk`.

**Chip.** Pill, 28 high, `fill` / `ink` text. Selected: `ink` / `canvas`.
On the ink card: `heroFill` / `heroInk`; the attention chip is `sun` / `onSun`.

**Toggle.** Track `fill`, on `ink` (light) / `sun` (dark). Thumb white; on the
`sun` track in dark the thumb is `onSun`.

**Input.** `surface`, 1 px `hairline`, `radius.md`, 52 high. Label above in
`caption`. Focus: border `ink`. Error: border and helper text `danger`.

**Sheet.** `surface`, top corners `radius.lg`, grab handle 36x4 `fill`. No title
when the rows say what the sheet is for. In dark, sheets and dialogs get a 1 px
`hairline` edge.

**Calendar day.** A charge day shows up to two overlapping 16 px brand logos
(radius 5, a 1.5 px `hero` ring so they separate) under the number, plus a small
`heroFill` "+N" bubble when there are more. A day with only payments shows a
short amount ("₵40") in `micro`, `heroSoft`. No coloured dots.

**Toast.** `components/toast.tsx` is a snackbar: a dark ink pill along the
bottom, the width of the tab bar row (16 in from each side, 560 at most), 12
above the tab bar on tab screens and 12 above the home bar everywhere else
(`max(inset, 12) + 12`). Minimum 52 high, radius 26; the message wraps to two
lines and the pill grows with it. Fill `hero` on light (float shadow), `heroFill`
on dark (`heroLine` edge). Message `body` (15 medium) in `heroInk`, 20 in from the
left. Undo on the right: 15 semibold in `sun`, a 44 px target, `heroFill` while
pressed; it undoes and closes the toast. No icon and no state colours: the words
say what happened; `tone: 'deleted'` only changes the haptic (warn, not success).
In: rises 16 px and fades in over 300 ms, ease-out `(0.23, 1, 0.32, 1)`. Out: 200
ms. It stays 4 s, or 6 s with Undo; a finger on it holds the timer; a swipe down
follows the finger and past 30 px (or a flick) puts it away. One at a time: a
new toast takes the last one's place and rises in. Reduced motion: fades only.
API: `showToast(message, { tone, undo })`. A warning that needs an answer on the
same screen is said in place, not in a toast (the Account sheet's "One account has
to count" sits under its switch). Pencil: "M61 Snackbar" frames. It replaced the
Sileo port on 28 Nov 2026.

**EmptyState.** When the whole screen is empty: the mascot at `xl`, a `heading`,
one button and at most one quiet text link under it. An empty section inside a
busier screen: a 48 px glyph in a `fill` circle, or the mascot at `sm` in the row
beside the text. See Mascot and sprites.

**Icons.** One family, 1.75 stroke: keep the current `components/icon.tsx`
set and audit its strokes to match.

## Mascot and sprites

Drawn 21 Nov 2026, replacing the coin. Canvas: "subtrack mascot and sprites"
(https://claude.ai/artifact/SM9k2nRboKGAYp1frs8bpd). Source SVGs:
`subtrack/design/mascot/` for the light canvas, `subtrack/design/mascot/dark/`
for the dark one.

Status: Approved by Bernard, 21 Nov 2026. Not built yet: `components/mascot.tsx`
still loads the coin PNGs.

**Stack.** The app icon's stack with a face: the ink card in front, two cards
behind. Two pill eyes. The mouth is the yellow progress bar, bent into a smile;
how full it is and which way it bends carry the mood. No limbs: the cards behind
do the gesturing.

| Part | Light canvas | Dark canvas |
| --- | --- | --- |
| Card | `#151517` | `#1F1F23` with a 2 px `#2E2E33` edge (at 220) |
| Card behind, near | `#8F8F8E` | `#B0B0AE` |
| Card behind, far | `#CFCFCD` | `#4F4F4F` |
| Eyes, lens | `#F5F5F2` | `#F5F5F2` |
| Bar track | `#4A4A4F` | `#4A4A4F` |
| Bar fill | `sun` | `sun` |

The card and the two behind it use the icon's colours (`design/icon/splash.svg`,
`splash-dark.svg`). The card is ink in both modes, never off-white. The bar track
is lighter than the icon's `#2C2C31`, so the mouth still reads when the bar is
empty.

| Pose | Use | What changes |
| --- | --- | --- |
| `wave` | Hello: empty Home, welcome | Near card raised like a hand, bar about two-thirds full |
| `celebrate` | Good things: all caught up, cancelled | Both cards tossed, eyes shut happy, bar full |
| `searching` | Looking: reading texts, nothing found yet | Lens over one eye, cards lean, a chunk mid-bar |
| `sleepy` | Quiet: free day, no notifications | Near card pulled up as a blanket, eyes shut, bar almost empty |
| `sad` | Something's gone | Far card missing (dotted outline), lids down, bar empty and turned down |

- Sizes stay `sm 64`, `md 120`, `lg 160`, `xl 220`, drawn on a 220 grid. Below 64,
  use a glyph instead.
- Upright, laid out in the flow, and still once its entrance has played (see
  Motion below). Never on a busy screen.
- A screen with the mascot at `lg` or `xl` has no ink card: the mascot is the one
  dark object. At `sm` it can sit in a row on a screen that has one.
- Flat fills. Strokes at 220 are 6 (marks), 8 (eyes, lens) or 12 (mouth, handle).

**Price rise.** A plain danger chip: the Chip at 28 high with a `dangerSoft` fill
and `danger` text ("+17%"), as on K03 Insights. On the ink card the rise is
`heroDanger` text. No starburst and no seal.

**Confetti.** Four pieces, no outline: card 14 x 10 (radius 3), bar 5 x 16 (pill),
tile 10 x 10 (radius 3), dot 8. Colours `sun`, `ink` and `inkFaint`, about one piece
in three `sun`. Under reduced motion, show the still set of five
(`design/mascot/confetti-still.svg`).

### Motion

One entrance when the mascot mounts, then still. It never loops and never replays
on tab focus. At `sm` in a row it does not animate at all. The entrance is
illustration, not UI, so the 300 ms cap does not apply: each sequence runs 500 to
640 ms. No haptic. Try it on the canvas, artboard "Motion".

Build notes for Reanimated: every moving part is its own layer (an `Animated.View`
holding that part's SVG, all on the 220 grid), animated with transform and opacity
only, from a `withDelay(start, withTiming(to, { duration, easing }))` per row
below, or one CSS animation per part. `out` is `ease.out`
(`Easing.bezier(0.23, 1, 0.32, 1)`), `inOut` is `ease.inOut`
(`Easing.bezier(0.77, 0, 0.175, 1)`). Pivots and distances are in 220-grid units;
scale them with the size. Each row ends on the still pose.

| Pose | Part | Move | ms @ start | Curve |
| --- | --- | --- | --- | --- |
| `wave` 600 | Near card, pivot 124.85, 105.85 (its bottom-left corner) | rotate 16° to 0° | 200 @ 0 | `out` |
| | | 0° to 10° | 160 @ 200 | `inOut` |
| | | 10° to 0° | 240 @ 360 | `inOut` |
| | Two arcs | opacity 0 to 1 | 150 @ 100 | `out` |
| `celebrate` 600 | Left card, pivot 54, 38 | translate 18, 46 and rotate 14°, to 0 | 280 @ 0 | `out` |
| | Right card, pivot 162, 34 | translate -14, 50 and rotate -18°, to 0 | 280 @ 40 | `out` |
| | Card with its face | translateY 8 to 0 | 240 @ 0 | `out` |
| | Ground pill | opacity 0 to 1 | 200 @ 60 | `out` |
| | Confetti: square, pill, dot, ink pill, grey dot | translateY -14 to 0 (260) with opacity 0 to 1 (160) | @ 160, 200, 250, 290, 340 | `out` |
| `searching` 500 | Both eyes | translateX 0 to -7 | 220 @ 0 | `inOut` |
| | | -7 to 0 | 280 @ 220 | `inOut` |
| | Yellow chunk | translateX -28 to 0 | 500 @ 0 | `inOut` |
| `sleepy` 640 | Blanket | translateY -10 to 0 | 300 @ 0 | `out` |
| | Open eyes (pills at y 96 to 124), pivot 110, 110 | scaleY 1 to 0.2 | 180 @ 120 | `inOut` |
| | | opacity 1 to 0 | 100 @ 260 | `out` |
| | Shut eyes | opacity 0 to 1 | 120 @ 260 | `out` |
| | Small z, then big z | translateY 6 to 0 with opacity 0 to 1 | 200 @ 340, 200 @ 440 | `out` |
| `sad` 520 | Far card (112 x 96 at 54, 44) | translateY 0 to -10 with opacity 1 to 0 | 300 @ 0 | `out` |
| | Dotted outline | opacity 0 to 1 | 240 @ 160 | `out` |
| | Flat bar (track 78 to 142 at y 152, fill to 104) | translateY 0 to 5 with opacity 1 to 0 | 220 @ 200 | `inOut` |
| | Frown | translateY -5 to 0 with opacity 0 to 1 | 220 @ 200 | `inOut` |
| | Lids | translateY -16 to 0 | 260 @ 260 | `inOut` |

Reduced motion (`useReducedMotion()`): the still pose with a 150 ms opacity fade on
`out`, nothing else.

## Motion

Follows Emil Kowalski's rules (`emil-design-eng`).

| Token | Value | Use |
| --- | --- | --- |
| `press` | 120 ms | Scale to 0.97 on press-in |
| `release` | 160 ms | Back to 1 |
| `fast` | 150 ms | Colour and opacity changes |
| `base` | 200 ms | Segmented thumb, chip select, enters |
| `sheet` | 300 ms, drawer curve | Sheets and dialogs |
| `ease.out` | `0.23, 1, 0.32, 1` | Default |
| `ease.inOut` | `0.77, 0, 0.175, 1` | On-screen moves |
| `ease.drawer` | `0.32, 0.72, 0, 1` | Sheets |

- Never ease-in. Nothing over 300 ms in the UI.
- Enter from `scale 0.96 + opacity 0`, never from 0.
- Exit faster than enter.
- Tab switches, list scrolls and filter chips do not animate content in (seen
  tens of times a day).
- The ink card figure may count up once per app open, not on every tab focus.
- Confetti stays only for rare moments (first scan done, cancelled a
  subscription). Under reduced motion it becomes the still set.
- The mascot plays one entrance per mount (Mascot and sprites, Motion).
- Reduced motion: keep opacity, drop transforms.

## Retired from Mood A

- Cream paper `#FFF4E0`, the grape, sky, bubble and mint accents.
- Nunito Black and DM Sans.
- 2 px ink outlines and the 4 px hard shadow (`elevation.offset`).
- Banknote art in the month hero and the multicolour category donut.
- The coin mascot and its five PNGs (`assets/images/mascot*.png`). Bernard asked
  for a redesigned mascot instead of none: see Mascot and sprites.
- The tomato starburst sticker (`components/burst.tsx`). Price rises use the plain
  danger chip. A seal redraw exists at `design/mascot/burst.svg` and on the canvas
  but is not used.
- The six-colour confetti with ink outlines. Confetti is now `sun`, `ink` and
  `inkFaint`.
- The tilted step badge on setup screens (`components/step-badge.tsx`). Ink
  onboarding leads with the stack, and step progress is the yellow-filled ink
  pill in the nav. The file is deleted.
- The Home quick-action tiles (`components/loop-tiles.tsx`). Home has no tile
  strip and nothing imports the file.

## Pencil

Screens are drawn in `subtrack/design/subtrack.pen` as the "Ink" set, light and
dark per screen. Frame IDs are logged in `subtrack/design/BRIEF.md`.

## Contrast

Light-mode `inkSoft`, `danger` and `success` were darkened on 21 Nov 2026 so every pair clears 4.5:1 on surface, canvas and their tints (ratios in `subtrack/design/ink-handoff.md`, section 2). Due labels turn `danger` at two days or fewer.
