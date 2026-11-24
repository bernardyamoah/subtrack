import { AppState, Linking } from 'react-native';
import { useEffect, useRef, useState } from 'react';

import { shortcutLast } from '@/data/sms-inbox';

// iOS hands payment texts over through a Shortcuts personal automation (BRIEF.md › I): "When I get a message that
// contains GHS", Run Immediately, subtrack's "Add payment text [Message] from [Sender]".

/** Shortcuts has no deep link into "new automation": this opens the app where the person left it. */
export const openShortcuts = () => Linking.openURL('shortcuts://').catch(() => {});

/** Messages with "GHS 1 test" filled in. Sending it to their own number is theirs to do. */
export const sendTest = () => Linking.openURL('sms:&body=GHS%201%20test').catch(() => {});

export type ShortcutLast = ReturnType<typeof shortcutLast>;

/** The last text the Shortcut handed over, re-read when the app comes back to the front and every `everyMs`. */
export function useShortcutLast(everyMs = 0): ShortcutLast {
  const [last, setLast] = useState<ShortcutLast>(() => shortcutLast());
  const prev = useRef(last);
  useEffect(() => {
    const read = () => {
      const now = shortcutLast();
      // Only a new text changes state, so the screen doesn't redraw every tick.
      if (now?.at !== prev.current?.at || now?.count !== prev.current?.count) {
        prev.current = now;
        setLast(now);
      }
    };
    const sub = AppState.addEventListener('change', (s) => s === 'active' && read());
    const t = everyMs ? setInterval(read, everyMs) : null;
    return () => {
      sub.remove();
      if (t) clearInterval(t);
    };
  }, [everyMs]);
  return last;
}

/** "Today 08:10", "Yesterday 18:02", "Mon 09:15", "12 Nov 09:15". */
export function whenLabel(ms: number, time = true) {
  const d = new Date(ms);
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(new Date()) - start(d)) / 86_400_000);
  const hm = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const day = days === 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 7 ? d.toLocaleDateString('en-GB', { weekday: 'short' }) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  if (!time) return days === 0 ? hm : day;
  return `${day} ${hm}`;
}

/** "2 min ago", "3 h ago", or the day: how long since the last text, for the status card. */
export function agoLabel(ms: number) {
  const min = Math.floor((Date.now() - ms) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 12 * 60) return `${Math.floor(min / 60)} h ago`;
  return whenLabel(ms);
}
