import { useEffect, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Text as RNText, View, type LayoutChangeEvent, type TextStyle } from 'react-native';
import Animated, { type useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Line as SvgLine, Path, Rect } from 'react-native-svg';

import { BrandIcon } from '@/components/brand-icon';
import { chargeSummary } from '@/data/charges';
import { getToday } from '@/data/today';
import { categoryLabels } from '@/data/categories';
import { monthlyEquivalent, shownAs } from '@/domain/money';
import { PAGE_GEOMETRY, type PageCut } from '@/domain/receipt-pages';
import type { Subscription } from '@/domain/types';
import { accent, fonts } from '@/theme/tokens';

// Slips and receipts (design/receipts/SPEC.md), all drawn as a till roll: a 300 wide serrated roll in Geist Mono,
// dotted leaders, the total under a solid rule, a barcode drawn from the code, on white paper. (A second style,
// Statement, and an Ink paper were dropped on 2026-11-28.) It never follows the app theme, so a saved image looks the
// same everywhere.

export type ReceiptRef = ComponentRef<typeof View>;
/**
 * Drawn straight on the app canvas, never saved: `page` replaces the page colour behind the receipt. `hang`: the
 * paper hangs from the share sheet's printer (BRIEF.md › P), so its top is straight, with no teeth.
 * `markerStyle`: an animated style on a page's "1 / 2", so it can wait until the paper is out.
 */
export type OnCanvas = { page: string; hang?: boolean; markerStyle?: ReturnType<typeof useAnimatedStyle> };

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

// ── The mark: the light Stack icon, geometry straight from design/icon ───────────────────────────
function Mark({ size = 28 }: { size?: number }) {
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

// ── Till roll (SPEC › Till roll) ─────────────────────────────────────────────────────────────────
// The roll's colours: white paper on the light page, always.
const look = { page: '#F2F2F0', roll: '#FFFFFF', edge: '#E4E4E1', text: '#111113', soft: '#68686D', dash: '#BDBDB8', dot: '#A3A39E', danger: '#C3373B', logoLine: '#1111131F' } as const;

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
  const h = torn ? PAGE_GEOMETRY.tillroll.torn : PAGE_GEOMETRY.tillroll.teeth;
  return (
    <Svg width={ROLL} height={h} style={flip ? { transform: [{ scaleY: -1 }] } : undefined} pointerEvents="none">
      <Path d={torn ? TORN : TEETH} fill={look.roll} stroke={look.edge} strokeWidth={1} strokeLinejoin="miter" />
    </Svg>
  );
}

