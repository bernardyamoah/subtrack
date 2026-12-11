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
