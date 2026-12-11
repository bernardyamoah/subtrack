import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

// One vocabulary of touch feedback for the whole app. Android/iOS only; silent on web.
// Light for presses, selection for changing a choice, notifications for outcomes.
const on = process.env.EXPO_OS !== 'web';
const A = Haptics.AndroidHaptics;

// Android's own named effects (API 30+) are crisper than its impact emulation on most phones; older ones use `ios`.
const named30 = Platform.OS === 'android' && Number(Platform.Version) >= 30;
const named = (android: Haptics.AndroidHaptics, ios: () => Promise<void>) => () => {
  if (!on) return;
  const fallback = () => ios().catch(() => {});
  if (named30) Haptics.performAndroidHapticsAsync(android).catch(fallback);
  else fallback();
};

export const haptic = {
  /** A button or card going down under the finger. */
  press: () => on && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  /** Picking an option: a toggle, chip, tab, segment, radio row. */
  select: () => on && Haptics.selectionAsync(),
  /** Something was saved or done. */
  success: () => on && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  /** Something was removed, or a destructive step is being confirmed. */
  warn: () => on && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  /** Something failed (a connection that didn't go through). */
  error: () => on && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  /** A heavier thump for a committed gesture (swipe away, stamp). */
  thud: () => on && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  /** The lightest tap: picking a plain thing, a step with nothing on it. */
  nudge: named(A.Clock_Tick, () => Haptics.selectionAsync()),
  /** A firmer tick: landing on something that matters (a charge day). */
  tick: named(A.Segment_Tick, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  /** A drag taking hold, and letting go. */
  grab: named(A.Gesture_Start, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  release: named(A.Gesture_End, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft)),
  /** Reaching a good moment mid-gesture (payday). */
  confirm: named(A.Confirm, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** A long press opening something weighty: two pulses, 60ms apart. */
  buzz: () => {
    if (!on) return;
    named(A.Long_Press, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium))();
    setTimeout(named(A.Clock_Tick, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)), 60);
  },
};
