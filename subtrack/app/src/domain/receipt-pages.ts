// K64 Long receipts split into pages (design/BRIEF.md › K64). Pure: no React, so it runs under `node --test`.
//
// A receipt is measured once from its real layout (the head, the column line, every section head, every row, the
// closing block and the stub), then cut into pages of at most PAGE_BUDGET dp, each page image whole: margins,
// edges and the page marker included. A receipt that fits stays one image, unchanged.

export type ReceiptKind = 'tillroll' | 'statement';

/** The tallest page image, in dp: 2800 px at 3.5x, so a 360 wide page stays sharp after WhatsApp's 1600 px cut. */
export const PAGE_BUDGET = 800;

/**
 * The spacing a page is built from. The receipt components lay pages out with these same numbers, so the sum here
 * is the height of the drawn page (receipts/SPEC.md and K64).
 */
export const PAGE_GEOMETRY = {
  tillroll: {
    margin: 24, // above and below the roll, on the page colour
    teeth: 4, // the fine teeth at the real start and end of the roll
    torn: 7, // the torn edge where a page continues: 12 wide, 6 high, plus the 1 px edge
    padTop: 20,
    padBottom: 18,
    sectionGap: 14, // between parts
    markerGap: 14, // roll to "1 / 3"
    markerLine: 14, // Geist Mono 11/14
  },
  statement: {
    margin: 24,
    padTop: 20,
    padBottom: 16,
    colsTop: 18, // the column head's space above it, on page 1 only
    groupTop: 12,
    headGap: 10, // group head to its rows
    groupBottom: 14,
    hair: 1,
    footTop: 14, // "1 of 4" sits 14 under the last hairline
    footLine: 14,
  },
} as const;

/** One section (a day, a part, a group): its head's height (0 when it has none), the gap between rows, each row. */
export type SectionMeasure = { head: number; gap: number; rows: number[] };

export type ReceiptMeasure = {
  kind: ReceiptKind;
  /** The whole receipt as one image. */
  single: number;
  /** Page 1 only: the mark, wordmark, title and caption, with the rule under them (Till roll). */
  head: number;
  /** The column line, repeated on every page that has rows; Statement includes its 18 above, dropped after page 1. */
  cols: number;
  sections: SectionMeasure[];
  /**
   * The closing block's pieces in order (By category, Paid from, the total and barcode), each kept whole. They stay
   * together on the last page when they can; a closing block too tall for one page flows over at piece boundaries.
   */
  end: number[];
  /** Statement: the ink stub under the last page (0 for Till roll). */
  stub: number;
};

/** Rows `from` to `to` (exclusive) of one section. */
export type Slice = { section: number; from: number; to: number };

export type PageCut = {
  index: number;
  count: number;
  first: boolean;
  last: boolean;
  slices: Slice[];
  /** The closing pieces on this page, `from` to `to` (exclusive); empty on pages before the end. */
  end: { from: number; to: number };
  height: number;
};

type Unit = { s: number; r: number } | { e: number };
const isRow = (u: Unit): u is { s: number; r: number } => 's' in u;

/** The height of a page holding units [a, b): rows first, then closing pieces. */
function pageHeight(m: ReceiptMeasure, units: Unit[], a: number, b: number, count: number) {
  const first = a === 0;
  const last = b === units.length;
  // The sections this page touches, with how many of their rows; and the closing pieces it holds.
  const touched: { s: number; n: number; sum: number }[] = [];
  let end = 0;
  let lastPiece = false;
  for (let i = a; i < b; i++) {
    const u = units[i];
    if (!isRow(u)) {
      end += m.end[u.e];
      if (u.e === m.end.length - 1) lastPiece = true;
      continue;
    }
    const top = touched[touched.length - 1];
    const h = m.sections[u.s].rows[u.r];
    if (top && top.s === u.s) {
      top.n++;
      top.sum += h;
    } else touched.push({ s: u.s, n: 1, sum: h });
  }
  const rows = touched.length > 0;
  if (m.kind === 'tillroll') {
    const g = PAGE_GEOMETRY.tillroll;
    let h = g.margin * 2 + (first ? g.teeth : g.torn) + (last ? g.teeth : g.torn) + g.padTop + g.padBottom;
    h += (first ? m.head : 0) + (rows ? m.cols : 0) + end;
    if (count > 1) h += g.markerGap + g.markerLine;
    touched.forEach((t, i) => {
      const sec = m.sections[t.s];
      // A part is a column with `gap` between its label and every line.
      h += t.sum + (sec.head > 0 ? sec.head + sec.gap * t.n : sec.gap * (t.n - 1));
      if (i > 0) h += g.sectionGap;
    });
    return h;
  }
  const g = PAGE_GEOMETRY.statement;
  let h = g.margin * 2 + g.padTop + g.padBottom + (first ? m.head : 0) + (rows ? (first ? m.cols : m.cols - g.colsTop) : 0);
  // Every page ends in the foot; the closing block's last group gets a bottom hairline before it.
  h += g.footTop + g.footLine + end;
  if (lastPiece) h += g.groupBottom + g.hair;
  if (last) h += m.stub;
  for (const t of touched) {
    const sec = m.sections[t.s];
    h += g.groupTop + (sec.head > 0 ? sec.head + g.headGap : 0) + t.sum + sec.gap * (t.n - 1) + g.groupBottom + g.hair;
  }
  return h;
}

