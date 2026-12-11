/**
 * When Home's entrance (the dial's sweep, the figure's count) plays again. Pure, so the policy is testable.
 * Never on a blur: Home can stay visible under a sheet or a sliding screen, and must not empty under it.
 */
export type ReplayEvent = { kind: 'mount'; played: boolean } | { kind: 'month' } | { kind: 'foreground'; onHome: boolean } | { kind: 'route'; from: string | null; to: string };

// Home's sibling tabs, by their first path segment. Coming back from one of these is a tab switch.
const TABS = new Set(['calendar', 'insights', 'settings']);
const tabOf = (path: string) => path.split('/').filter(Boolean)[0] ?? '';

export function shouldReplay(e: ReplayEvent): boolean {
  switch (e.kind) {
    case 'mount':
      // A remount while Home shows (the eye flip, a currency change) starts at rest.
      return !e.played;
    case 'month':
      return true;
    case 'foreground':
      return e.onHome;
    case 'route':
      // Back to Home from another tab, not from a pushed screen or a sheet over Home.
      return e.to === '/' && e.from !== null && e.from !== '/' && TABS.has(tabOf(e.from));
  }
}
