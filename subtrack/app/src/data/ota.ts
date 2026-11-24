import 'expo-sqlite/localStorage/install';
import * as Updates from 'expo-updates';
import { AppState } from 'react-native';

import { showToast } from '@/components/toast';

// Over-the-air updates (EAS Update, channel "production"). The app checks at launch on its own
// (app.json `updates.checkAutomatically`); this also checks each time it comes back to the front,
// downloads quietly, and swaps to the new version the next time you return to the app, so it never
// reloads under your finger. Off in dev builds and on web, where expo-updates isn't running.

const SEEN = 'subtrack.ota.seen';

let ready = false;
let checking = false;

/** "Updated", once, the first time the app opens on an update it hasn't run before. */
function sayIfNew() {
  const id = Updates.isEmbeddedLaunch ? null : Updates.updateId;
  const seen = localStorage.getItem(SEEN);
  if (!id || id === seen) return;
  localStorage.setItem(SEEN, id);
  // The very first update on a phone is said too: the APK it replaced had no id to compare.
  setTimeout(() => showToast('Updated'), 1200);
}

async function check() {
  if (checking || ready) return;
  checking = true;
  try {
    const { isAvailable } = await Updates.checkForUpdateAsync();
    if (isAvailable) ready = (await Updates.fetchUpdateAsync()).isNew;
  } catch {
    // Offline or the server is down: try again next time.
  } finally {
    checking = false;
  }
}

/** Returns the stop function, for a useEffect. */
export function startUpdateWatch() {
  if (!Updates.isEnabled || __DEV__) return () => {};
  sayIfNew();
  check();
  let last = AppState.currentState;
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active' && last !== 'active') {
      if (ready) Updates.reloadAsync().catch(() => null);
      else check();
    }
    last = state;
  });
  return () => sub.remove();
}
