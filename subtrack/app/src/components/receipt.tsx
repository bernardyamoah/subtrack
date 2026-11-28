import { createContext, use, useEffect, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Text as RNText, View, type LayoutChangeEvent, type TextStyle } from 'react-native';
import Animated, { type useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Line as SvgLine, Path, Rect } from 'react-native-svg';

import { BrandIcon } from '@/components/brand-icon';
import { chargeSummary, monthYear } from '@/data/charges';
import { usePrefs } from '@/data/prefs';
import { getToday } from '@/data/today';
import { categoryLabels } from '@/data/categories';
import { monthlyEquivalent, shownAs, shownPlain } from '@/domain/money';
import { PAGE_GEOMETRY, type PageCut } from '@/domain/receipt-pages';
import type { Subscription } from '@/domain/types';
import { accent, fonts } from '@/theme/tokens';

// Slips and receipts (design/receipts/SPEC.md), in two styles picked in Settings:
// - "Till roll" (the default): a 300 wide serrated roll in Geist Mono, dotted leaders, the total under a solid rule,
//   a barcode drawn from the code.
// - "Statement": white paper holds the quiet list, one ink stub holds the figure.
// Paper or Ink is picked where the receipt is shared; it never follows the app theme, so a saved image looks the
// same everywhere.

export type PaperTone = 'paper' | 'ink';
export type ReceiptStyle = 'tillroll' | 'statement';
export type ReceiptRef = ComponentRef<typeof View>;
/**
 * Drawn straight on the app canvas (the Receipt style page), never saved: `page` replaces the page colour behind
 * the receipt and fills the perforation; `edge` outlines the Statement stub so it holds on a dark canvas.
 * `holes` fills the perforation instead of `page` (for a clear page). `hang`: the paper hangs from the share sheet's
 * printer (BRIEF.md › P), so its top is straight: no teeth on a Till roll, square top corners on a Statement.
 * `markerStyle`: an animated style on a Till roll page's "1 / 2", so it can wait until the paper is out.
 */
export type OnCanvas = { page: string; edge?: string; holes?: string; hang?: boolean; markerStyle?: ReturnType<typeof useAnimatedStyle> };

/** The style a receipt draws in: the one asked for, else the one picked in Settings. */
export function useReceiptStyle(style?: ReceiptStyle): ReceiptStyle {
  const saved = usePrefs((p) => p.receiptStyle);
  return style ?? saved ?? 'tillroll';
}

const looks = {
  paper: { page: '#F2F2F0', paper: '#FFFFFF', paperEdge: null, stub: '#151517', stubEdge: null, text: '#111113', soft: '#68686D', hair: '#E4E4E1', tick: '#3A3A40', danger: '#C3373B', logoLine: '#1111131F' },
  ink: { page: '#0E0E10', paper: '#18181B', paperEdge: '#27272B', stub: '#1F1F23', stubEdge: '#2E2E33', text: '#F5F5F2', soft: '#A1A1A6', hair: '#27272B', tick: '#45454B', danger: '#FF6369', logoLine: '#FFFFFF2E' },
} as const;
type Look = (typeof looks)[PaperTone];
const ON_STUB = '#F5F5F2';
const STUB_SOFT = '#A1A1A6';
/** A day still to come on the month strip: a fainter tick. */
export const FUTURE_TICK = '#2A2A2E';
const OLD_PRICE = '#8A8A8C';

// Older names, kept for anything still importing them: the light paper's values.
export const INK = looks.paper.text;
export const PAPER = looks.paper.paper;
export const SOFT = looks.paper.soft;
export const FAINT = looks.paper.soft;

const LookContext = createContext<Look>(looks.paper);
const useLook = () => use(LookContext);

/** "21 Nov 2026, 21:58": when the receipt was made. */
export const printed = () => new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

/** A figure in the shown currency, two decimals, no symbol (the column head says it once): "1,466.00". */
export const money = (cedis: number) => {
  const s = shownAs();
  const n = cedis * s.factor;
  const digits = s.whole ? 0 : 2;
  return n
    .toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
    .replace(/[,.]/g, (ch) => (ch === ',' ? '\u0000' : s.decimal))
    .replace(/\u0000/g, s.group);
};
/** The currency mark, shown once on the column head and once by the figure. */
const mark = () => shownAs().mark;
/** "08:10": 24 hour. */
export const time24 = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const utc = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' }).replace(/,/g, '');

// ── Type (SPEC › Type) ────────────────────────────────────────────────────────────────────────────
const t = {
  wordmark: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 20, letterSpacing: -0.2 },
  docType: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  title: { fontFamily: fonts.bodySemi, fontSize: 18, lineHeight: 24, letterSpacing: -0.3 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  colHead: { fontFamily: fonts.body, fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
  groupHead: { fontFamily: fonts.bodySemi, fontSize: 12, lineHeight: 16 },
  groupSum: { fontFamily: fonts.monoRegular, fontSize: 12, lineHeight: 16 },
  rowName: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  rowMeta: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 14 },
  time: { fontFamily: fonts.monoRegular, fontSize: 11, lineHeight: 20 },
  amount: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 20 },
  line: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  lineAmount: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 18 },
  figure: { fontFamily: fonts.bodySemi, fontSize: 40, lineHeight: 44, letterSpacing: -1.2 },
  symbol: { fontFamily: fonts.body, fontSize: 17, lineHeight: 22 },
  axis: { fontFamily: fonts.monoRegular, fontSize: 10, lineHeight: 12 },
  code: { fontFamily: fonts.monoRegular, fontSize: 11, lineHeight: 14, letterSpacing: 0.6 },
  foot: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 14 },
} satisfies Record<string, TextStyle>;

/** Plain text in the receipt's own colours (never the app theme's). */
export function T({ s, color, soft, children, lines, style }: { s: keyof typeof t; color?: string; soft?: boolean; children: ReactNode; lines?: number; style?: TextStyle }) {
  const look = useLook();
  return (
    <RNText numberOfLines={lines} style={[t[s], { color: color ?? (soft ? look.soft : look.text), fontVariant: ['tabular-nums'] }, style]}>
      {children}
    </RNText>
  );
}

