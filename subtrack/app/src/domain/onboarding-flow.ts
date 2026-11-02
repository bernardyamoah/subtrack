// The onboarding branches after step 2, as pure functions so every combination is testable.

export type Source = 'sms' | 'gmail';
export const SOURCE_ORDER: Source[] = ['sms', 'gmail'];

export type Next = { to: 'source'; source: Source } | { to: 'ai' } | { to: 'scan' } | { to: 'home' };
/** Where a step is: a source's explainer, or the "Use AI?" step that comes last. */
export type At = Source | 'sources' | 'ai';

/** Picked sources in the order their explainers run: SMS first, it's the main source. */
export const ordered = (picked: Source[]) => SOURCE_ORDER.filter((s) => picked.includes(s));

/** "Step 1 of 2": one step per source, then "Use AI?" unless it's already on (`ai` false). */
export function stepLabel(chosen: Source[], at: At, ai = true) {
  const total = chosen.length + (ai ? 1 : 0);
  const n = at === 'sources' ? 0 : at === 'ai' ? total : 1 + chosen.indexOf(at);
  return `Step ${n} of ${total}`;
}

/**
 * After a step is done (connected or skipped): the next chosen source, then "Use AI?" (unless
 * it's already on), then the scan; or Home if nothing connected.
 */
export function nextAfter(chosen: Source[], connected: Source[], at: At, ai = true): Next {
  if (at !== 'ai') {
    const rest = at === 'sources' ? chosen : chosen.slice(chosen.indexOf(at) + 1);
    if (rest.length) return { to: 'source', source: rest[0] };
    if (connected.length && ai) return { to: 'ai' };
  }
  return connected.length ? { to: 'scan' } : { to: 'home' };
}
