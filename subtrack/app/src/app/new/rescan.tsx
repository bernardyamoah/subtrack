import { isKnownService } from '@/data/brands';
import { getToday } from '@/data/today';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Chip, InkCard } from '@/components/ink';
import { Text } from '@/components/text';
import { type Sms } from '@/data/sample-sms';
import { inbox, loadInbox } from '@/data/sms-inbox';
import { captureFromInbox } from '@/data/spending';
import { sortScan } from '@/data/live-sync';
import { aiAfterScan } from '@/data/ai-sort';
import { addScanResults, mergeCharges, useData, usePending, useSubscriptions } from '@/data/store';
import { cedi } from '@/domain/money';
import { scanInbox } from '@/domain/scan';
import { useTheme } from '@/theme/theme';
import { accent, motion, radius, space } from '@/theme/tokens';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';

const out = Easing.bezier(...motion.easing.out);

// Web preview only: two new charges that "arrived" since the last scan, so the screen has something to find.
const fresh: Sms[] = ['2026-09-16', '2026-10-16'].flatMap((d) => [
  { sender: 'MobileMoney', body: `Payment made for GHS 20.00 to AUDIOMACK. Current Balance: GHS 1,040.10.`, receivedAt: `${d}T09:00:00Z` },
  { sender: 'Ecobank', body: `Your card ending 4471 was debited GHS 25.00 at GOOGLE *GOOGLE ONE on ${d.slice(8)}-${d.slice(5, 7) === '09' ? 'SEP' : 'OCT'}-26.`, receivedAt: `${d}T10:00:00Z` },
]);
const extra = process.env.EXPO_OS === 'web' ? fresh : [];

/** A grey placeholder row while texts are still being read. */
function Skeleton({ first }: { first?: boolean }) {
  const { c } = useTheme();
  const bar = (w: number, h: number) => <View style={{ width: w, height: h, borderRadius: 4, backgroundColor: c.fill }} />;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.hairline }}>
      <View style={{ width: 36, height: 36, borderRadius: radius.sm, backgroundColor: c.fill }} />
      <View style={{ flex: 1, gap: 6 }}>
        {bar(110, 12)}
        {bar(76, 10)}
      </View>
      {bar(48, 12)}
    </View>
  );
}

function Header() {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', minHeight: 48 }}>
      <View style={{ position: 'absolute', left: 0 }}>
        <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
      </View>
      <Text variant="heading" accessibilityRole="header">
        Rescan texts
      </Text>
    </View>
  );
}

/** The card's progress: a sun fill on a heroFill track. The fill is full width and slides in from the left (translateX), so its round end stays round. */
function Progress({ value }: { value: number }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  useEffect(() => {
    x.set(withTiming(-(1 - value) * w, { duration: reduce ? 0 : motion.move, easing: out }));
  }, [value, w, reduce, x]);
  const fill = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 6, borderRadius: 3, backgroundColor: c.heroFill, overflow: 'hidden' }}>
      <Animated.View style={[{ flex: 1, borderRadius: 3, backgroundColor: accent.sun }, fill]} />
    </View>
  );
}

/** K25 SMS rescan from Home: only what's new since last time. */
export default function Rescan() {
  // Read the inbox again (anything new since the last scan is in it), then look for new plans.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Every debit also goes into the spending log (subscriptions are only the repeats).
    loadInbox().then((messages) => {
      captureFromInbox(messages).then(() => aiAfterScan(messages));
      setReady(true);
    });
  }, []);
  return ready ? <Finder /> : <Reading />;
}

/** While the texts are read: the screen's own header, the card and empty rows, never a blank. */
function Reading() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top + 8, paddingHorizontal: space.gutter, gap: 20 }}>
      <Header />
      <InkCard>
        <Text variant="title" color={c.heroInk} accessibilityLiveRegion="polite">
          Reading your texts
        </Text>
        <Progress value={0.15} />
      </InkCard>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden' }}>
        <Skeleton first />
        <Skeleton />
      </View>
    </View>
  );
}

