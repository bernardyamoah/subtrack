import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { create } from 'zustand';
import Animated, { Easing, FadeOut, SlideInDown, SlideOutDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { accent, border, motion, radius } from '@/theme/tokens';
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

/** Mounted once at the root so a toast outlives the screen that raised it. Enters and leaves by the bottom edge. */
export function Toaster() {
  const t = useToast((s) => s.current);
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!t) return;
    const h = setTimeout(() => useToast.getState().current?.id === t.id && set(null), SHOW_MS);
    return () => clearTimeout(h);
  }, [t]);

  if (!t) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 96 }}>
      <Animated.View
        key={t.id}
        entering={reduce ? undefined : SlideInDown.duration(motion.surface).easing(drawer)}
        exiting={reduce ? FadeOut.duration(motion.fast) : SlideOutDown.duration(motion.base).easing(drawer)}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingVertical: 12,
          paddingLeft: 14,
          paddingRight: 8,
          borderRadius: radius.md,
          backgroundColor: '#1E1712',
          borderWidth: border.width,
          borderColor: '#1E1712',
          boxShadow: '0 4px 0 #00000040',
        }}>
        <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: t.tone === 'deleted' ? accent.tomato : accent.mint }}>
          <Icon ios={t.tone === 'deleted' ? 'trash' : 'checkmark'} android={t.tone === 'deleted' ? 'delete' : 'check'} size={15} color={accent.onAccent} />
        </View>
        <Text variant="name" color="#FFF4E0" style={{ flex: 1, fontSize: 15 }} numberOfLines={2}>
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
            style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: accent.sun }}>
            <Text variant="name" color={accent.onAccent} style={{ fontSize: 14 }}>
              Undo
            </Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}
