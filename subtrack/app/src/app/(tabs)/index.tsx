import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { EmptyState } from '@/components/empty-state';
import { showToast } from '@/components/toast';
import { useNotifications } from '@/data/notifications';
import { setAmountsHidden, useAmountsHidden } from '@/data/privacy';
import { LoopTiles, type Tile } from '@/components/loop-tiles';
import { PressCard } from '@/components/press-card';
import { SpendingCard } from '@/components/spending-card';
import { SubRow } from '@/components/sub-row';
import { CountUp } from '@/components/count-up';
import { Text } from '@/components/text';
import { useToday } from '@/data/today';
import { usePending, useSubscriptions } from '@/data/store';
import { cedi, chargesInMonth, renewalDay } from '@/domain/money';
import { useTheme } from '@/theme/theme';
import { accent, border, fonts, layout, radius, space } from '@/theme/tokens';

const tiles: Tile[] = [
  { label: 'Review', ios: 'tray', android: 'inbox', bg: accent.sun, href: '/review' },
  { label: 'Scan MoMo', ios: 'doc.viewfinder', android: 'document_scanner', bg: accent.sky, href: '/new/rescan' },
  // What your plans actually cost, month by month: the Subscriptions category (History used to repeat it).
  { label: 'History', ios: 'clock.arrow.circlepath', android: 'history', bg: accent.bubble, href: '/spend/category/subscriptions' },
  { label: 'Receipts', ios: 'doc.plaintext', android: 'receipt_long', bg: accent.grape, href: '/settings/export' },
];
// Spending, Calendar, Insights and Add live in the bottom bar, so they aren't repeated here.

// The notes behind the hero follow the Bank of Ghana's 2007 series, in the app's flat style:
// GH₵50 (brown), GH₵20 (lilac) and GH₵10 (yellow-green). Each has what you'd recognise from
// the real note: the pale left field with the big Black Star, "₵10" top-left, "BANK OF GHANA"
// along the top, the Big Six portraits on the right, the denomination band at the edge and
// "Ten Cedis" at the bottom.
const notes = [
  { value: 50, words: 'Fifty Cedis', fill: '#B9895A' },
  { value: 20, words: 'Twenty Cedis', fill: '#8F7FB6' },
  { value: 10, words: 'Ten Cedis', fill: '#B5BE5C' },
];
const heads = [
  [88, 30],
  [101, 27],
  [114, 30],
  [94, 42],
  [107, 40],
  [120, 42],
];

function CediNote({ note, right, top, deg }: { note: (typeof notes)[number]; right: number; top: number; deg: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', right, top, width: 150, height: 84, borderRadius: 6, backgroundColor: note.fill, borderWidth: border.width, borderColor: accent.lineOnAccent, transform: [{ rotate: `${deg}deg` }], overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 0, top: 0, width: 80, height: 84, backgroundColor: '#FFF4E0B3' }} />
      <View style={{ position: 'absolute', left: 16, top: 28 }}>
        <Icon ios="star.fill" android="star" size={46} color="#1E171233" />
      </View>
      <Text style={{ position: 'absolute', left: 7, top: 2, fontFamily: fonts.display, fontSize: 18, lineHeight: 22, color: '#1E1712' }}>₵{note.value}</Text>
      <Text style={{ position: 'absolute', left: 56, top: 4, fontFamily: fonts.bodyStrong, fontSize: 5, letterSpacing: 0.6, color: '#1E1712' }}>BANK OF</Text>
      <Text style={{ position: 'absolute', left: 56, top: 9, fontFamily: fonts.display, fontSize: 9, lineHeight: 11, letterSpacing: 0.4, color: '#1E1712' }}>GHANA</Text>
      {heads.map(([x, y], i) => (
        <View key={i} style={{ position: 'absolute', left: x, top: y, width: 11, height: 11, borderRadius: 6, backgroundColor: '#2A1A12' }} />
      ))}
      <View style={{ position: 'absolute', left: 84, top: 52, width: 50, height: 20, borderRadius: 8, backgroundColor: '#2A1A12' }} />
      <View style={{ position: 'absolute', left: 138, top: 0, width: 12, height: 84, backgroundColor: '#1E171240' }} />
      <Text style={{ position: 'absolute', left: 7, top: 70, fontFamily: fonts.bodyStrong, fontSize: 6, color: '#1E1712' }}>{note.words}</Text>
    </View>
  );
}

// Greeting by the time of day (the app never asked for a name).
const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