const cycleLabel = { weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' } as const;

function Finder() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const tracked = useSubscriptions();
  const result = useMemo(() => scanInbox([...inbox(), ...extra], { known: isKnownService, today: getToday() }), []);
  // Sorted once, against what you tracked when the screen opened: charges for plans you have,
  // and new repeats for Review (named ones and the rest alike, each with its message).
  const sorted = useMemo(() => sortScan(result.detections, [...inbox(), ...extra], useData.getState().subscriptions), [result]);
  useEffect(() => sorted.merges.forEach((m) => mergeCharges(m.id, m.charges)), [sorted]);
  const pending = usePending();
  const dismissed = useData((d) => d.dismissed);
  const found = useMemo(() => sorted.cards.filter((p) => !pending.some((x) => x.id === p.id) && !dismissed.includes(p.id)), [sorted, pending, dismissed]);
  // Repeats the app already queued on its own (it checks each time it opens): found, just not new.
  const waiting = pending.length;
  const lastScan = useData((d) => d.lastScanAt);
  const sinceDay = lastScan ? new Date(lastScan).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : null;
  const since = sinceDay ? `Since ${sinceDay}` : 'Last 12 months';
  const [shown, setShown] = useState(0);
  const done = shown >= found.length;
  // Nothing tracked, nothing waiting, nothing found: the texts hold no repeats yet. Not a "0 new" count.
  const nothingYet = done && !found.length && !tracked.length && !waiting;

  useEffect(() => {
    if (done) return;
    const t = setTimeout(() => setShown((n) => n + 1), 700);
    return () => clearTimeout(t);
  }, [shown, done]);

  const value = done ? 1 : found.length ? 0.35 + (shown / found.length) * 0.65 : 0.35;
  const read = `${result.checked.toLocaleString('en-GH')} texts read${sorted.merges.length ? ' · charges updated' : ''}`;

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: space.gutter, paddingBottom: 180, gap: 20 }}>
        <Header />

        {/* The outcome lives on the card: how many are new, what's waiting, how much was read. */}
        <InkCard>
          <View style={{ gap: 4 }}>
            <Text variant="caption" color={c.heroSoft}>
              {nothingYet ? 'Last 12 months' : since}
            </Text>
            <Text variant="display" color={c.heroInk} accessibilityLiveRegion="polite">
              {nothingYet ? 'No repeats yet' : done && !found.length ? 'Nothing new' : `${shown} new`}
            </Text>
          </View>
          <Progress value={value} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <Text variant="caption" color={c.heroSoft} style={{ flexShrink: 1 }} numberOfLines={1}>
              {read}
            </Text>
            {waiting > 0 && !nothingYet ? (
              <Chip tone="sun" label={`${waiting} waiting`} />
            ) : (
              <Text variant="label" color={c.heroInk}>
                {done ? 'Done' : 'Reading'}
              </Text>
            )}
          </View>
        </InkCard>

        {(found.length > 0 || !done) && (
          <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
            {found.slice(0, shown).map((f, i) => (
              // New finds arrive one after another: a 200ms fade as each lands.
              <Animated.View key={f.id} entering={FadeIn.duration(motion.base)}>
                <Pressable
                  onPress={() => {
                    haptic.press();
                    router.push('/review');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${f.name}, ${cedi(f.amount)}, new`}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline, backgroundColor: pressed ? c.fill : 'transparent' })}>
                  <BrandIcon slug={f.brand} label={f.name} size={36} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="body" numberOfLines={1}>
                      {f.name}
                    </Text>
                    {/* The cycle shows only when it isn't monthly. */}
                    <Text variant="caption" soft numberOfLines={1}>
                      {f.cycle === 'monthly' ? f.sourceLabel : `${cycleLabel[f.cycle]} · ${f.sourceLabel}`}
                    </Text>
                  </View>
                  <Text variant="body">{cedi(f.amount)}</Text>
                </Pressable>
              </Animated.View>
            ))}
            {!done && <Skeleton first={shown === 0} />}
          </View>
        )}
      </ScrollView>
      {nothingYet ? (
        // A first scan that found no repeats. The card says so; add one by hand, or check the senders.
        <View style={{ position: 'absolute', left: space.gutter, right: space.gutter, bottom: insets.bottom + 24, gap: 4, alignItems: 'center' }}>
          <View style={{ alignSelf: 'stretch' }}>
            <Button label="Add a subscription" onPress={() => router.replace('/new/brand')} />
          </View>
          <Pressable accessibilityRole="button" onPress={() => router.push('/settings/sms')} style={{ minHeight: 48, minWidth: 160, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="body">Senders we read</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ position: 'absolute', left: space.gutter, right: space.gutter, bottom: insets.bottom + 24 }}>
          <Button
            label={done ? (found.length ? `Review ${found.length} new` : waiting ? `Review ${waiting} waiting` : 'Done') : 'Scanning…'}
            disabled={!done}
            onPress={() => {
              if (!done) return;
              if (!found.length) return waiting ? router.replace('/review') : router.back();
              // New finds go to the review stack, each with the message it came from as evidence.
              addScanResults([], found, result.payments.length);
              router.replace('/review');
            }}
          />
        </View>
      )}
    </View>
  );
}
