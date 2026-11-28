import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { useFloat } from '@/components/ink';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { accent, fonts, layout, radius } from '@/theme/tokens';

const tabs = {
  index: { label: 'Home', ios: 'house', iosOn: 'house.fill', android: 'home' },
  calendar: { label: 'Calendar', ios: 'calendar', iosOn: 'calendar', android: 'calendar_month' },
  insights: { label: 'Insights', ios: 'chart.bar', iosOn: 'chart.bar.fill', android: 'bar_chart' },
  settings: { label: 'Settings', ios: 'gearshape', iosOn: 'gearshape.fill', android: 'settings' },
} as const;

export const BAR = 60;
const ADD = 56;

function Tab({ label, ios, iosOn, android, active, onPress }: { label: string; ios: string; iosOn: string; android: string; active: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const color = active ? c.ink : c.inkSoft;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPress={onPress}
      style={{ flex: 1, height: BAR, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
      {/* Outline when idle, filled when active. The colour alone also carries it. */}
      <Icon ios={(active ? iosOn : ios) as never} android={android as never} size={22} color={color} />
      <Text variant="micro" color={color} style={active ? { fontFamily: fonts.bodySemi } : undefined}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Ink tab bar (DESIGN.md › TabBar): a floating `surface` pill (float shadow in light, hairline edge in
 * dark) holding four tabs as icon + micro label, active `ink` and inactive `inkSoft` with no pill behind.
 * The + is its own 56 px `sun` circle to the right and opens the Add sheet. Tab switches don't animate:
 * they happen dozens of times a day.
 */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const float = useFloat();
  const routes = state.routes.filter((r) => r.name in tabs);
  const activeKey = state.routes[state.index]?.key;
  const activeIndex = Math.max(
    0,
    routes.findIndex((r) => r.key === activeKey),
  );

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: Math.max(insets.bottom, 12), alignItems: 'center' }}>
      <View pointerEvents="box-none" style={{ width: '100%', maxWidth: layout.maxWidth - 8, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View
          accessibilityRole="tablist"
          style={[{ flex: 1, height: BAR, borderRadius: radius.pill, backgroundColor: c.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 }, float]}>
          {routes.map((route, i) => (
            <Tab
              key={route.key}
              {...tabs[route.name as keyof typeof tabs]}
              active={i === activeIndex}
              onPress={() => {
                if (i !== activeIndex) haptic.select();
                navigateToTab(route.key);
              }}
            />
          ))}
        </View>
        <PressCard
          accessibilityLabel="Add"
          onPress={() => router.push('/add')}
          fill={accent.sun}
          style={[{ width: ADD, height: ADD, borderRadius: ADD / 2, alignItems: 'center', justifyContent: 'center' }, float, { borderWidth: 0 }]}>
          <Icon ios="plus" android="add" size={26} color={accent.onSun} />
        </PressCard>
      </View>
    </View>
  );
}