// ── The mark: the light Stack icon, geometry straight from design/icon ───────────────────────────
function Mark({ ink, size = 28 }: { ink: boolean; size?: number }) {
  if (ink)
    // splash-dark.svg: no squircle, pulled out 5 each side (at 28) so its cards line up with the paper version.
    return (
      <Svg viewBox="0 0 1024 1024" width={size} height={size} style={{ marginHorizontal: (-5 * size) / 28 }} accessibilityLabel="subtrack">
        <Rect x={296.96} y={189.44} width={430.08} height={204.8} rx={61.44} fill="#4F4F4F" />
        <Rect x={245.76} y={276.48} width={532.48} height={204.8} rx={76.8} fill="#B0B0AE" />
        <Rect x={188.16} y={382.72} width={647.68} height={401.92} rx={88.32} fill="#1F1F23" stroke="#2E2E33" strokeWidth={7.68} />
        <Rect x={286.72} y={614.4} width={450.56} height={71.68} rx={35.84} fill="#2C2C31" />
        <Rect x={286.72} y={614.4} width={296.96} height={71.68} rx={35.84} fill={accent.sun} />
      </Svg>
    );
  return (
    <Svg viewBox="0 0 1024 1024" width={size} height={size} accessibilityLabel="subtrack">
      <Rect width={1024} height={1024} rx={235.52} fill="#F2F2F0" />
      <Rect x={296.96} y={189.44} width={430.08} height={204.8} rx={61.44} fill="#CFCFCD" />
      <Rect x={245.76} y={276.48} width={532.48} height={204.8} rx={76.8} fill="#8F8F8E" />
      <Rect x={184.32} y={378.88} width={655.36} height={409.6} rx={92.16} fill="#151517" />
      <Rect x={286.72} y={614.4} width={450.56} height={71.68} rx={35.84} fill="#2C2C31" />
      <Rect x={286.72} y={614.4} width={296.96} height={71.68} rx={35.84} fill={accent.sun} />
    </Svg>
  );
}

/** Mark and wordmark, the document type on the right. */
export function Header({ type }: { type: string }) {
  const look = useLook();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 28 }}>
      <Mark ink={look === looks.ink} />
      <T s="wordmark">subtrack</T>
      <View style={{ flex: 1 }} />
      <T s="docType" soft>
        {type}
      </T>
    </View>
  );
}

/** Title and caption under the header. */
export function Title({ title, caption, lead }: { title: string; caption?: string; lead?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 20 }}>
      {lead}
      <View style={{ flex: 1, gap: 2 }}>
        <T s="title" lines={1}>
          {title}
        </T>
        {caption ? (
          <T s="caption" soft lines={1}>
            {caption}
          </T>
        ) : null}
      </View>
    </View>
  );
}

export type Col = { label: string; width?: number; flex?: boolean };
/** The column head: 18 above, 8 below, a hairline under. */
export function ColumnHead({ cols, top = PAGE_GEOMETRY.statement.colsTop }: { cols: Col[]; top?: number }) {
  const look = useLook();
  return (
    <View style={{ flexDirection: 'row', paddingTop: top, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: look.hair }}>
      {cols.map((c, i) => (
        <T key={c.label + i} s="colHead" soft style={c.width ? { width: c.width, textAlign: i === 0 ? 'left' : 'right' } : c.flex ? { flex: 1 } : undefined}>
          {c.label}
        </T>
      ))}
    </View>
  );
}

/** A group: 12 above, optional head with its subtotal, 10, rows; 14 below and a hairline unless it's the last. */
export function Group({ head, sum, last, gap = 12, onHeadLayout, children }: { head?: string; sum?: string; last?: boolean; gap?: number; onHeadLayout?: (e: LayoutChangeEvent) => void; children: ReactNode }) {
  const look = useLook();
  const g = PAGE_GEOMETRY.statement;
  return (
    <View style={{ gap: g.headGap, paddingTop: g.groupTop, paddingBottom: last ? 0 : g.groupBottom, borderBottomWidth: last ? 0 : g.hair, borderBottomColor: look.hair }}>
      {head ? (
        <View onLayout={onHeadLayout} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T s="groupHead">{head}</T>
          {sum ? (
            <T s="groupSum" soft>
              {sum}
            </T>
          ) : null}
        </View>
      ) : null}
      <View style={{ gap }}>{children}</View>
    </View>
  );
}

/** One row: optional time column (44), name with an optional meta line, then extra columns and the amount. */
export function Row({ time, name, meta, amount, mid, cols, soft }: { time?: string | null; name: string; meta?: string; amount: string; mid?: ReactNode; cols?: { text: string; width: number }[]; soft?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      {time !== undefined ? (
        <T s="time" soft style={{ width: 44 }}>
          {time ?? ''}
        </T>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T s="rowName" lines={1} soft={soft}>
          {name}
        </T>
        {meta ? (
          <T s="rowMeta" soft lines={1}>
            {meta}
          </T>
        ) : null}
      </View>
      {mid}
      {cols?.map((c) => (
        <T key={c.text + c.width} s="time" soft style={{ width: c.width, textAlign: 'right' }}>
          {c.text}
        </T>
      ))}
      <T s="amount" soft={soft} style={{ paddingLeft: cols ? 0 : 12, width: cols ? 84 : undefined, textAlign: 'right' }}>
        {amount}
      </T>
    </View>
  );
}

/** A summary line ("Payments 529.00"), 6 apart. */
export function SumLine({ label, amount, softLabel = true }: { label: string; amount: string; softLabel?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <T s="line" soft={softLabel} lines={1} style={{ flexShrink: 1 }}>
        {label}
      </T>
      <T s="lineAmount">{amount}</T>
    </View>
  );
}

// ── The stub ──────────────────────────────────────────────────────────────────────────────────────
export type Bar = { value: number | null; color?: string; tick?: string };

/**
 * The bar strip, drawn from the data: 32 high, 6 wide bars, radius 2. Height is the value over the largest, times
 * 32. Empty slots are 3 px ticks. One bar is yellow (`sun` index).
 */
export function Strip({ bars, sun, label }: { bars: Bar[]; sun: number; label: string }) {
  const look = useLook();
  const max = Math.max(0, ...bars.map((b) => b.value ?? 0));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 32, marginTop: 20 }}>
      {bars.map((b, i) => {
        const v = b.value ?? 0;
        const empty = !v || max <= 0;
        const h = empty ? 3 : Math.max(3, Math.round((v / max) * 32));
        const bg = empty ? (b.tick ?? look.tick) : i === sun ? accent.sun : (b.color ?? ON_STUB);
        return <View key={i} style={{ width: 6, height: h, borderRadius: 2, backgroundColor: bg }} />;
      })}
    </View>
  );
}

