import { Stack as NativeStack } from 'expo-router';
import JSStack, { CardStyleInterpolators, TransitionPresets } from 'expo-router/js-stack';
import { Easing } from 'react-native';

import { motion } from '@/theme/tokens';

const web = process.env.EXPO_OS === 'web';

/**
 * The stack every layout uses. Android gets the native stack (native transitions);
 * the web gets the JavaScript stack, because the native stack doesn't animate in a
 * browser. Screens are declared the same way on both: `<AppStack.Screen name=…>`.
 */
export const AppStack = (web ? JSStack : NativeStack) as typeof NativeStack;

export type Transition = 'push' | 'modal' | 'fade' | 'sheet' | 'none';

// Web push: the new page slides in on the drawer curve while the one behind drifts left
// (React Navigation's iOS-style card); back plays it in reverse, a little quicker.
const drawer = Easing.bezier(...motion.easing.drawer);
const webSpec = {
  open: { animation: 'timing' as const, config: { duration: motion.surface, easing: drawer } },
  close: { animation: 'timing' as const, config: { duration: motion.move + 40, easing: drawer } },
};

/** Screen options for a kind of transition, on whichever platform this is. */
export function transition(kind: Transition, bg: string) {
  if (web) {
    // The JS stack disables transitions on web unless `animation` is set, so every kind sets it explicitly.
    const base = { headerShown: false, cardStyle: { backgroundColor: bg }, animation: 'default' as const };
    switch (kind) {
      case 'push':
        return { ...base, ...TransitionPresets.SlideFromRightIOS, transitionSpec: webSpec, gestureEnabled: true };
      case 'modal':
        return { ...base, ...TransitionPresets.ModalSlideFromBottomIOS, transitionSpec: webSpec };
      case 'fade':
        return { ...base, cardStyleInterpolator: CardStyleInterpolators.forFadeFromCenter, transitionSpec: webSpec };
      case 'sheet':
        // Sheets animate themselves (Sheet component); the route just appears over the page.
        return { headerShown: false, animation: 'none' as const, presentation: 'transparentModal' as const, cardStyle: { backgroundColor: 'transparent' }, cardOverlayEnabled: false, cardStyleInterpolator: CardStyleInterpolators.forNoAnimation };
      case 'none':
        return { ...base, animation: 'none' as const };
    }
  }
  const base = { headerShown: false, contentStyle: { backgroundColor: bg } };
  switch (kind) {
    case 'push':
      return { ...base, animation: 'slide_from_right' as const };
    case 'modal':
      return { ...base, animation: 'slide_from_bottom' as const };
    case 'fade':
      return { ...base, animation: 'fade' as const };
    case 'sheet':
      return { headerShown: false, presentation: 'transparentModal' as const, animation: 'none' as const, contentStyle: { backgroundColor: 'transparent' } };
    case 'none':
      return { ...base, animation: 'none' as const };
  }
}
