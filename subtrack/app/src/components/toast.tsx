import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { create } from 'zustand';
import Animated, { Easing, FadeIn, FadeOut, SlideInDown, SlideOutDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { useFloat } from '@/components/ink';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { accent, fonts, layout, motion, radius } from '@/theme/tokens';
import { haptic } from '@/lib/haptics';

type Toast = { id: number; message: string; tone: 'done' | 'deleted'; undo?: () => void };

// The one toast on screen (or none). Mounted once at the root, raised from anywhere.
const useToast = create<{ current: Toast | null }>()(() => ({ current: null }));
const set = (t: Toast | null) => useToast.setState({ current: t });

/** Show a short confirmation after something was saved or deleted, with an optional Undo. */
export function showToast(message: string, opts: { tone?: Toast['tone']; undo?: () => void } = {}) {
  const tone = opts.tone ?? 'done';
  if (tone === 'deleted') haptic.warn();
  else haptic.success();
  set({ id: Date.now(), message, tone, undo: opts.undo });
}

const SHOW_MS = 4000;
const drawer = Easing.bezier(...motion.easing.drawer);

/**
 * Mounted once at the root so a toast outlives the screen that raised it. Ink: a `hero` pill with `heroInk`
 * text; done is a `sun` check, deleted a `heroFill` bin. Float shadow in light, `heroLine` edge in dark.
 * Enters and leaves by the bottom edge on the drawer curve (leaving faster); reduced motion fades.
 */
export function Toaster() {
  const t = useToast((s) => s.current);
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const { c } = useTheme();
  const float = useFloat(c.heroLine);

  useEffect(() => {
    if (!t) return;
    const h = setTimeout(() => useToast.getState().current?.id === t.id && set(null), SHOW_MS);
    return () => clearTimeout(h);
  }, [t]);

  if (!t) return null;
  const deleted = t.tone === 'deleted';
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 96, alignItems: 'center' }}>
      <Animated.View
        key={t.id}
        entering={reduce ? FadeIn.duration(motion.fast) : SlideInDown.duration(motion.surface).easing(drawer)}
        exiting={reduce ? FadeOut.duration(motion.fast) : SlideOutDown.duration(motion.base).easing(drawer)}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={[
          {
            maxWidth: layout.maxWidth - 8,
            minHeight: 52,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingVertical: 8,
            paddingLeft: 10,
            paddingRight: t.undo ? 8 : 18,
            borderRadius: radius.pill,
            backgroundColor: c.hero,
          },
          float,
        ]}>
        <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: deleted ? c.heroFill : accent.sun }}>
          <Icon ios={deleted ? 'trash' : 'checkmark'} android={deleted ? 'delete' : 'check'} size={15} color={deleted ? c.heroInk : accent.onSun} />
        </View>
        <Text variant="body" color={c.heroInk} style={{ flexShrink: 1 }} numberOfLines={2}>
          {t.message}
        </Text>
        {t.undo && (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => {
              t.undo?.();
              set(null);
            }}
            style={({ pressed }) => ({ height: 36, justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: c.heroFill, opacity: pressed ? 0.7 : 1 })}>
            <Text variant="body" color={c.heroInk} style={{ fontFamily: fonts.bodySemi }}>
              Undo
            </Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}
