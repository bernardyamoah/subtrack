import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { fonts, layout, radius } from '@/theme/tokens';

type Glyph = Pick<ComponentProps<typeof Icon>, 'ios' | 'android'>;

const tabs = {
  index: { label: 'Home', ios: 'house', iosOn: 'house.fill', android: 'home' },
  calendar: { label: 'Calendar', ios: 'calendar', iosOn: 'calendar', android: 'calendar_month' },
  insights: { label: 'Insights', ios: 'chart.bar', iosOn: 'chart.bar.fill', android: 'bar_chart' },
  settings: { label: 'Settings', ios: 'gearshape', iosOn: 'gearshape.fill', android: 'settings' },
} as const;

/** Height of the bar's content, above the bottom inset. The toast sits 12 over it. */
export const TAB_H = 50;
const ADD_W = 56;
const ADD_H = 40;

function Tab({ label, ios, iosOn, android, active, onPress }: Glyph & { label: string; iosOn: Glyph['ios']; active: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const color = active ? c.aText : c.aText3;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPress={onPress}
      style={{ flex: 1, height: TAB_H, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
      {/* Outline when idle, filled when active. The colour alone also carries it. */}
      <Icon ios={active ? iosOn : ios} android={android} size={22} color={color} />
      <Text variant="micro" color={color} style={{ fontFamily: active ? fonts.body : fonts.regular, letterSpacing: 0 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Aave tab bar (DESIGN.md top block; Pencil "App · Aave"): flat and full width on `aCanvas` with a top
 * hairline, no shadow. Home and Calendar, the violet + pill in the middle (opens the Add sheet), then
 * Insights and Settings. Active `aText`, idle `aText3`. Tab switches don't animate: they happen dozens
 * of times a day.
 */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const routes = state.routes.filter((r) => r.name in tabs);
  const activeKey = state.routes[state.index]?.key;
  const activeIndex = Math.max(
    0,
    routes.findIndex((r) => r.key === activeKey),
  );
  const tab = (i: number) => {
    const route = routes[i];
    if (!route) return null;
    return (
      <Tab
        key={route.key}
        {...tabs[route.name as keyof typeof tabs]}
        active={i === activeIndex}
        onPress={() => {
          if (i !== activeIndex) haptic.select();
          navigateToTab(route.key);
        }}
      />
    );
  };
  const half = Math.ceil(routes.length / 2);

  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: insets.bottom, backgroundColor: c.aCanvas, borderTopWidth: 1, borderTopColor: c.aHairline, alignItems: 'center' }}>
      <View accessibilityRole="tablist" style={{ width: '100%', maxWidth: layout.maxWidth, height: TAB_H, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 }}>
        {routes.slice(0, half).map((_, i) => tab(i))}
        <View style={{ flex: 1, alignItems: 'center' }}>
          <PressCard
            accessibilityLabel="Add"
            hitSlop={4}
            onPress={() => router.push('/add')}
            fill={c.aViolet}
            style={{ width: ADD_W, height: ADD_H, borderRadius: radius.pill, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', borderWidth: 0 }}>
            <Icon ios="plus" android="add" size={22} color={c.aOnViolet} />
          </PressCard>
        </View>
        {routes.slice(half).map((_, i) => tab(half + i))}
      </View>
    </View>
  );
}
