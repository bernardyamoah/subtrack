import { isKnownService } from '@/data/brands';
import { getToday } from '@/data/today';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Mascot } from '@/components/mascot';
import { IconButton } from '@/components/icon-button';
import { PressCard } from '@/components/press-card';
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
import { accent, border, elevation, motion, radius, space } from '@/theme/tokens';
import { goBack } from '@/navigation/go-back';

const out = Easing.bezier(...motion.easing.out);

// Web preview only: two new charges that "arrived" since the last scan, so the screen has something to find.
const fresh: Sms[] = ['2026-09-16', '2026-10-16'].flatMap((d) => [
  { sender: 'MobileMoney', body: `Payment made for GHS 20.00 to AUDIOMACK. Current Balance: GHS 1,040.10.`, receivedAt: `${d}T09:00:00Z` },
  { sender: 'Ecobank', body: `Your card ending 4471 was debited GHS 25.00 at GOOGLE *GOOGLE ONE on ${d.slice(8)}-${d.slice(5, 7) === '09' ? 'SEP' : 'OCT'}-26.`, receivedAt: `${d}T10:00:00Z` },
]);
const extra = process.env.EXPO_OS === 'web' ? fresh : [];

function Skeleton() {
  const { c } = useTheme();
  const bar = (w: number, h: number) => <View style={{ width: w, height: h, borderRadius: 6, backgroundColor: c.paper2 }} />;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: c.surface, borderWidth: border.soft, borderColor: c.line, opacity: 0.7 }}>
      <View style={{ width: 46, height: 46, borderRadius: 12, backgroundColor: c.paper2 }} />
      <View style={{ flex: 1, gap: 6 }}>
        {bar(110, 14)}
        {bar(84, 10)}
      </View>
      <View style={{ gap: 6, alignItems: 'flex-end' }}>
        {bar(48, 14)}
        {bar(38, 10)}
      </View>
    </View>
  );
}

/** 25 SMS rescan from Home: only what's new since last time. */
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

/** While the texts are read: the screen's own header and empty rows, never a blank (or the dark window behind it). */
function Reading() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.paper, paddingTop: insets.top + 12, paddingHorizontal: space.gutter, gap: 16 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
        <Text variant="name">Rescan texts</Text>
        <View style={{ width: 48 }} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: radius.md, backgroundColor: accent.sun, borderWidth: border.width, borderColor: accent.lineOnAccent, boxShadow: `0 ${elevation.offset}px 0 ${c.shadow}` }}>
        <Text variant="heading" color={accent.onAccent}>
          Reading your texts…
        </Text>
        <Mascot state="searching" size="sm" />
      </View>
      <Skeleton />
      <Skeleton />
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
  const since = lastScan ? `Since ${new Date(lastScan).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'Last 12 months';
  const [shown, setShown] = useState(0);
  const done = shown >= found.length;

  useEffect(() => {
    if (done) return;
    const t = setTimeout(() => setShown((n) => n + 1), 700);
    return () => clearTimeout(t);
  }, [shown, done]);

  const progress = useAnimatedStyle(() => ({ transform: [{ scaleX: withTiming(done ? 1 : 0.35 + shown * 0.25, { duration: motion.surface, easing: out }) }] }));

  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: space.gutter, paddingBottom: 140, gap: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
          <Text variant="name">Rescan texts</Text>
          <View style={{ width: 48 }} />
        </View>

        <View style={{ padding: 16, gap: 12, borderRadius: radius.md, backgroundColor: accent.sun, borderWidth: border.width, borderColor: accent.lineOnAccent, boxShadow: `0 ${elevation.offset}px 0 ${c.shadow}` }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View>
              <Text variant="label" color="#1E1712B3">
                {since}
              </Text>
              <Text variant="title" color={accent.onAccent} accessibilityLiveRegion="polite">
                {shown} new found
              </Text>
            </View>
            <Text variant="label" color="#1E1712B3">
              {result.checked} messages
            </Text>
          </View>
          <View style={{ height: 12, borderRadius: 6, padding: 2, backgroundColor: '#1E171226', overflow: 'hidden' }}>
            <Animated.View style={[{ flex: 1, borderRadius: 4, backgroundColor: '#1E1712', transformOrigin: 'left' }, progress]} />
          </View>
          {/* The rest of the outcome lives on the card too, not as loose lines under the list. */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {waiting > 0 && (
              <View style={{ paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999, backgroundColor: '#1E1712' }}>
                <Text variant="label" color={accent.sun}>
                  {waiting} waiting in Review
                </Text>
              </View>
            )}
            <Text variant="label" color="#1E1712B3" style={{ fontSize: 13 }}>
              {tracked.length} tracked, {sorted.merges.length ? 'charges updated' : 'up to date'}
            </Text>
          </View>
        </View>

        {found.length > 0 && (
          <Text variant="label" soft style={{ letterSpacing: 0.6 }}>
            NEW
          </Text>
        )}
        {found.slice(0, shown).map((f, i) => (
          // New finds arrive one after another: fade + scale from .97, 50ms apart.
          <Animated.View key={f.id} entering={FadeIn.duration(motion.base).delay(i * 50)}>
            <PressCard onPress={() => router.push('/review')} accessibilityLabel={`${f.name}, ${cedi(f.amount)}, new`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
              <BrandIcon slug={f.brand} label={f.name} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="name">{f.name}</Text>
                <Text variant="detail" soft>
                  {cycleLabel[f.cycle]} · {f.sourceLabel}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                <Text variant="name">{cedi(f.amount)}</Text>
                <Text variant="label" color={accent.tomato}>
                  New
                </Text>
              </View>
            </PressCard>
          </Animated.View>
        ))}
        {!done && <Skeleton />}
        {done && !found.length && (
          // Nothing new: say so where the list would be (section tier, so the coin is md).
          <Animated.View entering={FadeIn.duration(motion.base)} style={{ alignItems: 'center', gap: 6, paddingTop: 28, paddingHorizontal: 12 }}>
            <Mascot state="sleepy" size="md" />
            <Text variant="heading" accessibilityRole="header" style={{ textAlign: 'center', marginTop: 6 }}>
              {lastScan ? `Nothing new ${since.toLowerCase()}` : 'Nothing new'}
            </Text>
          </Animated.View>
        )}
      </ScrollView>
      <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 24 }}>
        <Button
          label={done ? (found.length ? `Review ${found.length} new` : waiting ? `Review ${waiting} waiting` : 'Done') : 'Scanning…'}
          onPress={() => {
            if (!done) return;
            if (!found.length) return waiting ? router.replace('/review') : router.back();
            // New finds go to the review stack, each with the message it came from as evidence.
            addScanResults([], found, result.payments.length);
            router.replace('/review');
          }}
        />
      </View>
    </View>
  );
}
