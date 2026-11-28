import { router } from 'expo-router';
import { Fragment } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { EmptyState } from '@/components/empty-state';
import { MeshBackground } from '@/components/mesh';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { markRead, useNotifications } from '@/data/notifications';
import { useAmountsHidden } from '@/data/privacy';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';

/** K27 Notifications: what's due, what to review, what changed, in one list. Unread gets a danger dot; tapping opens it and marks it read. */
export default function Notifications() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  useAmountsHidden();
  const { notes, unread } = useNotifications();
  // Today first, then earlier: one list, no group labels (the times say when).
  const list = [...notes.filter((n) => n.when === 'today'), ...notes.filter((n) => n.when === 'earlier')];

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      {/* Mascot screen (All quiet): mesh and grain behind, a sibling of the scroll, never inside it. */}
      {list.length === 0 && <MeshBackground />}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 40, gap: 24, flexGrow: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
          <Text variant="heading" accessibilityRole="header">
            Notifications
          </Text>
          {notes.length > 0 ? (
            // Dimmed when there's nothing unread.
            <View style={{ opacity: unread ? 1 : 0.35 }} pointerEvents={unread ? 'auto' : 'none'}>
              <IconButton
                ios="checkmark.circle"
                android="done_all"
                label="Mark all read"
                onPress={() => {
                  haptic.select();
                  markRead(notes.map((n) => n.id));
                }}
              />
            </View>
          ) : (
            <View style={{ width: 48 }} />
          )}
        </View>

        {list.length > 0 ? (
          <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
            {list.map((n, i) => (
              <Fragment key={n.id}>
                {i > 0 && <View style={{ height: 1, backgroundColor: c.hairline, marginLeft: 16 }} />}
                <Pressable
                  onPress={() => {
                    haptic.press();
                    markRead([n.id]);
                    router.push(n.href);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${n.unread ? 'Unread. ' : ''}${n.title}. ${n.detail}. ${n.time}`}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12, paddingHorizontal: 16, backgroundColor: pressed ? c.fill : 'transparent' })}>
                  {n.brand ? (
                    <BrandIcon slug={n.brand} label={n.brandName} size={36} />
                  ) : (
                    // The alert tile (DESIGN.md) for a warning such as a charge made twice: danger-soft, danger glyph.
                    <View style={{ width: 36, height: 36, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: n.badge!.tone === 'alert' ? c.dangerSoft : c.fill, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon ios={n.badge!.ios as never} android={n.badge!.android as never} size={18} color={n.badge!.tone === 'tomato' || n.badge!.tone === 'alert' ? c.danger : c.ink} />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="body" numberOfLines={2}>
                      {n.title}
                    </Text>
                    <Text variant="caption" soft numberOfLines={2}>
                      {n.detail} · {n.time}
                    </Text>
                  </View>
                  {n.unread && <View accessibilityElementsHidden style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.danger }} />}
                </Pressable>
              </Fragment>
            ))}
          </View>
        ) : (
          // K27b: the mascot is the one dark object here.
          <EmptyState state="sleepy" title="All quiet" />
        )}
      </ScrollView>
    </View>
  );
}
