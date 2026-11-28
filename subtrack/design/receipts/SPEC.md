# Slips and receipts

Canvas: https://claude.ai/artifact/HLuwWXb6EWL5NrdhwEaw5U (private). Updated 21 Nov 2026.
Two styles, picked in Settings: **Till roll** (the default) and **Statement**. Every receipt component takes
`style: 'tillroll' | 'statement'` beside `paper: 'paper' | 'ink'`. Both props default to their first value.

## Shared by both styles
- Export: the captured view is 360 dp wide with 24 above and below; at 3x it is 1080 px wide. Height follows
  the content. The preview on screen is the captured view (`lib/capture.ts`, view-shot, PNG).
- Paper or Ink: a small segmented pill above the preview on the export screen (`fill` track, `surface` thumb).
  Paper is the default. It never follows the app theme. The style comes from Settings, not from this screen.
- Colours, paper / ink: page `#F2F2F0` / `#0E0E10`; text `#111113` / `#F5F5F2`; soft `#68686D` / `#A1A1A6`;
  danger `#C3373B` / `#FF6369`. No shadows. Yellow `#FFD23F` is in the mark, plus one strip bar in Statement.
- Mark: the final icon (light Stack), geometry straight from the SVG. `design/icon/icon.svg` on paper,
  `design/icon/splash-dark.svg` on ink. 28 px in a header, 16 px in a signature.
- Fonts: Geist 400, 500, 600 and Geist Mono 400, 500. Sentence case. Times are 24 hour. Amounts have two
  decimals and no symbol; the currency mark shows once in the column line and once by the total.
- Data, the same in both styles:
  - Day: date, count; each payment with its time; fees and E-levy; total; safe-to-spend line, today only.
  - Month: days newest first with a day total; each payment with time, category and account; a day's fees
    as one line; By category; Paid from with a total per account; total spent.
  - Subscription: logo (40, radius 10), name, plan; amount, cycle, next charge, tracking since, paid from;
    the last six charges, a price rise in `danger`, then "N earlier charges"; paid so far.
  - Summary: plans biggest first under Billed monthly and Billed yearly, each with a subtotal; the total a
    month and the same a year.
- Codes: `ST-DDMM-TTTT` (day), `ST-SP-MON-TTTT` (month), `ST-BRAND-DDMM` (subscription), `ST-MON-TTTT` (summary).

## Till roll (default)
Paper 300 wide with 30 either side. Geist Mono throughout; only the wordmark and a service name are Geist 600.
| Piece | Design | React Native |
| --- | --- | --- |
| Roll | paper `#FFFFFF`, edge `#E4E4E1`; ink `#1F1F23`, edge `#2E2E33`; padding 20, 20, 18 | `View` 300 wide, 1 px left and right borders in the edge colour |
| Teeth | top and bottom, 50 teeth, each 6 wide and 3 high, with the same 1 px edge | `Svg` 300 x 4: zigzag `Path` (`M0 4 L3 1 L6 4 ...`), fill paper, stroke edge 1; flip it for the bottom |
| Head | centred: mark 28, 8, wordmark Geist 600 15/20, 12, title Mono 500 13/18, 2, caption Mono 11/14 soft | `View`, `alignItems: 'center'` |
| Rule | dashed 1 px `#BDBDB8` (ink `#4A4A50`); solid 1 px in the text colour above the total | dashed: `Svg` `Line`, `strokeDasharray="3 3"`; solid: 1 px `View` |
| Column line | Mono 11/14 soft, "Item" left and the mark right, 12 below | row, `space-between` |
| Part | label Mono 500 11/14, subtotal soft on the right, 2 below; parts sit 14 apart | row, `space-between` |
| Line | Mono 12/18: time (11, soft, 40 wide, day slip only), name, dotted leader, amount 500 | row; leader is a `flex: 1` view, 6 either side, 1 px dotted `#A3A39E` (ink `#5E5E64`), bottom on the baseline |
| Meta | Mono 10/14 soft under a line, "time · category · account" | plain `Text`, one line |
| Total | label Mono 500 12/18 (flex), mark Mono 12 soft, figure Mono 500 26/30, tracking -0.6; note Mono 11/14 soft, right, 2 above | row, `alignItems: 'baseline'`, gap 6 |
| Barcode | 36 high, 46 bars 1 to 4 wide, 2 apart, hashed from the code, text colour | the old `Barcode` hash, bars as `View`s |
| Foot | code Mono 11/14, tracking 2, soft, 8 above; "Printed 21 Nov 2026, 21:58" Mono 10/14 soft, 2 above | centred `Text` |