/** Figure in Geist 600 40/44 with the currency mark before it and the decimals soft. */
function Figure({ cedis }: { cedis: number }) {
  const m = money(cedis);
  const d = shownAs().decimal;
  const cut = shownAs().whole ? -1 : m.lastIndexOf(d);
  const whole = cut < 0 ? m : m.slice(0, cut);
  const dec = cut < 0 ? '' : m.slice(cut);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingTop: 2 }}>
      <T s="symbol" color={STUB_SOFT}>
        {mark()}
      </T>
      <T s="figure" color={ON_STUB}>
        {whole}
        {dec ? <RNText style={{ color: STUB_SOFT }}>{dec}</RNText> : null}
      </T>
    </View>
  );
}

/** The ink stub: label, figure, caption, then the strip, its axis and the code / printed foot. */
export function Stub({ label, cedis, caption, strip, axis, code }: { label: string; cedis: number; caption?: string; strip: ReactNode; axis: string[]; code: string }) {
  return (
    <>
      <T s="caption" color={STUB_SOFT}>
        {label}
      </T>
      <Figure cedis={cedis} />
      {caption ? (
        <T s="caption" color={STUB_SOFT} lines={1} style={{ paddingTop: 4 }}>
          {caption}
        </T>
      ) : null}
      {strip}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 6 }}>
        {axis.map((a, i) => (
          <T key={a + i} s="axis" color={STUB_SOFT} lines={1} style={{ flexShrink: 1 }}>
            {a}
          </T>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 16 }}>
        <T s="code" color={STUB_SOFT}>
          {code}
        </T>
        <T s="foot" color={STUB_SOFT}>
          Printed {printed()}
        </T>
      </View>
    </>
  );
}

/** Perforation: 3 px dots in the page colour every 8 px, centred on the seam, inset 22 from each side. */
export function Perforation({ bg, edge = 0 }: { bg: string; edge?: number }) {
  return (
    <Svg pointerEvents="none" width={276} height={3} style={{ position: 'absolute', top: -1.5 - edge, left: 22 - edge }}>
      <SvgLine x1={1.5} y1={1.5} x2={274.5} y2={1.5} stroke={bg} strokeWidth={3} strokeLinecap="round" strokeDasharray="0.01 8" />
    </Svg>
  );
}

/**
 * The captured view: 360 wide, the page colour behind, the paper (320) and the ink stub stacked with no gap.
 * `bg` is kept for older call sites; the page colour now comes from `paper`.
 */
export function Ticket({
  paper = 'paper',
  stub,
  foot,
  children,
  onCanvas,
  onLayout,
  onStubLayout,
  ref,
}: {
  bg?: string;
  paper?: PaperTone;
  /** The ink stub. A page that continues (K64) has none, and its paper is rounded 20 all round. */
  stub: ReactNode;
  /** K64 page foot inside the paper: the code and "1 of 4". */
  foot?: ReactNode;
  children: ReactNode;
  onCanvas?: OnCanvas;
  onLayout?: (e: LayoutChangeEvent) => void;
  onStubLayout?: (e: LayoutChangeEvent) => void;
  ref?: Ref<ReceiptRef>;
}) {
  const look = looks[paper];
  const page = onCanvas?.page ?? look.page;
  const stubEdge = look.stubEdge ?? onCanvas?.edge ?? null;
  const pe = look.paperEdge ? 1 : 0;
  const se = stubEdge ? 1 : 0;
  return (
    <LookContext value={look}>
      <View ref={ref} collapsable={false} onLayout={onLayout} style={{ width: 360, paddingVertical: PAGE_GEOMETRY.statement.margin, paddingHorizontal: 20, backgroundColor: page, alignSelf: 'center' }}>
        <View
          style={{
            backgroundColor: look.paper,
            borderTopLeftRadius: onCanvas?.hang ? 0 : 20,
            borderTopRightRadius: onCanvas?.hang ? 0 : 20,
            borderBottomLeftRadius: stub ? 14 : 20,
            borderBottomRightRadius: stub ? 14 : 20,
            paddingTop: 20 - pe,
            paddingHorizontal: 20 - pe,
            paddingBottom: 16 - pe,
            borderWidth: pe,
            borderColor: look.paperEdge ?? 'transparent',
          }}>
          {children}
          {foot}
        </View>
        {/* The stub is drawn after the paper, so the perforation inside it sits over the seam on both. */}
        {stub ? (
          <View
            onLayout={onStubLayout}
            style={{
              backgroundColor: look.stub,
              borderTopLeftRadius: 14,
              borderTopRightRadius: 14,
              borderBottomLeftRadius: 20,
              borderBottomRightRadius: 20,
              paddingVertical: 18 - se,
              paddingHorizontal: 20 - se,
              borderWidth: se,
              borderColor: stubEdge ?? 'transparent',
            }}>
            {stub}
            <Perforation bg={onCanvas?.holes ?? page} edge={se} />
          </View>
        ) : null}
      </View>
    </LookContext>
  );
}

