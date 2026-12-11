/**
 * How a money string changes, for NumberRoll. The currency prefix lines up from the left, the number and any suffix
 * from the right, so "GH₵ 59" to "GH₵ 260" keeps "GH₵ ", changes the last two digits and adds one. Pure.
 */
export type RollCell = { ch: string; /** The cell's stable key: its place in the prefix, the number or the suffix. */ key: string; changed: boolean };

/** +1 when the number went up, -1 when down, 0 when the digits are the same (or there are none). */
export function rollDir(prev: string, next: string): 1 | -1 | 0 {
  const a = Number(prev.replace(/\D/g, '') || 0);
  const b = Number(next.replace(/\D/g, '') || 0);
  // A minus sign (− or -) flips the reading.
  const sa = /[−-]/.test(prev) ? -a : a;
  const sb = /[−-]/.test(next) ? -b : b;
  return sb > sa ? 1 : sb < sa ? -1 : 0;
}

// Leading non-digits, the number (digits and what separates them), trailing non-digits.
const parts = (t: string) => {
  const m = /^(\D*)(.*?\d)?(\D*)$/u.exec(t);
  return m ? [[...(m[1] ?? '')], [...(m[2] ?? '')], [...(m[3] ?? '')]] : [[...t], [], []];
};

/** Each character of `next`, keyed by its place, and whether it differs from `prev`'s character in that place. */
export function rollCells(prev: string, next: string): RollCell[] {
  const [p0, n0, s0] = parts(prev);
  const [p1, n1, s1] = parts(next);
  return [
    ...p1.map((ch, i) => ({ ch, key: `p${i}`, changed: p0[i] !== ch })),
    ...n1.map((ch, i) => {
      const at = n1.length - 1 - i;
      return { ch, key: `n${at}`, changed: n0[n0.length - 1 - at] !== ch };
    }),
    ...s1.map((ch, i) => {
      const at = s1.length - 1 - i;
      return { ch, key: `s${at}`, changed: s0[s0.length - 1 - at] !== ch };
    }),
  ];
}