/**
 * Cuts a measured receipt into pages (K64 › Where pages break):
 * - one page, unchanged, when the whole receipt fits the budget;
 * - otherwise N = ceil(height / budget) pages, more only when N can't hold it;
 * - breaks only between rows, on section (day) boundaries when those can make every page fit, else between rows
 *   of a section (whose head then repeats on the next page);
 * - the closing block stays whole after the last rows; only when it can't (taller than a page leaves room for)
 *   does it flow over, at its piece boundaries;
 * - among the cuts that fit, the most even (least sum of squared page heights);
 * - page 1 alone has the head; every page holds something.
 */
export function paginate(m: ReceiptMeasure, budget = PAGE_BUDGET): PageCut[] {
  const units: Unit[] = [...m.sections.flatMap((sec, s) => sec.rows.map((_, r) => ({ s, r }))), ...m.end.map((_, e) => ({ e }))];
  const R = units.length - m.end.length;
  const one: PageCut[] = [{ index: 0, count: 1, first: true, last: true, slices: m.sections.map((sec, s) => ({ section: s, from: 0, to: sec.rows.length })), end: { from: 0, to: m.end.length }, height: m.single }];
  if (m.single <= budget || R < 1 || units.length < 2) return one;

  const dayStart = (i: number) => i < R && isRow(units[i]) && units[i].r === 0;
  const rowGap = (i: number) => i < R;
  const endGap = (i: number) => i >= R;
  const modes = [
    (i: number) => dayStart(i), // days only, closing block whole
    (i: number) => rowGap(i), // any row, closing block whole
    (i: number) => dayStart(i) || endGap(i), // days only, closing block flows
    (i: number) => rowGap(i) || endGap(i), // any row, closing block flows
  ];
  const start = Math.max(2, Math.ceil(m.single / budget));
  for (let n = start; n <= Math.min(units.length, start + 8); n++) {
    for (const allowed of modes) {
      // Page 1 must start with rows: never a break at 0, and never before the first row's page has one.
      const cut = best(m, units, n, budget, (i) => i > 0 && allowed(i));
      if (cut) return cut;
    }
  }
  return one;
}

/** The most even way to cut into exactly n pages at allowed boundaries, or null when none fits. */
function best(m: ReceiptMeasure, units: Unit[], n: number, budget: number, allowed: (i: number) => boolean): PageCut[] | null {
  const U = units.length;
  const points = [0, ...Array.from({ length: U - 1 }, (_, i) => i + 1).filter(allowed), U];
  const P = points.length;
  // cost[k][j]: least cost to cover units [0, points[j]) in k pages; from[k][j] the previous point.
  const cost = Array.from({ length: n + 1 }, () => new Array<number>(P).fill(Infinity));
  const from = Array.from({ length: n + 1 }, () => new Array<number>(P).fill(-1));
  cost[0][0] = 0;
  for (let k = 1; k <= n; k++) {
    for (let j = 1; j < P; j++) {
      // The last page must end at U; inner pages must not.
      if ((k === n) !== (j === P - 1)) continue;
      // Walk the page's start back from j: it only grows, so stop at the first start that overflows.
      for (let i = j - 1; i >= 0; i--) {
        const h = pageHeight(m, units, points[i], points[j], n);
        if (h > budget) break;
        if (cost[k - 1][i] === Infinity) continue;
        const c = cost[k - 1][i] + h * h;
        if (c < cost[k][j]) {
          cost[k][j] = c;
          from[k][j] = i;
        }
      }
    }
  }
  if (cost[n][P - 1] === Infinity) return null;
  const bounds: number[] = [P - 1];
  for (let k = n, j = P - 1; k > 0; k--) {
    j = from[k][j];
    bounds.unshift(j);
  }
  return bounds.slice(0, -1).map((pi, index) => {
    const a = points[pi];
    const b = points[bounds[index + 1]];
    const slices: Slice[] = [];
    const end = { from: 0, to: 0 };
    for (let i = a; i < b; i++) {
      const u = units[i];
      if (!isRow(u)) {
        if (end.to === end.from) end.from = u.e;
        end.to = u.e + 1;
        continue;
      }
      const top = slices[slices.length - 1];
      if (top && top.section === u.s) top.to = u.r + 1;
      else slices.push({ section: u.s, from: u.r, to: u.r + 1 });
    }
    return { index, count: n, first: a === 0, last: b === U, slices, end, height: pageHeight(m, units, a, b, n) };
  });
}

/** "subtrack-spending-2026-11.png" as page 2: "subtrack-spending-2026-11-2.png". One page keeps the name. */
export function pageFile(file: string, index: number, count: number) {
  if (count < 2) return file;
  const dot = file.lastIndexOf('.');
  return dot < 0 ? `${file}-${index + 1}` : `${file.slice(0, dot)}-${index + 1}${file.slice(dot)}`;
}
