import * as Haptics from 'expo-haptics';

// One vocabulary of touch feedback for the whole app. Android/iOS only; silent on web.
// Light for presses, selection for changing a choice, notifications for outcomes.
const on = process.env.EXPO_OS !== 'web';

export const haptic = {
  /** A button or card going down under the finger. */
  press: () => on && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  /** Picking an option: a toggle, chip, tab, segment, radio row. */
  select: () => on && Haptics.selectionAsync(),
  /** Something was saved or done. */
  success: () => on && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  /** Something was removed, or a destructive step is being confirmed. */
  warn: () => on && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  /** A heavier thump for a committed gesture (swipe away, stamp). */
  thud: () => on && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
};
