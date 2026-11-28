# Slips and receipts

Canvas: https://claude.ai/artifact/HLuwWXb6EWL5NrdhwEaw5U (private). Updated 21 Nov 2026.
One style: **Till roll**, on white paper. A second style, Statement, and its Settings row were removed on 28 Nov 2026
(Bernard: "we dont need two forms of receipts keep the till roll"), then the Ink paper and its Paper / Ink choice on the
share sheet and Export (Bernard: "you didnt remove the paper selector on the share sheet").

## Shared
- Export: the captured view is 360 dp wide with 24 above and below; at 3x it is 1080 px wide. Height follows
  the content. The preview on screen is the captured view (`lib/capture.ts`, view-shot, PNG).
- Paper only: the receipt never follows the app theme, so a saved image looks the same everywhere.
- Colours: page `#F2F2F0`; text `#111113`; soft `#68686D`; danger `#C3373B`. No shadows. Yellow `#FFD23F` is in
  the mark.
- Mark: the final icon (light Stack), geometry straight from `design/icon/icon.svg`. 28 px in a header, 16 px in a
  signature.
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

## Statement (removed)
Removed on 28 Nov 2026 with the Receipt style screen (K63): `Ticket`, `Header`, `Title`, `ColumnHead`, `Group`,
`Row`, `SumLine`, `Strip`, `Stub` and `Perforation` are gone from `receipt.tsx`, and pages (K64) only measure a roll.
