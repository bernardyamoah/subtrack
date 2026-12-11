/**
 * Ring layouts as fractions of a turn, clockwise from the top, for the Insights category ring and a plan's
 * 12-month ring. Pure: the screens draw them.
 */

export type Arc = { from: number; to: number };

/** Each positive value's share of the turn, in order, with `gap` (a fraction of the turn) left after each. Zero or negative values get no arc. */
export function shareArcs(values: number[], gap: number): (Arc | null)[] {
  const total = values.reduce((n, v) => n + Math.max(0, v), 0);
  const shown = values.filter((v) => v > 0).length;
  if (!total) return values.map(() => null);
  const g = shown > 1 ? gap : 0;
  let at = 0;
  return values.map((v) => {
    if (v <= 0) return null;
    const share = v / total;
    const arc = { from: at, to: at + Math.max(0.002, share - g) };
    at += share;
    return arc;
  });
}

/**
 * A plan's year as twelve monthly steps ending on its next charge: the eleven months before the next charge's month,
 * oldest first, each true when a charge landed in it, then the next charge's month (always true: it's coming).
 */
export function planYear(chargeDates: string[], nextCharge: string): boolean[] {
  const y = Number(nextCharge.slice(0, 4));
  const m = Number(nextCharge.slice(5, 7)) - 1;
  const months = new Set(chargeDates.map((d) => d.slice(0, 7)));
  return Array.from({ length: 12 }, (_, k) => {
    if (k === 11) return true;
    const d = new Date(Date.UTC(y, m - 11 + k, 1));
    return months.has(d.toISOString().slice(0, 7));
  });
}

const turnOf = (v: number) => ((v % 1) + 1) % 1;

/**
 * Which arc a tap at `x`,`y` lands on, for a ring centred on `o` with its stroke's centreline at radius `r`. Angles run
 * clockwise from the top, as the arcs do. Only taps within `reach` of the centreline count (else -1); a tap in a gap
 * goes to the nearest arc, so the gaps never swallow a finger.
 */
export function arcAt(arcs: Arc[], x: number, y: number, o: number, r: number, reach: number): number {
  if (!arcs.length || Math.abs(Math.hypot(x - o, y - o) - r) > reach) return -1;
  const turn = turnOf((Math.atan2(y - o, x - o) + Math.PI / 2) / (2 * Math.PI));
  const away = arcs.map((a) => (turn >= a.from && turn <= a.to ? 0 : Math.min(turnOf(turn - a.to), turnOf(a.from - turn))));
  return away.indexOf(Math.min(...away));
}

/**
 * The font size, at most `max`, at which `text` fits on one line `width` wide. About 0.6 em a character covers Geist
 * medium figures at the rings' tight tracking, with room to spare.
 */
export const fitFont = (text: string, width: number, max: number, min = 14) => Math.max(min, Math.min(max, Math.floor(width / (text.length * 0.6))));

/** Home's month dial, in its 300 box: `r` is the scrub thumb's circle, `orbit` the logos'. */
export const DIAL = { size: 300, mid: 150, r: 142.5, orbit: 150 };
export type Box = { left: number; top: number; width: number; height: number };

/** A `size` square centred on a circle of radius `r` round the dial's middle, at a fraction of the way round from the top. */
export const dialAt = (frac: number, size: number, r = DIAL.r): Box => {
  const t = 2 * Math.PI * frac - Math.PI / 2;
  return { left: DIAL.mid + r * Math.cos(t) - size / 2, top: DIAL.mid + r * Math.sin(t) - size / 2, width: size, height: size };
};

// The centre figure's column, which no pill may cover.
const CENTRE: Box = { left: 40, top: 70, width: 220, height: 160 };
export const hits = (a: Box, b: Box) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
// On a 360dp screen: 30 spare beside the ring, a little above it, nothing below it (the deck sits there).
const onScreen = (b: Box) => b.left > -26 && b.left + b.width < DIAL.size + 26 && b.top > -8 && b.top + b.height <= DIAL.size;

/**
 * Where a 24-high pill `w` wide goes for a thing at a fraction of the way round: at radius `out`, else beside it
 * along the circle of radius `r`, `step` either way, whichever first stays on screen, off the centre and clear of
 * everything `taken`. Null when none fits: the pill is dropped.
 */