- Order: Head, dashed rule (16 above, 12 below), column line, parts, then each extra section after a dashed
  rule (14 above, 12 below), solid rule (14 above, 10 below), Total, dashed rule (16, 16), Barcode, Foot.
- Spacing: one-line lines 4 apart; two-line lines 6 apart.
- Day: parts are Morning, Afternoon, Night (and No time), then Fees and E-levy. Total label "Total".
- Month: parts are the days; lines are two-line. Sections: By category, Paid from. Label "Total spent".
- Subscription: the head is the logo, the name in Geist 600 17/22 and the plan. The fields are lines with soft
  labels. Column line "Charge history". Label "Paid so far". A signature (mark 16, wordmark Geist 600 12/16)
  sits 12 above the barcode.
- Summary: column line "Plan" and "{mark} a month". Yearly lines carry a meta, "660.00 a year, next 14 Mar".
  Label "Every month", note "18,732.00 a year".

## Statement
Paper 320 wide with 20 either side. Already built in `app/src/components/receipt.tsx` (`Ticket`, `Header`,
`Title`, `ColumnHead`, `Group`, `Row`, `SumLine`, `Strip`, `Stub`, `Perforation`); keep those pieces.
- Paper: `#FFFFFF`, radius 20 20 14 14, padding 20, 20, 16; ink `#18181B` with a `#27272B` edge.
- Stub: `#151517`, radius 14 14 20 20, padding 18, 20; ink `#1F1F23` with a `#2E2E33` edge. On the stub: text
  `#F5F5F2`, soft `#A1A1A6`. No gap between paper and stub: the two radii make the notch.
- Perforation: 3 px page-colour dots every 8 px on the seam (`Svg` `Line`, `strokeDasharray="0.01 8"`, round caps).
- Type: wordmark Geist 600 15/20; document type 13/18 soft; title Geist 600 18/24; caption 13/18 soft; column
  head Geist 500 11/14 soft over a hairline (`#E4E4E1`, ink `#27272B`); group head Geist 600 12/16 with a Mono 12
  soft subtotal; row name Geist 500 14/20; meta 11/14 soft; time Mono 11/20 soft, 44 wide; amount Mono 500 13/20;
  figure Geist 600 40/44, tracking -1.2, decimals soft; figure mark Geist 500 17/22 soft.
- Layout: header 28 high, 20, title, 2, caption. Column head 18 above, 8 below. Group: 12 above, head, 10, rows,
  14 below, hairline. Two-line rows 12 apart, one-line rows 10, sum lines 6.
- Stub: label, 2, figure, 4, caption, 20, strip, 6, axis (Mono 10/12), 16, code left and "Printed" right.
- Strip: 32 high, bars 6 wide with radius 2, `space-between`. Empty slots are 3 px ticks (`#3A3A40`, ink
  `#45454B`). One yellow bar. Day: 24 hours, largest hour. Month: days, largest day, future days `#2A2A2E`.
  Subscription: one per charge, old price `#8A8A8C`, the next charge yellow. Summary: one per plan, the biggest.
- The day slip has no parts in this style: the time column and the hour strip stand in for them.

## Building both
- `receipt.tsx`: add a `looks` entry per style and paper, and the Till roll pieces from the table (`Roll`, `Teeth`,
  `RollHead`, `Rule`, `ColumnLine`, `Part`, `Line`, `TotalLine`, `Barcode`, `Foot`).
- `DayReceipt`, `ItemsReceipt`, `SubReceipt` and `SummaryReceipt` share their data prep and switch the layout on `style`.
- Settings gets a "Receipt style" row (Till roll, Statement), saved with the other settings. Export and the day
  slip read it and pass `style` with `paper`.