// ── Till roll (SPEC › Till roll) ─────────────────────────────────────────────────────────────────
const tills = {
  paper: { page: '#F2F2F0', roll: '#FFFFFF', edge: '#E4E4E1', text: '#111113', soft: '#68686D', dash: '#BDBDB8', dot: '#A3A39E', danger: '#C3373B', logoLine: '#1111131F', ink: false },
  ink: { page: '#0E0E10', roll: '#1F1F23', edge: '#2E2E33', text: '#F5F5F2', soft: '#A1A1A6', dash: '#4A4A50', dot: '#5E5E64', danger: '#FF6369', logoLine: '#FFFFFF2E', ink: true },
} as const;
type Till = (typeof tills)[PaperTone];
const TillContext = createContext<Till>(tills.paper);
const useTill = () => use(TillContext);

const ROLL = 300;
const INNER = ROLL - 2 * 20; // inside the padding (19) and the 1 px side edges

const m = {
  wordmark: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 20, letterSpacing: -0.2 },
  name: { fontFamily: fonts.bodySemi, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  sign: { fontFamily: fonts.bodySemi, fontSize: 12, lineHeight: 16, letterSpacing: -0.1 },
  title: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.monoRegular, fontSize: 11, lineHeight: 14 },
  part: { fontFamily: fonts.mono, fontSize: 11, lineHeight: 14 },
  line: { fontFamily: fonts.monoRegular, fontSize: 12, lineHeight: 18 },
  amount: { fontFamily: fonts.mono, fontSize: 12, lineHeight: 18 },
  time: { fontFamily: fonts.monoRegular, fontSize: 11, lineHeight: 18 },
  meta: { fontFamily: fonts.monoRegular, fontSize: 10, lineHeight: 14 },
  figure: { fontFamily: fonts.mono, fontSize: 26, lineHeight: 30, letterSpacing: -0.6 },
  code: { fontFamily: fonts.monoRegular, fontSize: 11, lineHeight: 14, letterSpacing: 2 },
  printed: { fontFamily: fonts.monoRegular, fontSize: 10, lineHeight: 14 },
} satisfies Record<string, TextStyle>;

/** Text on the roll, in the roll's own colours. */
function M({ s, soft, color, lines, style, children }: { s: keyof typeof m; soft?: boolean; color?: string; lines?: number; style?: TextStyle; children: ReactNode }) {
  const look = useTill();
  return (
    <RNText numberOfLines={lines} style={[m[s], { color: color ?? (soft ? look.soft : look.text), fontVariant: ['tabular-nums'] }, style]}>
      {children}
    </RNText>
  );
}

/** 50 teeth, 6 wide and 3 high, filled with the roll and edged 1 px. The bottom is the same strip flipped. */
const TEETH = (() => {
  let d = 'M0 4';
  for (let x = 0; x < ROLL; x += 6) d += ` L${x + 3} 1 L${x + 6} 4`;
  return d;
})();
/** K64 torn edge where a page continues: 25 bigger teeth, 12 wide and 6 high. */
const TORN = (() => {
  let d = 'M0 7';
  for (let x = 0; x < ROLL; x += 12) d += ` L${x + 6} 1 L${x + 12} 7`;
  return d;
})();
function Teeth({ flip, torn }: { flip?: boolean; torn?: boolean }) {
  const look = useTill();
  const h = torn ? PAGE_GEOMETRY.tillroll.torn : PAGE_GEOMETRY.tillroll.teeth;
  return (
    <Svg width={ROLL} height={h} style={flip ? { transform: [{ scaleY: -1 }] } : undefined} pointerEvents="none">
      <Path d={torn ? TORN : TEETH} fill={look.roll} stroke={look.edge} strokeWidth={1} strokeLinejoin="miter" />
    </Svg>
  );
}

/** The captured view: 360 wide, the page colour behind, the 300 roll between its teeth. */
export function Roll({
  paper = 'paper',
  onCanvas,
  children,
  tornTop,
  tornBottom,
  marker,
  onLayout,
  ref,
}: {
  paper?: PaperTone;
  onCanvas?: OnCanvas;
  children: ReactNode;
  /** K64: a page that continues starts and/or ends on a torn edge; the real start and end keep the fine teeth. */
  tornTop?: boolean;
  tornBottom?: boolean;
  /** K64: "1 / 3", under the roll on the page colour. */
  marker?: string;
  onLayout?: (e: LayoutChangeEvent) => void;
  ref?: Ref<ReceiptRef>;
}) {
  const look = tills[paper];
  const g = PAGE_GEOMETRY.tillroll;
  return (
    <TillContext value={look}>
      <View ref={ref} collapsable={false} onLayout={onLayout} style={{ width: 360, paddingVertical: g.margin, paddingHorizontal: 30, backgroundColor: onCanvas?.page ?? look.page, alignSelf: 'center' }}>
        {onCanvas?.hang && !tornTop ? null : <Teeth torn={tornTop} />}
        <View style={{ backgroundColor: look.roll, borderLeftWidth: 1, borderRightWidth: 1, borderColor: look.edge, paddingTop: g.padTop, paddingHorizontal: 19, paddingBottom: g.padBottom }}>{children}</View>
        <Teeth flip torn={tornBottom} />
        {marker && onCanvas?.markerStyle ? (
          <Animated.View style={onCanvas.markerStyle}>
            <M s="caption" soft style={{ paddingTop: g.markerGap, lineHeight: g.markerLine, letterSpacing: 1, textAlign: 'center' }}>
              {marker}
            </M>
          </Animated.View>
        ) : marker ? (
          <M s="caption" soft style={{ paddingTop: g.markerGap, lineHeight: g.markerLine, letterSpacing: 1, textAlign: 'center' }}>
            {marker}
          </M>
        ) : null}
      </View>
    </TillContext>
  );
}

