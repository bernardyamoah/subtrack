import 'expo-sqlite/localStorage/install';

// "Wipe everything" ends by restarting the app, but a scan or Gmail read already under way can save
// something in the moment before the restart, or the app can be closed halfway. So the wipe is marked
// on disk first, and the next start (index.js, before any store loads) finishes it.

const MARK = 'subtrack.wiping';
/** Which update last said "Updated": not yours, and without it the app would say it again. */
const KEEP = 'subtrack.ota.seen';

export const markWipe = () => localStorage.setItem(MARK, '1');

/** The first run is done, so what's saved from here is new. */
export const clearWipeMark = () => localStorage.removeItem(MARK);

/** SQLite only marks deleted rows as free, so their text stays in the file until it is rebuilt. */
function clearTraces() {
  if (process.env.EXPO_OS === 'web') return; // the browser's own storage
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- the web build must not load it
    const { openDatabaseSync } = require('expo-sqlite') as typeof import('expo-sqlite');
    // Its own connection, so closing it leaves the app's storage open.
    const db = openDatabaseSync('ExpoSQLiteStorage', { useNewConnection: true });
    db.execSync('VACUUM');
    db.closeSync();
  } catch (e) {
    console.warn('[wipe] could not rebuild the file', String(e)); // the rows are gone either way
  }
}

export function finishWipe() {
  if (!localStorage.getItem(MARK)) return;
  const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!);
  // The mark goes last, so a start cut short here is finished by the one after.
  for (const k of keys) if (k.startsWith('subtrack.') && k !== KEEP && k !== MARK) localStorage.removeItem(k);
  clearTraces();
  clearWipeMark();
}
