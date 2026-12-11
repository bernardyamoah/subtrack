import { usePathname } from 'expo-router';
import { useEffect, useEffectEvent, useRef } from 'react';
import { AppState } from 'react-native';

import { shouldReplay } from '@/domain/replay';

// Keys whose entrance has played; a remount of the same key starts at rest.
const played = new Set<string>();
/** Whether `key` has already played: a mount now starts at rest. */
export const playedNow = (key: string) => played.has(key);

/**
 * Plays Home's entrance (`play`) on a first mount, a new `key` (month), a return to the app while on Home, and a
 * switch back to Home from another tab; see `shouldReplay`. Never resets anything on a blur.
 */
export function useFocusPlay(key: string | undefined, play: () => void) {
  const path = usePathname();
  const prev = useRef<string | null>(null);
  // An effect event: the AppState and route listeners always call the latest `play` (today's value, reduce, clock).
  const run = useEffectEvent(() => {
    if (key === undefined) return;
    played.add(key);
    play();
  });

  useEffect(() => {
    if (key !== undefined && shouldReplay({ kind: 'mount', played: played.has(key) })) run();
  }, [key]);

  useEffect(() => {
    const from = prev.current;
    prev.current = path;
    if (shouldReplay({ kind: 'route', from, to: path })) run();
  }, [path]);

  useEffect(() => {
    let last = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      if (last === 'background' && next === 'active' && shouldReplay({ kind: 'foreground', onHome: prev.current === '/' })) run();
      last = next;
    });
    return () => sub.remove();
  }, []);
}
