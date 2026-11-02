import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { accent, border, elevation, layout, motion } from '@/theme/tokens';

const tabs = {
  index: { label: 'Home', ios: 'house', iosOn: 'house.fill', android: 'home' },
  calendar: { label: 'Calendar', ios: 'calendar', iosOn: 'calendar', android: 'calendar_month' },
  insights: { label: 'Insights', ios: 'chart.bar', iosOn: 'chart.bar.fill', android: 'bar_chart' },
  settings: { label: 'Settings', ios: 'gearshape', iosOn: 'gearshape.fill', android: 'settings' },
} as const;

const BAR = 64; // capsule height
const PAD = 6;
const H = BAR - PAD * 2; // tab height
const PILL = H - 6; // the active pill: a little shorter than the tab so it reads as a pill, not a circle
const INSET = 2; // pill inset from the tab's sides
// The gooey pill: the edge heading to the new tab is quick and firm, the edge leaving is slow and soft,
// so it stretches toward its target, thins while stretched, then catches up with a little wobble.
const LEAD = { stiffness: 520, damping: 34, mass: 0.7 };
const TRAIL = { stiffness: 170, damping: 15, mass: 1 };

function Tab({ label, ios, iosOn, android, active, ink, soft, onPress, onX }: { label: string; ios: string; iosOn: string; android: string; active: boolean; ink: string; soft: string; onPress: () => void; onX: (x: number, w: number) => void }) {
  const on = useDerivedValue(() => withTiming(active ? 1 : 0, { duration: motion.fast }), [active]);
  const text = useAnimatedStyle(() => ({ color: interpolateColor(on.get(), [0, 1], [soft, ink]) }));
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onLayout={(e) => onX(e.nativeEvent.layout.x, e.nativeEvent.layout.width)}
      onPress={onPress}
      style={{ flex: 1, height: H, alignItems: 'center', justifyContent: 'center', gap: 2, zIndex: 1 }}>
      {/* Outline when idle, filled when active (the symbol can't tween, so it switches). */}
      <Icon ios={(active ? iosOn : ios) as never} android={android as never} size={22} color={active ? ink : soft} />
      <Animated.Text style={[{ fontFamily: 'DMSans_600SemiBold', fontSize: 10 }, text]}>{label}</Animated.Text>
    </Pressable>
  );
}

/**
 * One solid capsule, like ChatGPT's composer: quiet monochrome tabs on the left, the
 * one primary action (＋) as a round accent button inside the pill on the right.
 * The active tab sits on a soft tinted pill that travels gooey-style. Pages still
 * switch instantly; only the pill moves (reduced motion: it jumps).
 */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const routes = state.routes.filter((r) => r.name in tabs);
  const activeKey = state.routes[state.index]?.key;
  const activeIndex = Math.max(
    0,
    routes.findIndex((r) => r.key === activeKey),
  );
  // Each tab's measured x and width: tabs share the row equally, so the pill follows whatever width they get.
  const [xs, setXs] = useState<{ x: number; w: number }[]>([]);
  const ready = xs.length === routes.length && xs.every((x) => x !== undefined);

  const left = useSharedValue(0);
  const right = useSharedValue(0);
  useEffect(() => {
    if (!ready) return;
    const l = xs[activeIndex].x + INSET;
    const r = xs[activeIndex].x + xs[activeIndex].w - INSET;
    if (reduce || right.get() === 0) {
      left.set(l);
      right.set(r);
      return;
    }
    const goingRight = l > left.get();
    left.set(withSpring(l, goingRight ? TRAIL : LEAD));
    right.set(withSpring(r, goingRight ? LEAD : TRAIL));
  }, [activeIndex, ready, xs, reduce, left, right]);

  const pill = useAnimatedStyle(() => {
    const rest = xs.length ? xs[activeIndex].w - INSET * 2 : 1;
    const w = Math.max(rest, right.get() - left.get());
    const stretch = Math.min(1, (w - rest) / (rest * 2.5));
    const h = PILL * (1 - 0.22 * stretch);
    return { left: left.get(), width: w, height: h, top: (H - h) / 2, borderRadius: h / 2 };
  });

  // Mood A tokens, like every other surface: surface fill, ink outline, hard offset shadow.
  const ink = c.ink;
  const soft = c.inkSoft;
  const surface = c.surface;

  const item = (route: (typeof routes)[number], i: number) => (
    <Tab
      key={route.key}
      {...tabs[route.name as keyof typeof tabs]}
      active={i === activeIndex}
      ink={ink}
      soft={soft}
      onX={(x, w) =>
        setXs((prev) => {
          if (prev[i]?.x === x && prev[i]?.w === w) return prev;
          const next = [...prev];
          next[i] = { x, w };
          return next;
        })
      }
      onPress={() => {
        if (i !== activeIndex) haptic.select();
        navigateToTab(route.key);
      }}
    />
  );

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: Math.max(insets.bottom, 12), alignItems: 'center' }}>
      <View
        accessibilityRole="tablist"
        style={{
          width: '100%',
          maxWidth: layout.maxWidth - 8,
          height: BAR,
          borderRadius: BAR / 2,
          backgroundColor: surface,
          borderWidth: border.width,
          borderColor: c.line,
          boxShadow: `0 ${elevation.offset}px 0 ${c.shadow}`,
          flexDirection: 'row',
          alignItems: 'center',
          paddingLeft: PAD,
          paddingRight: PAD + 2,
        }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginRight: 8 }}>
          {ready && <Animated.View pointerEvents="none" style={[{ position: 'absolute', backgroundColor: c.paper2, borderWidth: border.soft, borderColor: c.line }, pill]} />}
          {routes.map(item)}
        </View>
        {/* The one primary action, inside the pill on the right (where ChatGPT puts send/voice). */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add"
          onPress={() => {
            haptic.press();
            router.push('/add');
          }}
          style={({ pressed }) => ({
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: accent.sun,
            borderWidth: border.width,
            borderColor: accent.lineOnAccent,
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ scale: pressed ? 0.94 : 1 }],
          })}>
          <Icon ios="plus" android="add" size={26} color={accent.onAccent} />
        </Pressable>
      </View>
    </View>
  );
}