/** Centred head: the mark and wordmark (or a lead, such as a plan's logo and name), then the title and caption. */
export function RollHead({ title, caption, lead }: { title?: string; caption?: string; lead?: ReactNode }) {
  const look = useTill();
  return (
    <View style={{ alignItems: 'center', gap: 12 }}>
      {lead ?? (
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Mark ink={look.ink} />
          <M s="wordmark">subtrack</M>
        </View>
      )}
      {title || caption ? (
        <View style={{ alignItems: 'center', gap: 2 }}>
          {title ? (
            <M s="title" lines={1}>
              {title}
            </M>
          ) : null}
          {caption ? (
            <M s="caption" soft lines={1}>
              {caption}
            </M>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** A dashed 1 px rule; `solid` is the text-coloured one above the total. */
export function Rule({ above, below, solid }: { above: number; below: number; solid?: boolean }) {
  const look = useTill();
  if (solid) return <View style={{ height: 1, marginTop: above, marginBottom: below, backgroundColor: look.text }} />;
  return (
    <Svg width={INNER} height={1} style={{ marginTop: above, marginBottom: below }}>
      <SvgLine x1={0} y1={0.5} x2={INNER} y2={0.5} stroke={look.dash} strokeWidth={1} strokeDasharray="3 3" />
    </Svg>
  );
}

/** "Item" on the left, the currency mark (or another heading) on the right, 12 above the parts. */
export function ColumnLine({ left, right }: { left: string; right: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 12 }}>
      <M s="caption" soft>
        {left}
      </M>
      <M s="caption" soft>
        {right}
      </M>
    </View>
  );
}

/** A part: a label with its subtotal, then its lines (4 apart for one-line lines, 6 for two-line). */
export function Part({ label, sum, gap = 4, onLabelLayout, children }: { label?: string; sum?: string; gap?: number; onLabelLayout?: (e: LayoutChangeEvent) => void; children: ReactNode }) {
  return (
    <View style={{ gap }}>
      {label ? (
        <View onLayout={onLabelLayout} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 2 }}>
          <M s="part">{label}</M>
          {sum ? (
            <M s="caption" soft>
              {sum}
            </M>
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** The dotted leader between a name and its amount, sitting on the text baseline. */
function Leader() {
  const look = useTill();
  return (
    <View style={{ flex: 1, minWidth: 12, height: 1, marginHorizontal: 6 }}>
      <Svg width="100%" height={1}>
        <SvgLine x1={0} y1={0.5} x2="100%" y2={0.5} stroke={look.dot} strokeWidth={1} strokeDasharray="1 2" />
      </Svg>
    </View>
  );
}

/** One line: optional time (40 wide, day slip only), name, dotted leader, amount; an optional meta line under it. */
export function TillLine({ time, name, amount, meta, metaColor, soft, softName }: { time?: string | null; name: string; amount: string; meta?: string; metaColor?: string; soft?: boolean; softName?: boolean }) {
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
        {time !== undefined ? (
          <M s="time" soft style={{ width: 40 }}>
            {time ?? ''}
          </M>
        ) : null}
        <M s="line" soft={soft || softName} lines={1} style={{ flexShrink: 1 }}>
          {name}
        </M>
        <Leader />
        <M s="amount" soft={soft}>
          {amount}
        </M>
      </View>
      {meta ? (
        <M s="meta" soft color={metaColor} lines={1}>
          {meta}
        </M>
      ) : null}
    </View>
  );
}

/** The solid rule, then the label, the mark and the 26 px figure on one baseline; a note under it on the right. */
export function TotalLine({ label, cedis, note }: { label: string; cedis: number; note?: string }) {
  return (
    <>
      <Rule solid above={14} below={10} />
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
        <M s="amount" style={{ flex: 1 }}>
          {label}
        </M>
        <M s="line" soft>
          {mark()}
        </M>
        <M s="figure">{money(cedis)}</M>
      </View>
      {note ? (
        <M s="caption" soft style={{ paddingTop: 2, textAlign: 'right' }}>
          {note}
        </M>
      ) : null}
    </>
  );
}

/** 46 bars, 1 to 4 wide and 2 apart, hashed from the code, so the same receipt always prints the same barcode. */
export function Barcode({ code }: { code: string }) {
  const look = useTill();
  let h = 2166136261;
  const bars: number[] = [];
  for (let i = 0; i < 46; i++) {
    h = Math.imul(h ^ code.charCodeAt(i % code.length), 16777619) >>> 0;
    bars.push(1 + (h % 4));
  }
  return (
    <View aria-hidden style={{ flexDirection: 'row', justifyContent: 'center', gap: 2, height: 36 }}>
      {bars.map((w, i) => (
        <View key={i} style={{ width: w, backgroundColor: look.text }} />
      ))}
    </View>
  );
}

/** The code and the print time, centred under the barcode. */
export function Foot({ code }: { code: string }) {
  return (
    <>
      <M s="code" soft style={{ paddingTop: 8, textAlign: 'center' }}>
        {code}
      </M>
      <M s="printed" soft style={{ paddingTop: 2, textAlign: 'center' }}>
        Printed {printed()}
      </M>
    </>
  );
}

/** Mark 16 and the wordmark, 12 above the barcode (on a receipt whose head is a plan, not subtrack). */
function Signature() {
  const look = useTill();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingBottom: 12 }}>
      <Mark ink={look.ink} size={16} />
      <M s="sign">subtrack</M>
    </View>
  );
}

/** Everything after the parts: the total, a dashed rule, the barcode and the foot. */
export function RollEnd({ label, cedis, note, code, signed }: { label: string; cedis: number; note?: string; code: string; signed?: boolean }) {
  return (
    <>
      <TotalLine label={label} cedis={cedis} note={note} />
      <Rule above={16} below={16} />
      {signed ? <Signature /> : null}
      <Barcode code={code} />
      <Foot code={code} />
    </>
  );
}

/** The column line and the parts, 14 apart. */
export function Parts({ children }: { children: ReactNode }) {
  return <View style={{ gap: PAGE_GEOMETRY.tillroll.sectionGap }}>{children}</View>;
}

/** A section after the parts (By category, Paid from), behind its own dashed rule. */
export function Extra({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <Rule above={14} below={12} />
      <Part label={label}>{children}</Part>
    </>
  );
}

/** "0915": a total as four digits for a code. */
export const code4 = (n: number) => String(Math.round(n)).padStart(4, '0');

// ── Pages (K64 Long receipts split into pages) ───────────────────────────────────────────────────

/** One section of a receipt: a day, a part of the day, a billing group. Its rows never split across pages. */
export type DocSection = { key: string; label?: string; sum?: string; gap: number; rows: { key: string; node: ReactNode }[] };

/**
 * A receipt as the pieces a page is cut from. `cols` is told whether it heads page 1. `end` gives the closing
 * block as pieces in order (By category, Paid from, the total), each kept whole; it is told whether the receipt is
 * one image (a Statement's last group then drops its hairline).
 */
export type ReceiptDoc = {
  head: ReactNode;
  cols: (first: boolean) => ReactNode;
  sections: DocSection[];
  end: ((alone: boolean) => ReactNode[]) | null;
  /** Statement: the ink stub, under the last page. */
  stub?: ReactNode;
  code: string;
};

/** What the measuring copy reports: its shape once, then each piece's height as it lays out. */
export type DocShape = { kind: ReceiptStyle; sections: { head: boolean; rows: number; gap: number }[]; end: number; stub: boolean };
export type Measure = { shape: (s: DocShape) => void; report: (key: string, h: number) => void };

/**
 * How a receipt is drawn: whole (`page` unset, today's single image), as the measuring copy (`measure`), or as one
 * page of several (`page`). `onHeight` reports a drawn page's real height, so an overflow can be caught.
 */
export type Paging = { page?: PageCut; measure?: Measure; onHeight?: (h: number) => void };

/** A plain column View that reports its height to the measuring copy. Always a View, so layout is the same. */
function Piece({ k, measure, children }: { k: string; measure?: Measure; children: ReactNode }) {
  return <View onLayout={measure ? (e) => measure.report(k, e.nativeEvent.layout.height) : undefined}>{children}</View>;
}

/** Draws a receipt doc in either style: whole, measured, or one page (K64). */
export function DocReceipt({ kind, doc, paper, onCanvas, page, measure, onHeight, ref }: { kind: ReceiptStyle; doc: ReceiptDoc; paper?: PaperTone; onCanvas?: OnCanvas; ref?: Ref<ReceiptRef> } & Paging) {
  const pieces = doc.end ? doc.end((page?.count ?? 1) < 2) : [];
  const shape: DocShape = { kind, sections: doc.sections.map((s) => ({ head: !!s.label, rows: s.rows.length, gap: s.gap })), end: pieces.length, stub: kind === 'statement' };
  const shapeKey = JSON.stringify(shape);
  useEffect(() => {
    measure?.shape(JSON.parse(shapeKey) as DocShape);
  }, [measure, shapeKey]);

  const count = page?.count ?? 1;
  const first = page?.first ?? true;
  const last = page?.last ?? true;
  const alone = count < 2;
  const slices = page ? page.slices.filter((sl) => doc.sections[sl.section]) : doc.sections.map((sec, i) => ({ section: i, from: 0, to: sec.rows.length }));
  const ends = page ? page.end : { from: 0, to: pieces.length };
  const endPieces = pieces.slice(ends.from, ends.to).map((node, i) => (
    <Piece key={`e:${ends.from + i}`} k={`e:${ends.from + i}`} measure={measure}>
      {node}
    </Piece>
  ));
  const hasRows = slices.length > 0;
  const rootLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (measure) measure.report('single', h);
    onHeight?.(h);
  };
  const rows = (si: number, from: number, to: number) =>
    doc.sections[si].rows.slice(from, to).map((r, i) => (
      <Piece key={r.key} k={`r:${si}:${from + i}`} measure={measure}>
        {r.node}
      </Piece>
    ));
  const headLayout = (si: number) => (measure ? (e: LayoutChangeEvent) => measure.report(`h:${si}`, e.nativeEvent.layout.height) : undefined);

  if (kind === 'tillroll')
    return (
      <Roll ref={ref} paper={paper} onCanvas={onCanvas} onLayout={rootLayout} tornTop={!first} tornBottom={!last} marker={alone ? undefined : `${(page?.index ?? 0) + 1} / ${count}`}>
        {first ? (
          <Piece k="head" measure={measure}>
            {doc.head}
          </Piece>
        ) : null}
        {hasRows ? (
          <Piece k="cols" measure={measure}>
            {doc.cols(first)}
          </Piece>
        ) : null}
        {hasRows ? (
          <Parts>
            {slices.map((sl) => {
              const sec = doc.sections[sl.section];
              return (
                <Part key={sec.key} label={sec.label} sum={sec.sum} gap={sec.gap} onLabelLayout={headLayout(sl.section)}>
                  {rows(sl.section, sl.from, sl.to)}
                </Part>
              );
            })}
          </Parts>
        ) : null}
        {endPieces}
      </Roll>
    );

  const lastSection = doc.sections.length - 1;
  return (
    <Ticket
      ref={ref}
      paper={paper}
      onCanvas={onCanvas}
      onLayout={rootLayout}
      onStubLayout={measure ? (e) => measure.report('stub', e.nativeEvent.layout.height) : undefined}
      stub={last ? doc.stub : null}
      foot={
        alone ? null : (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: PAGE_GEOMETRY.statement.footTop }}>
            {/* The code matches loose pages; the last page leaves it to the stub. */}
            <T s="code" soft style={{ lineHeight: PAGE_GEOMETRY.statement.footLine }}>
              {last ? '' : doc.code}
            </T>
            <T s="code" soft style={{ lineHeight: PAGE_GEOMETRY.statement.footLine }}>
              {`${(page?.index ?? 0) + 1} of ${count}`}
            </T>
          </View>
        )
      }>
      {first ? (
        <Piece k="head" measure={measure}>
          {doc.head}
        </Piece>
      ) : null}
      {hasRows ? (
        <Piece k="cols" measure={measure}>
          {doc.cols(first)}
        </Piece>
      ) : null}
      {slices.map((sl) => {
        const sec = doc.sections[sl.section];
        return (
          <Group key={sec.key} head={sec.label} sum={sec.sum} gap={sec.gap} last={alone && !pieces.length && sl.section === lastSection} onHeadLayout={headLayout(sl.section)}>
            {rows(sl.section, sl.from, sl.to)}
          </Group>
        );
      })}
      {endPieces}
    </Ticket>
  );
}

// ── Subscriptions summary (also the sticker) ─────────────────────────────────────────────────────
const MAX_BARS = 35; // 6 wide with at least 2 between, in 280
const per = { weekly: 'a week', monthly: 'a month', yearly: 'a year' } as const;
const shortDay = (iso: string) => utc(iso, { day: 'numeric', month: 'short' });

type SummaryProps = { subs: Subscription[]; month: string; paper?: PaperTone; style?: ReceiptStyle; onCanvas?: OnCanvas; ref?: Ref<ReceiptRef> } & Paging;

/**
 * Every plan, biggest first, under Billed monthly and Billed yearly with subtotals; the total a month and a year.
 * Till roll: dotted lines, "Every month" under the solid rule. Statement: Plan, Next, mark a month; stub "Every month".
 */
export function SubsStatement({ subs, month, paper, style, onCanvas, ref, ...paging }: SummaryProps) {
  const kind = useReceiptStyle(style);
  const sorted = [...subs].sort((a, b) => monthlyEquivalent(b) - monthlyEquivalent(a));
  const sum = subs.reduce((n, s) => n + monthlyEquivalent(s), 0);
  const groups = [
    { head: 'Billed monthly', list: sorted.filter((s) => s.cycle !== 'yearly') },
    { head: 'Billed yearly', list: sorted.filter((s) => s.cycle === 'yearly') },
  ].filter((g) => g.list.length);
  const groupSum = (list: Subscription[]) => money(list.reduce((n, s) => n + monthlyEquivalent(s), 0));
  const code = `ST-${month.slice(0, 3).toUpperCase()}-${code4(sum)}`;
  const caption = plural(subs.length, 'subscription', 'subscriptions');

  if (kind === 'tillroll') {
    const doc: ReceiptDoc = {
      code,
      head: (
        <>
          <RollHead title={month} caption={caption} />
          <Rule above={16} below={12} />
        </>
      ),
      cols: () => <ColumnLine left="Plan" right={`${mark()} a month`} />,
      sections: groups.map((g) => ({
        key: g.head,
        label: g.head,
        sum: groupSum(g.list),
        gap: g.list.some((s) => s.cycle !== 'monthly') ? 6 : 4,
        rows: g.list.map((s) => ({
          key: s.id,
          node: <TillLine name={s.name} amount={money(monthlyEquivalent(s))} meta={s.cycle === 'monthly' ? undefined : `${money(s.amount)} ${per[s.cycle]}${s.cycle === 'yearly' ? `, next ${shortDay(s.nextCharge)}` : ''}`} />,
        })),
      })),
      end: () => [<RollEnd key="total" label="Every month" cedis={sum} note={`${money(sum * 12)} a year`} code={code} />],
    };
    return <DocReceipt ref={ref} kind={kind} doc={doc} paper={paper} onCanvas={onCanvas} {...paging} />;
  }

  const shown = sorted.slice(0, MAX_BARS);
  const doc: ReceiptDoc = {
    code,
    head: (
      <>
        <Header type="Subscriptions" />
        <Title title={month} caption={caption} />
      </>
    ),
    cols: (first) => (
      <ColumnHead
        top={first ? undefined : 0}
        cols={[
          { label: 'Plan', flex: true },
          { label: 'Next', width: 52 },
          { label: `${mark()} a month`, width: 84 },
        ]}
      />
    ),
    sections: groups.map((g) => ({
      key: g.head,
      label: g.head,
      sum: groupSum(g.list),
      gap: 10,
      rows: g.list.map((s) => ({
        key: s.id,
        node: <Row name={s.name} meta={s.cycle === 'monthly' ? undefined : `${shownPlain(s.amount)} ${per[s.cycle]}`} cols={[{ text: shortDay(s.nextCharge), width: 52 }]} amount={money(monthlyEquivalent(s))} />,
      })),
    })),
    end: null,
    stub: (
      <Stub
        label="Every month"
        cedis={sum}
        caption={`${shownPlain(sum * 12)} a year`}
        strip={<Strip bars={shown.map((s) => ({ value: monthlyEquivalent(s) }))} sun={0} label={shown.length ? `Each plan by monthly cost, ${shown[0].name} is the biggest` : 'No plans'} />}
        axis={shown.length > 1 ? [shown[0].name, shown[shown.length - 1].name] : shown.length ? [shown[0].name] : []}
        code={code}
      />
    ),
  };
  return <DocReceipt ref={ref} kind={kind} doc={doc} paper={paper} onCanvas={onCanvas} {...paging} />;
}

/** Every subscription on one receipt, biggest first, with the monthly total. `who` is no longer printed. */
export function SummaryReceipt({ ref, ...props }: SummaryProps & { who?: string; bg?: string }) {
  return <SubsStatement ref={ref} {...props} />;
}

// ── One subscription ──────────────────────────────────────────────────────────────────────────────
const Field = ({ label, value }: { label: string; value: string }) => (
  <View style={{ width: '50%', paddingRight: 8, gap: 2 }}>
    <T s="colHead" soft>
      {label}
    </T>
    <T s="rowName" lines={1}>
      {value}
    </T>
  </View>
);

const every = { weekly: 'Every week', monthly: 'Every month', yearly: 'Every year' } as const;

/** One subscription: amount, cycle, next charge, tracking since, paid from; the last six charges; "Paid so far". */
export function SubReceipt({ sub, since, paid, paper, style, onCanvas, ref, ...paging }: { sub: Subscription; since: string; paid: number; bg?: string; paper?: PaperTone; style?: ReceiptStyle; onCanvas?: OnCanvas; ref?: Ref<ReceiptRef> } & Paging) {
  const kind = useReceiptStyle(style);
  const look = looks[paper ?? 'paper'];
  const till = tills[paper ?? 'paper'];
  const { charges } = chargeSummary(sub, getToday()); // newest first
  const recent = charges.slice(0, 6);
  const earlier = charges.slice(6);
  const rise = charges.find((c) => c.rise);
  const code = `ST-${sub.brand
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8)}-${sub.nextCharge.slice(8)}${sub.nextCharge.slice(5, 7)}`;
  const nextCharge = utc(sub.nextCharge, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const count = `${plural(charges.length, 'charge', 'charges')} since ${since}`;
  const earlierSum = earlier.reduce((n, c) => n + c.amount, 0);

  if (kind === 'tillroll') {
    const doc: ReceiptDoc = {
      code,
      head: (
        <>
          <RollHead
            lead={
              <View style={{ alignItems: 'center', gap: 10 }}>
                <View style={{ borderRadius: 10, overflow: 'hidden' }}>
                  <BrandIcon slug={sub.brand} label={sub.name} size={40} outline={till.logoLine} />
                </View>
                <View style={{ alignItems: 'center', gap: 4 }}>
                  <M s="name" lines={1}>
                    {sub.name}
                  </M>
                  <M s="caption" soft lines={1}>
                    {categoryLabels[sub.category]?.label ?? `Billed ${sub.cycle}`}
                  </M>
                </View>
              </View>
            }
          />
          <Rule above={16} below={12} />
          <View style={{ gap: 6 }}>
            <TillLine softName name="Amount" amount={`${mark()} ${money(sub.amount)}`} />
            <TillLine softName name="Charged" amount={every[sub.cycle]} />
            <TillLine softName name="Next charge" amount={nextCharge} />
            <TillLine softName name="Tracking since" amount={since} />
            <TillLine softName name="Paid from" amount={sub.sourceLabel} />
          </View>
          <Rule above={14} below={12} />
        </>
      ),
      cols: () => <ColumnLine left="Charge history" right={mark()} />,
      sections: [
        {
          key: 'charges',
          gap: 4,
          rows: [
            ...recent.map((c) => ({
              key: c.date,
              node: <TillLine name={utc(c.date, { day: 'numeric', month: 'short', year: 'numeric' })} amount={money(c.amount)} meta={c.rise ? `Up from ${money(c.amount - c.rise)}` : undefined} metaColor={till.danger} />,
            })),
            ...(earlier.length ? [{ key: 'earlier', node: <TillLine soft name={plural(earlier.length, 'earlier charge', 'earlier charges')} amount={money(earlierSum)} /> }] : []),
          ],
        },
      ],
      end: () => [<RollEnd key="total" label="Paid so far" cedis={paid} note={count} code={code} signed />],
    };
    return <DocReceipt ref={ref} kind={kind} doc={doc} paper={paper} onCanvas={onCanvas} {...paging} />;
  }

  const strip = [...charges.slice(0, MAX_BARS - 1)].reverse();
  const bars: Bar[] = [...strip.map((c) => ({ value: c.amount, color: c.amount === sub.amount ? undefined : OLD_PRICE })), { value: sub.amount }];
  const doc: ReceiptDoc = {
    code,
    head: (
      <>
        <Header type="Subscription" />
        <Title
          title={sub.name}
          caption={`Billed ${sub.cycle}`}
          lead={
            <View style={{ borderRadius: 10, overflow: 'hidden' }}>
              <BrandIcon slug={sub.brand} label={sub.name} size={40} outline={look.logoLine} />
            </View>
          }
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, paddingTop: 18 }}>
          <Field label="Amount" value={`${shownPlain(sub.amount)} ${per[sub.cycle]}`} />
          <Field label="Next charge" value={nextCharge} />
          <Field label="Tracking since" value={since} />
          <Field label="Paid from" value={sub.sourceLabel} />
        </View>
      </>
    ),
    cols: (first) => <ColumnHead top={first ? undefined : 0} cols={[{ label: 'Charge history', flex: true }, { label: mark() }]} />,
    // One group with no head: 12 above, rows 10 apart, as the history was drawn before pages.
    sections: [
      {
        key: 'charges',
        gap: 10,
        rows: [
          ...recent.map((c) => ({
            key: c.date,
            node: (
              <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                <T s="amount" style={{ width: 96, fontSize: 12, fontFamily: fonts.monoRegular }}>
                  {utc(c.date, { day: 'numeric', month: 'short', year: 'numeric' })}
                </T>
                <View style={{ flex: 1 }}>
                  {c.rise ? (
                    <T s="rowMeta" color={look.danger} lines={1} style={{ lineHeight: 20 }}>
                      Up from {money(c.amount - c.rise)}
                    </T>
                  ) : null}
                </View>
                <T s="amount">{money(c.amount)}</T>
              </View>
            ),
          })),
          ...(earlier.length
            ? [
                {
                  key: 'earlier',
                  node: (
                    <View style={{ flexDirection: 'row' }}>
                      <T s="line" soft style={{ flex: 1, lineHeight: 20 }}>
                        {plural(earlier.length, 'earlier charge', 'earlier charges')}
                      </T>
                      <T s="amount" soft>
                        {money(earlierSum)}
                      </T>
                    </View>
                  ),
                },
              ]
            : []),
        ],
      },
    ],
    end: null,
    stub: (
      <Stub
        label="Paid so far"
        cedis={paid}
        caption={count}
        strip={<Strip bars={bars} sun={bars.length - 1} label={`${plural(charges.length, 'charge', 'charges')}${rise ? `, the price rose in ${utc(rise.date, { month: 'long' })}` : ''}, next charge ${shortDay(sub.nextCharge)}`} />}
        axis={[strip.length ? monthYear(strip[0].date) : since, `Next ${shortDay(sub.nextCharge)}`]}
        code={code}
      />
    ),
  };
  return <DocReceipt ref={ref} kind={kind} doc={doc} paper={paper} onCanvas={onCanvas} {...paging} />;
}
