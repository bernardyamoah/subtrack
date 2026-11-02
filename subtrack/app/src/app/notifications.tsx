import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Icon } from '@/components/icon';
import { Mascot } from '@/components/mascot';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { markRead, useNotifications } from '@/data/notifications';
import { useAmountsHidden } from '@/data/privacy';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { accent, border, layout, motion, radius, space } from '@/theme/tokens';

/** 29 Notifications: what's due, what to review, what changed. Unread first-glance via a dot; tapping opens it and marks it read. */
export default function Notifications() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  useAmountsHidden();
  const { notes, unread } = useNotifications();

  const section = (when: 'today' | 'earlier', title: string) => {
    const list = notes.filter((n) => n.when === when);
    if (!list.length) return null;
    return (
      <View style={{ gap: 10 }}>
        <Text variant="label" soft style={{ letterSpacing: 0.6 }}>
          {title}
        </Text>
        {list.map((n) => (
          <Animated.View key={n.id} layout={LinearTransition.duration(motion.base)}>
            <Pressable
              onPress={() => {
                haptic.press();
                markRead([n.id]);
                router.push(n.href);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${n.unread ? 'Unread. ' : ''}${n.title}. ${n.detail}`}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: 12,
                padding: 14,
                borderRadius: radius.md,
                backgroundColor: pressed ? c.paper2 : n.unread ? c.surface : 'transparent',
                borderWidth: n.unread ? border.width : border.soft,
                borderColor: c.line,
              })}>
              {n.brand ? (
                <BrandIcon slug={n.brand} size={40} />
              ) : (
                <View style={{ width: 40, height: 40, borderRadius: 11, backgroundColor: accent[n.badge!.tone], borderWidth: border.width, borderColor: accent.lineOnAccent, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon ios={n.badge!.ios as never} android={n.badge!.android as never} size={18} color={accent.onAccent} />
                </View>
              )}
              <View style={{ flex: 1, gap: 3 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text variant="name" style={{ flex: 1, fontSize: 15 }} numberOfLines={2}>
                    {n.title}
                  </Text>
                  <Text variant="label" soft style={{ fontSize: 11 }}>
                    {n.time}
                  </Text>
                </View>
                <Text variant="detail" soft>
                  {n.detail}
                </Text>
              </View>
              {n.unread && <View accessibilityElementsHidden style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: accent.tomato, marginTop: 4 }} />}
            </Pressable>
          </Animated.View>
        ))}
      </View>
    );
  };

  return (
    <ScrollView style={{ backgroundColor: c.paper }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 40, gap: 18, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
        <Text variant="name" accessibilityRole="header">
          Notifications
        </Text>
        <Pressable
          accessibilityRole="button"
          disabled={!unread}
          hitSlop={10}
          onPress={() => {
            haptic.select();
            markRead(notes.map((n) => n.id));
          }}
          style={{ width: 96, alignItems: 'flex-end', opacity: unread ? 1 : 0.35 }}>
          <Text variant="label" soft style={{ fontSize: 13 }}>
            Mark all read
          </Text>
        </Pressable>
      </View>
      {section('today', 'TODAY')}
      {section('earlier', 'EARLIER')}
      {!notes.length && (
        <Animated.View entering={FadeIn} style={{ alignItems: 'center', gap: 6, paddingTop: 80 }}>
          <Mascot state="sleepy" size="lg" />
          <Text variant="name">All quiet</Text>
        </Animated.View>
      )}
    </ScrollView>
  );
}