/** The captured view: 360 wide, the page colour behind, the 300 roll between its teeth. */
export function Roll({
  onCanvas,
  children,
  tornTop,
  tornBottom,
  marker,
  onLayout,
  ref,
}: {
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
  const g = PAGE_GEOMETRY.tillroll;
  return (
    <>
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
    </>
  );
}

/** Centred head: the mark and wordmark (or a lead, such as a plan's logo and name), then the title and caption. */
export function RollHead({ title, caption, lead }: { title?: string; caption?: string; lead?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', gap: 12 }}>
      {lead ?? (
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Mark />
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
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingBottom: 12 }}>
      <Mark size={16} />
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
 * A receipt as the pieces a page is cut from. `cols` is told whether it heads page 1. `end` is the closing block as
 * pieces in order (By category, Paid from, the total), each kept whole.
 */
export type ReceiptDoc = {
  head: ReactNode;
  cols: (first: boolean) => ReactNode;
  sections: DocSection[];
  end: ReactNode[];
  code: string;
};

/** What the measuring copy reports: its shape once, then each piece's height as it lays out. */
export type DocShape = { sections: { head: boolean; rows: number; gap: number }[]; end: number };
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

/** Draws a receipt doc: whole, measured, or one page (K64). */
export function DocReceipt({ doc, onCanvas, page, measure, onHeight, ref }: { doc: ReceiptDoc; onCanvas?: OnCanvas; ref?: Ref<ReceiptRef> } & Paging) {
  const pieces = doc.end;
  const shape: DocShape = { sections: doc.sections.map((s) => ({ head: !!s.label, rows: s.rows.length, gap: s.gap })), end: pieces.length };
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

  return (
    <Roll ref={ref} onCanvas={onCanvas} onLayout={rootLayout} tornTop={!first} tornBottom={!last} marker={alone ? undefined : `${(page?.index ?? 0) + 1} / ${count}`}>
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
}

// ── Subscriptions summary (also the sticker) ─────────────────────────────────────────────────────
const per = { weekly: 'a week', monthly: 'a month', yearly: 'a year' } as const;
const shortDay = (iso: string) => utc(iso, { day: 'numeric', month: 'short' });

type SummaryProps = { subs: Subscription[]; month: string; onCanvas?: OnCanvas; ref?: Ref<ReceiptRef> } & Paging;

/** Every plan, biggest first, under Billed monthly and Billed yearly with subtotals; "Every month" and a year. */
export function SubsStatement({ subs, month, onCanvas, ref, ...paging }: SummaryProps) {
  const sorted = [...subs].sort((a, b) => monthlyEquivalent(b) - monthlyEquivalent(a));
  const sum = subs.reduce((n, s) => n + monthlyEquivalent(s), 0);
  const groups = [
    { head: 'Billed monthly', list: sorted.filter((s) => s.cycle !== 'yearly') },
    { head: 'Billed yearly', list: sorted.filter((s) => s.cycle === 'yearly') },
  ].filter((g) => g.list.length);
  const groupSum = (list: Subscription[]) => money(list.reduce((n, s) => n + monthlyEquivalent(s), 0));
  const code = `ST-${month.slice(0, 3).toUpperCase()}-${code4(sum)}`;
  const caption = plural(subs.length, 'subscription', 'subscriptions');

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
    end: [<RollEnd key="total" label="Every month" cedis={sum} note={`${money(sum * 12)} a year`} code={code} />],
  };
  return <DocReceipt ref={ref} doc={doc} onCanvas={onCanvas} {...paging} />;
}

/** Every subscription on one receipt, biggest first, with the monthly total. `who` is no longer printed. */
export function SummaryReceipt({ ref, ...props }: SummaryProps & { who?: string; bg?: string }) {
  return <SubsStatement ref={ref} {...props} />;
}

// ── One subscription ──────────────────────────────────────────────────────────────────────────────
const every = { weekly: 'Every week', monthly: 'Every month', yearly: 'Every year' } as const;

/** One subscription: amount, cycle, next charge, tracking since, paid from; the last six charges; "Paid so far". */
export function SubReceipt({ sub, since, paid, onCanvas, ref, ...paging }: { sub: Subscription; since: string; paid: number; bg?: string; onCanvas?: OnCanvas; ref?: Ref<ReceiptRef> } & Paging) {
  const { charges } = chargeSummary(sub, getToday()); // newest first
  const recent = charges.slice(0, 6);
  const earlier = charges.slice(6);
  const code = `ST-${sub.brand
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8)}-${sub.nextCharge.slice(8)}${sub.nextCharge.slice(5, 7)}`;
  const nextCharge = utc(sub.nextCharge, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const count = `${plural(charges.length, 'charge', 'charges')} since ${since}`;
  const earlierSum = earlier.reduce((n, c) => n + c.amount, 0);

  const doc: ReceiptDoc = {
    code,
    head: (
      <>
        <RollHead
          lead={
            <View style={{ alignItems: 'center', gap: 10 }}>
              <View style={{ borderRadius: 10, overflow: 'hidden' }}>
                <BrandIcon slug={sub.brand} label={sub.name} size={40} outline={look.logoLine} />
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
            node: <TillLine name={utc(c.date, { day: 'numeric', month: 'short', year: 'numeric' })} amount={money(c.amount)} meta={c.rise ? `Up from ${money(c.amount - c.rise)}` : undefined} metaColor={look.danger} />,
          })),
          ...(earlier.length ? [{ key: 'earlier', node: <TillLine soft name={plural(earlier.length, 'earlier charge', 'earlier charges')} amount={money(earlierSum)} /> }] : []),
        ],
      },
    ],
    end: [<RollEnd key="total" label="Paid so far" cedis={paid} note={count} code={code} signed />],
  };
  return <DocReceipt ref={ref} doc={doc} onCanvas={onCanvas} {...paging} />;
}
