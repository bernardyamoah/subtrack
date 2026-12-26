import { isOnboarded } from '@/data/onboarding';

/**
 * The link that opens the app waits until the first run is done. Android also replays that link when the
 * app restarts itself, so without this "Wipe everything" could come back to an emptied screen, not Welcome.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  return initial && !isOnboarded() ? '/onboarding' : path;
}
