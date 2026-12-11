import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AaveScreen, ARoundButton } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { markRead, useNotifications, type Note } from '@/data/notifications';
import { useAmountsHidden } from '@/data/privacy';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

const FILTERS = ['All', 'Trials', 'Prices', 'Found'] as const;
type Filter = (typeof FILTERS)[number];
// Which chip a note sits under, from its id: due-… (a trial when it says so), rise-…, review-… and scan-…. Double charges show under All.
const kindOf = (n: Note): Filter | null => (n.id.startsWith('due-') && n.title.includes('trial') ? 'Trials' : n.id.startsWith('rise-') ? 'Prices' : /^(review|scan)-/.test(n.id) ? 'Found' : null);

/** A filter chip: `aInk` when on, `aSurface` otherwise. */
function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => ({ height: 36, paddingHorizontal: 14, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: on ? c.aInk : c.aSurface, opacity: pressed ? 0.7 : 1 })}>
      <Text variant="body" color={on ? c.aOnInk : c.aText} style={{ fontSize: 14, lineHeight: 18 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** One note as a card (A03): a trial ending on `aDangerSoft`, something found on `aVioletSoft`, the rest on `aSurface`. */
function NoteCard({ n }: { n: Note & { unread: boolean } }) {
  const { c } = useTheme();
  const kind = kindOf(n);
  const fill = kind === 'Trials' ? c.aDangerSoft : n.badge?.tone === 'sun' ? c.aVioletSoft : c.aSurface;
  const glyph = n.badge?.tone === 'alert' || n.badge?.tone === 'tomato' ? c.aDanger : n.badge?.tone === 'sun' ? c.aVioletText : c.aText;
  return (
    <Pressable
      onPress={() => {
        haptic.press();
        markRead([n.id]);
        router.push(n.href);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${n.unread ? 'Unread. ' : ''}${n.title}. ${n.detail}. ${n.time}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: fill, opacity: pressed ? 0.7 : 1 })}>
      {n.brand ? (
        <BrandIcon slug={n.brand} label={n.brandName} size={40} />
      ) : (
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.aRaised, alignItems: 'center', justifyContent: 'center' }}>
          <Icon ios={n.badge!.ios as never} android={n.badge!.android as never} size={18} color={glyph} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2, paddingTop: 1 }}>
        <Text variant="body" color={c.aText} numberOfLines={2} style={{ fontSize: 16, lineHeight: 21 }}>
          {n.title}
        </Text>
        <Text variant="caption" color={c.aText2} numberOfLines={2}>
          {n.detail}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6, paddingTop: 2 }}>
        <Text variant="caption" color={c.aText3} style={{ fontSize: 12, lineHeight: 16 }}>
          {n.time}
        </Text>
        {n.unread && <View accessibilityElementsHidden style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.aViolet }} />}
      </View>
    </Pressable>
  );
}

/** K27 Notifications (A03): what's due, what to review, what changed, as cards with a filter. Unread gets a violet dot; tapping opens it and marks it read. */
export default function Notifications() {
  'use no memo'; // the notes' details are built with cedi(), which reads the hide-amounts flag at call time
  const { c } = useTheme();
  useAmountsHidden();
  const { notes, unread } = useNotifications();
  const [filter, setFilter] = useState<Filter>('All');
  // Today first, then earlier: one list, no group labels (the times say when).
  const list = [...notes.filter((n) => n.when === 'today'), ...notes.filter((n) => n.when === 'earlier')].filter((n) => filter === 'All' || kindOf(n) === filter);

  return (
    <AaveScreen
      title="Notifications"
      back="/"
      actions={
        notes.length > 0 ? (
          // Dimmed when there's nothing unread.
          <View style={{ opacity: unread ? 1 : 0.35 }} pointerEvents={unread ? 'auto' : 'none'}>
            <ARoundButton ios="checkmark.circle" android="done_all" label="Mark all read" onPress={() => markRead(notes.map((n) => n.id))} />
          </View>
        ) : undefined
      }>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 8, marginTop: -8 }}>
        {FILTERS.map((f) => (
          <Chip key={f} label={f} on={f === filter} onPress={() => setFilter(f)} />
        ))}
      </View>

      {list.length > 0 ? (
        <View style={{ gap: 12 }}>
          {list.map((n) => (
            <NoteCard key={n.id} n={n} />
          ))}
        </View>
      ) : (
        // K27b: nothing here.
        <View style={{ flex: 1, minHeight: 360, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.aVioletSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios="bell.slash" android="notifications_off" size={26} color={c.aVioletText} />
          </View>
          <Text variant="body" color={c.aText} accessibilityRole="header" style={{ fontSize: 20, lineHeight: 26 }}>
            All quiet
          </Text>
        </View>
      )}
    </AaveScreen>
  );
}
