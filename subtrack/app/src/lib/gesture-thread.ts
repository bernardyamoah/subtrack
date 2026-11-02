import { scheduleOnRN } from 'react-native-worklets';

/**
 * Gestures run their callbacks on the UI thread on phones (smooth even when JS is busy),
 * and on the JS thread on web (where worklet callbacks didn't fire for us). Use with
 * `.runOnJS(GESTURE_JS)` and mark callbacks `'worklet'`.
 */
export const GESTURE_JS = process.env.EXPO_OS === 'web';

/** Call React-side code (state, navigation, haptics) from a gesture callback. Once per event, never per frame. */
export function toJS<A extends unknown[]>(fn: (...args: A) => void, ...args: A) {
  'worklet';
  if (GESTURE_JS) fn(...args);
  else scheduleOnRN(fn, ...args);
}
