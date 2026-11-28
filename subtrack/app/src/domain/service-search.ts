// Pick service search (M21s, M21n; design/BRIEF.md › Pick service search). Pure; tested in node.
//
// Ranked: the whole name, then the start of the name, an alias, the start of a word, inside a word, a category word,
// then one-letter typos (words of four letters or more). Nothing matches the whole query: "Did you mean" looks for
// its words one at a time.

export type Searchable = { slug: string; name: string; category: string; popular?: boolean };
/** A result: the service, its score, and the stretch of its name the query matched (for bold), if any. */
export type Hit<T> = { item: T; score: number; mark?: [number, number] };

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Edits between two words, a swap of neighbours counting as one (optimal string alignment). */
export function edits(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/** One letter off: a typo in a word of four letters or more, or in the start of a longer one ("spotfy", "netflx"). */
const typo = (q: string, word: string) => q.length >= 4 && (edits(q, word) <= 1 || (word.length > q.length && edits(q, word.slice(0, q.length)) <= 1));

function score<T extends Searchable>(item: T, q: string, aliases: Record<string, string[]>, words: Record<string, string[]>): Hit<T> | null {
  const name = norm(item.name);
  const parts = name.split(' ');
  const at = item.name.toLowerCase().indexOf(q);
  const mark: [number, number] | undefined = at >= 0 ? [at, at + q.length] : undefined;
  let best = 0;
  if (name === q) best = 100;
  else if (name.startsWith(q)) best = 90;
  const alias = aliases[item.slug] ?? [];
  if (alias.some((a) => a === q)) best = Math.max(best, 95);
  else if (q.length >= 2 && alias.some((a) => a.startsWith(q))) best = Math.max(best, 75);
  if (parts.some((w) => w.startsWith(q))) best = Math.max(best, 80);
  if (q.length >= 2 && name.includes(q)) best = Math.max(best, 60);
  if (q.length >= 3 && (words[item.category] ?? []).some((w) => w.startsWith(q))) best = Math.max(best, 50);
  if (!best && (typo(q, name) || parts.some((w) => typo(q, w)) || alias.some((a) => typo(q, a)))) best = 40;
  return best ? { item, score: best, mark: best >= 60 ? mark : undefined } : null;
}

/**
 * Services for a query, best first: by score, then popular ones, then the shorter name. `near` ("Did you mean")
 * is only filled when nothing matches the whole query: services matching any one of its words.
 */
export function searchServices<T extends Searchable>(items: T[], query: string, opts: { aliases?: Record<string, string[]>; categoryWords?: Record<string, string[]> } = {}): { hits: Hit<T>[]; near: T[] } {
  const q = norm(query);
  if (!q) return { hits: [], near: [] };
  const aliases = opts.aliases ?? {};
  const words = opts.categoryWords ?? {};
  const rank = (a: Hit<T>, b: Hit<T>) => b.score - a.score || Number(!!b.item.popular) - Number(!!a.item.popular) || a.item.name.length - b.item.name.length || a.item.name.localeCompare(b.item.name);
  const hits = items.map((i) => score(i, q, aliases, words)).filter((h): h is Hit<T> => !!h).sort(rank);
  if (hits.length) return { hits, near: [] };
  const seen = new Set<string>();
  const near = q
    .split(' ')
    .filter((w) => w.length >= 3)
    .flatMap((w) => items.map((i) => score(i, w, aliases, {})).filter((h): h is Hit<T> => !!h && h.score >= 40))
    .sort(rank)
    .map((h) => h.item)
    .filter((i) => !seen.has(i.slug) && !!seen.add(i.slug))
    .slice(0, 3);
  return { hits: [], near };
}

/** "kwesi gym" as a name: "Kwesi Gym". Keeps a word typed in capitals ("MTN") as it is. */
export const asName = (typed: string) =>
  typed
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) => (w === w.toLowerCase() ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