function placePill(frac: number, w: number, out: number, r: number, step: number, taken: Box[]): Box | null {
  const t = 2 * Math.PI * frac - Math.PI / 2;
  const { mid } = DIAL;
  const box = (x: number, y: number) => ({ left: x - w / 2, top: y - 12, width: w, height: 24 });
  const tries = [box(mid + out * Math.cos(t), mid + out * Math.sin(t)), ...[1, -1].map((d) => box(mid + r * Math.cos(t) - d * step * Math.sin(t), mid + r * Math.sin(t) + d * step * Math.cos(t)))];
  const b = tries.find((x) => onScreen(x) && !hits(x, CENTRE) && !taken.some((y) => hits(x, y)));
  if (b) taken.push(b);
  return b ?? null;
}

export type DialChip = { f: number; size: number };

/** The dial's pills: each mark's price rise and trial tag, every one clear of the logo chips (with 4 to spare) and of the pills before it. */
export function dialPills(chips: DialChip[], marks: (DialChip & { rise: boolean; trial: boolean })[]) {
  const taken = chips.map(({ f, size }) => dialAt(f, size + 8, DIAL.orbit));
  return {
    marks: marks.map(({ f, size, rise, trial }) => {
      const reach = size / 2 + 6;
      return {
        rise: rise ? placePill(f, 56, DIAL.orbit + reach + 12, DIAL.orbit, reach + 28, taken) : null,
        trial: trial ? placePill(f, 92, DIAL.orbit + reach + 12, DIAL.orbit, reach + 46, taken) : null,
      };
    }),
  };
}

/**
 * One SVG path for many dial ticks, `s` flattened as x1, y1, x2, y2, k per tick of `n`: each whose middle lies in turn `from`..`to` (fractions clockwise from the top), grown
 * from its inner end by `grow`; the tick the `to` edge is crossing grows with it, so a moving edge reads as smooth.
 */
export function ticksPath(s: number[], n: number, from: number, to: number, grow: number) {
  'worklet';
  let d = '';
  for (let i = 0; i < s.length; i += 5) {
    const k = s[i + 4];
    if ((k + 0.5) / n < from) continue;
    const f = Math.min(1, Math.max(0, (to - k / n) * n)) * grow;
    if (f <= 0.001) continue;
    d += `M${s[i]} ${s[i + 1]}L${s[i] + (s[i + 2] - s[i]) * f} ${s[i + 1] + (s[i + 3] - s[i + 1]) * f}`;
  }
  return d || 'M0 0';
}

/** How far from the dial's centre its middle may reach: the innermost tick (payday's, the biggest spending day's, 96) less 8 clear. */
export const CENTRE_R = 96 - 8;
const halfChord = (y: number) => Math.sqrt(CENTRE_R ** 2 - y ** 2);

/**
 * Home's dial centre as fixed slots around the figure, whose middle is the dial's centre: the label (13/18) above it,
 * the sub line (13/18) and the Safe chip (28 high, 6 below) under it; heights in pt. Every slot keeps its height
 * whatever it shows, so nothing moves. The widths are what fits inside CENTRE_R at each slot's farthest edge: the
 * text lines' outer edges, the figure's top and bottom, and the chip's round ends (a circle, not a square).
 */
export const centreSlots = () => {
  const s = { figureMax: 34, label: 18, figure: 34 + 4, sub: 18, chip: 28, gap: 4, chipGap: 6 };
  const half = s.figure / 2;
  const above = half + s.gap + s.label;
  const subEnd = half + s.gap + s.sub;
  const chipMid = subEnd + s.chipGap + s.chip / 2;
  return {
    ...s,
    /** From the centre to the label's top edge, and to the chip's bottom edge. */
    above,
    below: subEnd + s.chipGap + s.chip,
    chipMid,
    textW: Math.floor(2 * halfChord(Math.max(above, subEnd))),
    figureW: Math.floor(2 * halfChord(half)),
    // The chip's end caps are circles of radius chip/2: their centres sit inside CENTRE_R less that radius.
    chipW: Math.floor(2 * (Math.sqrt((CENTRE_R - s.chip / 2) ** 2 - chipMid ** 2) + s.chip / 2)),
  };
};