function RoundButton({ ios, android, dot, label, onPress }: { ios: string; android: string; dot?: boolean; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <PressCard onPress={onPress} accessibilityLabel={label} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', boxShadow: 'none' }}>
      <Icon ios={ios as never} android={android as never} size={20} color={c.ink} />
      {dot && <View style={{ position: 'absolute', top: 4, right: 4, width: 12, height: 12, borderRadius: 6, backgroundColor: accent.tomato, borderWidth: 2, borderColor: c.line }} />}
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
  // Hero width drives where the cedi notes sit: on narrow phones they slide further out so the total stays clear.
  const [heroW, setHeroW] = useState(335);
  const noteRight = heroW >= 335 ? -45 : -45 - (335 - heroW) * 1.2;

  const thisMonth = chargesInMonth(subscriptions, today.getUTCFullYear(), today.getUTCMonth());
  const total = thisMonth.reduce((n, s) => n + s.amount, 0);
  // A charge due today counts as gone: the SMS usually lands in the morning.
  const stillToCome = thisMonth.filter((s) => renewalDay(s) > today.getUTCDate()).reduce((n, s) => n + s.amount, 0);
  const upcoming = [...subscriptions].filter((s) => s.nextCharge >= todayIso).sort((a, b) => a.nextCharge.localeCompare(b.nextCharge));

  return (
    <ScrollView style={{ backgroundColor: c.paper }} contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: insets.bottom + 120, paddingHorizontal: space.gutter, gap: 16, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View>
          <Text variant="detail" soft>
            {greeting()}
          </Text>
          <Text variant="heading" style={{ fontSize: 22 }}>
            {monthName}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <RoundButton
            ios={hidden ? 'eye.slash' : 'eye'}
            android={hidden ? 'visibility_off' : 'visibility'}
            label={hidden ? 'Show amounts' : 'Hide amounts'}
            onPress={() => {
              setAmountsHidden(!hidden);
              showToast(hidden ? 'Amounts showing' : 'Amounts hidden');
            }}
          />
          <RoundButton ios="bell" android="notifications" dot={unread > 0} label={unread ? `Notifications, ${unread} unread` : 'Notifications'} onPress={() => router.push('/notifications')} />
        </View>
      </View>

      {subscriptions.length === 0 ? (
        // 20 Empty Home: nothing tracked yet. The same empty state as every other tab (so the
        // coin doesn't jump between tabs), with a few ₵ marks and two ways to start.
        <EmptyState
          decorated
          title="Nothing on repeat… yet"
          action={{ label: 'Scan my texts', onPress: () => router.push('/new/rescan') }}
          secondary={{ label: 'Add manually', onPress: () => router.push('/new/brand') }}
        />
      ) : (
        <>
          {/* Hero: the month's total, tilted like a sticker, with cedi notes tucked behind */}
          <View
            onLayout={(e) => setHeroW(e.nativeEvent.layout.width)}
            style={{
              height: 178,
              borderRadius: radius.lg,
              backgroundColor: accent.sun,
              borderWidth: border.width,
              borderColor: accent.lineOnAccent,
              boxShadow: `0 4px 0 ${c.shadow}`,
              transform: [{ rotate: '-2deg' }],
              overflow: 'hidden',
              padding: 20,
              gap: 4,
            }}>
            {/* Anchored to the right edge so they stay tucked behind the card at any width. */}
            {notes.map((n, i) => (
              <CediNote key={n.value} note={n} right={noteRight} top={[40, 62, 86][i]} deg={[-16, -6, 5][i]} />
            ))}
            <Text variant="label" color={accent.onAccent}>
              This month
            </Text>
            <CountUp value={total} color={accent.onAccent} />
            <View style={{ alignSelf: 'flex-start', marginTop: 6, backgroundColor: '#1E1712', borderRadius: 999, paddingVertical: 5, paddingHorizontal: 10 }}>
              <Text variant="label" color={accent.sun}>
                {cedi(stillToCome)} still to come
              </Text>
            </View>
          </View>

          <LoopTiles tiles={tiles.map((t) => (t.href === '/review' && pending.length ? { ...t, badge: pending.length } : t))} />

          <SpendingCard />

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8 }}>
            <Text variant="heading">Coming up</Text>
            <Text variant="label" soft>
              By date
            </Text>
          </View>

          <View style={{ gap: 10 }}>
            {upcoming.slice(0, 6).map((s) => (
              <SubRow key={s.id} sub={s} featured={s === upcoming[0]} onPress={() => router.push(`/sub/${s.id}`)} />
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}
