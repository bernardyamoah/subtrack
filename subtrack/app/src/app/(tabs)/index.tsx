import { router } from 'expo-router';
import { Fragment } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CountUp } from '@/components/count-up';
import { EmptyState } from '@/components/empty-state';
import { MeshBackground } from '@/components/mesh';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Chip, InkCard, ProgressBar } from '@/components/ink';
import { PressCard } from '@/components/press-card';
import { SafeCard } from '@/components/safe-card';
import { SubRow } from '@/components/sub-row';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { useNotifications } from '@/data/notifications';
import { setAmountsHidden, useAmountsHidden } from '@/data/privacy';
import { usePending, useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cedi, chargesInMonth, renewalDay } from '@/domain/money';
import { useTheme } from '@/theme/theme';
import { fonts, layout, radius, space } from '@/theme/tokens';

// K01 Home (Ink). One ink card holds the month; the review strip, the safe-to-spend card and the
// "Coming up" list sit quietly under it on the canvas. Scan lives on +, History beside "Coming up".

/** What's waiting to review, as one quiet row under the card. Only shown when something is. */
function ReviewStrip({ count }: { count: number }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => router.push('/review')}
      accessibilityRole="button"
      accessibilityLabel={`${count} to review`}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 56,
        paddingHorizontal: 16,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        backgroundColor: pressed ? c.fill : c.surface,
      })}>
      <View style={{ minWidth: 24, height: 24, paddingHorizontal: 6, borderRadius: 12, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="micro" color={c.canvas}>
          {count}
        </Text>
      </View>
      <Text variant="body" style={{ flex: 1 }}>
        To review
      </Text>
      <Icon ios="chevron.right" android="chevron_right" size={18} color={c.inkSoft} />
    </Pressable>
  );
}

/** The Share pill on the ink card's label row (K01): heroFill, 32 high, a 48 hit area. Opens the share sheet. */
function SharePill() {
  const { c } = useTheme();
  return (
    <PressCard
      onPress={() => router.push({ pathname: '/share', params: { kind: 'subscriptions' } })}
      accessibilityLabel="Share this month"
      fill={c.heroFill}
      hitSlop={8}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 12, borderRadius: radius.pill }}>
      <Icon ios="square.and.arrow.up" android="ios_share" size={16} color={c.heroInk} />
      <Text variant="caption" color={c.heroInk} style={{ fontFamily: fonts.bodySemi }}>
        Share
      </Text>
    </PressCard>
  );
}

export default function Home() {
  const todayIso = useToday();
  const today = new Date(todayIso + 'T00:00:00Z');
  const monthName = today.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const subscriptions = useSubscriptions();
  const hidden = useAmountsHidden();
  const pending = usePending();
  const { unread } = useNotifications();

  const thisMonth = chargesInMonth(subscriptions, today.getUTCFullYear(), today.getUTCMonth());
  const total = thisMonth.reduce((n, s) => n + s.amount, 0);
  // A charge due today counts as gone: the SMS usually lands in the morning.
  const stillToCome = thisMonth.filter((s) => renewalDay(s) > today.getUTCDate()).reduce((n, s) => n + s.amount, 0);
  const upcoming = [...subscriptions].filter((s) => s.nextCharge >= todayIso).sort((a, b) => a.nextCharge.localeCompare(b.nextCharge));
  const empty = subscriptions.length === 0;

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      {/* Mascot screen (K07 Home empty): mesh and grain behind, a sibling of the scroll, never inside it. */}
      {empty && <MeshBackground />}
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 120, paddingHorizontal: space.gutter, gap: 16, flexGrow: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48 }}>
        <Text variant="title" accessibilityRole="header">
          {monthName}
        </Text>
        {!empty && (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <IconButton
              ios={hidden ? 'eye.slash' : 'eye'}
              android={hidden ? 'visibility_off' : 'visibility'}
              label={hidden ? 'Show amounts' : 'Hide amounts'}
              onPress={() => {
                setAmountsHidden(!hidden);
                showToast(hidden ? 'Amounts showing' : 'Amounts hidden');
              }}
            />
            <IconButton ios="bell" android="notifications" dot={unread > 0} label={unread ? `Notifications, ${unread} unread` : 'Notifications'} onPress={() => router.push('/notifications')} />
          </View>
        )}
      </View>

      {empty ? (
        // K07 Home empty: the mascot is the one dark object, so no ink card.
        <EmptyState
          state="wave"
          title="Nothing on repeat yet"
          action={{ label: 'Scan texts', onPress: () => router.push('/new/rescan') }}
          secondary={{ label: 'Add manually', onPress: () => router.push('/new/brand') }}
        />
      ) : (
        <>
          <InkCard>
            <View style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 }}>
                <Text variant="caption" color={c.heroSoft}>
                  This month
                </Text>
                <SharePill />
              </View>
              <CountUp value={total} color={c.heroInk} />
            </View>
            <View accessible accessibilityLabel={`${cedi(total - stillToCome)} paid, ${cedi(stillToCome)} still to come`}>
              <ProgressBar value={total ? (total - stillToCome) / total : 0} />
            </View>
            <Chip tone="sun" label={`${cedi(stillToCome)} still to come`} />
          </InkCard>

          {pending.length > 0 && <ReviewStrip count={pending.length} />}

          <SafeCard />

          <View style={{ gap: 8, paddingTop: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 }}>
              <Text variant="heading" accessibilityRole="header">
                Coming up
              </Text>
              <Pressable
                onPress={() => router.push('/spend/category/subscriptions')}
                accessibilityRole="button"
                accessibilityLabel="History"
                hitSlop={14}
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                <Text variant="caption" soft>
                  History
                </Text>
              </Pressable>
            </View>
            {upcoming.length > 0 && <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
              {upcoming.slice(0, 6).map((s, i) => (
                <Fragment key={s.id}>
                  {i > 0 && <View style={{ height: 1, backgroundColor: c.hairline, marginLeft: 16 }} />}
                  <SubRow sub={s} onPress={() => router.push(`/sub/${s.id}`)} />
                </Fragment>
              ))}
            </View>}
          </View>
        </>
      )}
    </ScrollView>
    </View>
  );
}
