import { createContext, use, useEffect, useState, type ReactNode, type RefObject } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFloat } from '@/components/ink';
import { Text } from '@/components/text';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { layout, motion, radius, space } from '@/theme/tokens';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';
import { haptic } from '@/lib/haptics';

const drawer = Easing.bezier(...motion.easing.drawer);
const out = Easing.bezier(...motion.easing.out);
const DISMISS = 120; // px dragged down that commits a close
const FLICK = 800; // px/s

const SheetContext = createContext<{ close: (then?: () => void) => void }>({ close: (then) => (then ? then() : goBack()) });
/** Inside a sheet: `close()` slides it down first, then leaves (or runs `then`). */
export const useSheet = () => use(SheetContext);

/**
 * Bottom sheet route body. Used with `presentation: 'transparentModal'` so the page
 * underneath stays visible on every platform (native form sheets don't exist on web).
 * Ink: `surface`, top corners radius 20, a 36 x 4 `fill` grab handle; the float shadow in light, a hairline
 * edge in dark. Enters from the bottom on the drawer curve (300ms) over a fading scrim and leaves faster
 * (240ms); drag the top down to dismiss (rubber-bands upward, flick or 120px commits, and a flick keeps its speed); tap the scrim to
 * close. Reduced motion: it fades. No title when the rows say what the sheet is for.
 * `tall` fixes the height for long forms; otherwise it fits its content.
 */
export function Sheet({
  title,
  children,
  footer,
  tall,
  closeRef,
  onDismiss,
}: {
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  tall?: boolean;
  closeRef?: RefObject<((then?: () => void) => void) | null>;
  /** For an in-page drawer: called once it has slid away (instead of leaving the route). */
  onDismiss?: () => void;
}) {
  const { c } = useTheme();
  const float = useFloat(c.aHairline);
  const insets = useSafeAreaInsets();
  const { height: screenH } = useWindowDimensions();
  const reduce = useReducedMotion();
  const [h, setH] = useState(screenH);
  const y = useSharedValue(reduce ? 0 : screenH);
  const scrim = useSharedValue(0);
  const fade = useSharedValue(reduce ? 0 : 1);

  useEffect(() => {
    scrim.set(withTiming(1, { duration: motion.base, easing: out }));
    if (reduce) fade.set(withTiming(1, { duration: motion.base }));
    else y.set(withTiming(0, { duration: motion.surface, easing: drawer }));
  }, [reduce, scrim, y, fade]);

  // `v`: a flick's speed (px/s), so the sheet leaves at the finger's pace instead of restarting from rest.
  const close = (then?: () => void, v = 0) => {
    // An explicit follow-up wins; otherwise an in-page drawer reports it was dismissed, and a route sheet leaves.
    const leave = () => (then ? then() : onDismiss ? onDismiss() : goBack());
    scrim.set(withTiming(0, { duration: motion.base, easing: out }));
    if (reduce) fade.set(withTiming(0, { duration: motion.fast }));
    else if (v) y.set(withSpring(h + 40, { velocity: v, dampingRatio: 1, duration: motion.base + 40 }));
    else y.set(withTiming(h + 40, { duration: motion.base + 40, easing: drawer }));
    setTimeout(leave, motion.base + 40);
  };
  // Lets the screen that owns the sheet close it animated (e.g. after a save confirmed in a dialog).
  useEffect(() => {
    if (closeRef) closeRef.current = close;
  });

  const dismiss = (v: number) => {
    haptic.release();
    close(undefined, v);
  };
  const drag = Gesture.Pan()
    .runOnJS(GESTURE_JS)
    .onUpdate((e) => {
      'worklet';
      // Down follows the finger; up resists (rubber band) since there's nowhere to go.
      y.set(e.translationY > 0 ? e.translationY : -Math.sqrt(-e.translationY) * 3);
    })
    .onEnd((e) => {
      'worklet';
      if (e.translationY > DISMISS || e.velocityY > FLICK) toJS(dismiss, Math.max(0, e.velocityY));
      else y.set(withSpring(0, { duration: 300, dampingRatio: 1, velocity: e.velocityY }));
    });

  const panel = useAnimatedStyle(() => ({ opacity: reduce ? fade.get() : 1, transform: [{ translateY: y.get() }] }));
  const back = useAnimatedStyle(() => ({ opacity: scrim.get() * Math.max(0, 1 - y.get() / Math.max(h, 1)) }));

  return (
    <SheetContext value={{ close }}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: 'rgba(17,17,19,0.4)' }, back]}>
          <Pressable accessibilityLabel="Close" style={{ flex: 1 }} onPress={() => close()} />
        </Animated.View>
        <Animated.View
          onLayout={(e) => setH(e.nativeEvent.layout.height)}
          accessibilityViewIsModal
          style={[
            {
              width: '100%',
              maxWidth: layout.maxWidth + 40,
              alignSelf: 'center',
              maxHeight: '94%',
              height: tall ? '88%' : undefined,
              backgroundColor: c.aRaised,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              borderCurve: 'continuous',
              paddingBottom: insets.bottom + 16,
            },
            float,
            { borderBottomWidth: 0 },
            panel,
          ]}>
          <GestureDetector gesture={drag}>
            <View style={{ paddingTop: 8, paddingBottom: title ? 4 : 8, alignItems: 'center', gap: 12 }}>
              <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: c.aFill }} />
              {title && (
                <Text variant="heading" accessibilityRole="header">
                  {title}
                </Text>
              )}
            </View>
          </GestureDetector>
          <ScrollView style={{ flexGrow: tall ? 1 : 0 }} contentContainerStyle={{ paddingHorizontal: space.gutter, paddingTop: 8, paddingBottom: 12, gap: 16 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer && <View style={{ paddingHorizontal: space.gutter, paddingTop: 8, gap: 12, alignItems: 'center' }}>{footer}</View>}
        </Animated.View>
      </View>
    </SheetContext>
  );
}
