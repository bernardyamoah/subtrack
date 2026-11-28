import { isKnownService } from '@/data/brands';
import { getToday } from '@/data/today';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { type MascotState } from '@/components/mascot';
import { FloatCard, MascotStage, StageBack, StageResult } from '@/components/mascot-stage';
import { QuietLink } from '@/components/onboarding';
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
import { accent, fonts, motion, radius, space } from '@/theme/tokens';
import { goBack } from '@/navigation/go-back';

const out = Easing.bezier(...motion.easing.out);

// Web preview only: two new charges that "arrived" since the last scan, so the screen has something to find.
const fresh: Sms[] = ['2026-09-16', '2026-10-16'].flatMap((d) => [
  { sender: 'MobileMoney', body: `Payment made for GHS 20.00 to AUDIOMACK. Current Balance: GHS 1,040.10.`, receivedAt: `${d}T09:00:00Z` },
  { sender: 'Ecobank', body: `Your card ending 4471 was debited GHS 25.00 at GOOGLE *GOOGLE ONE on ${d.slice(8)}-${d.slice(5, 7) === '09' ? 'SEP' : 'OCT'}-26.`, receivedAt: `${d}T10:00:00Z` },
]);
const extra = process.env.EXPO_OS === 'web' ? fresh : [];

/** The progress line under "Reading your texts": a sun fill on a `fill` track, 270 wide. Slides in by transform. */
function Progress({ value }: { value: number }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const W = 270;
  const x = useSharedValue(-W);
  useEffect(() => {
    x.set(withTiming(-(1 - value) * W, { duration: reduce ? 0 : motion.move, easing: out }));
  }, [value, reduce, x]);
  const fill = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }} style={{ width: W, maxWidth: '100%', height: 8, borderRadius: 4, backgroundColor: c.fill, overflow: 'hidden', alignSelf: 'center', marginTop: 12 }}>
      <Animated.View style={[{ flex: 1, borderRadius: 4, backgroundColor: accent.sun }, fill]} />
    </View>
  );
}

// Where the found cards float on the stage (M25), tilted a little each way: top left, bottom right, then lower left.
const SPOTS = [
  { at: { left: 16, top: 15 }, rotate: '4deg' },
  { at: { right: 21, top: 300 }, rotate: '-5deg' },
  { at: { left: 10, top: 236 }, rotate: '-3deg' },
];
const per = { weekly: 'a week', monthly: 'a month', yearly: 'a year' } as const;

/** M25 Rescan texts, from Home or +: only what's new since last time. */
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

/** M25 reading: the searching mascot, "Reading your texts", a progress line. Never a blank screen. */
function Reading() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top + 4, paddingHorizontal: space.gutter, gap: 8 }}>
      <StageBack onPress={() => goBack()} />
      <MascotStage state="searching" />
      <StageResult title="Reading your texts">
        <Progress value={0.2} />
      </StageResult>
    </View>
  );
}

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
  const [shown, setShown] = useState(0);
  const done = shown >= found.length;
  // Nothing tracked, nothing waiting, nothing found: the texts hold no repeats yet. Not a "0 new" count.
  const nothingYet = done && !found.length && !tracked.length && !waiting;

  useEffect(() => {
    if (done) return;
    const t = setTimeout(() => setShown((n) => n + 1), 700);
    return () => clearTimeout(t);
  }, [shown, done]);

  const read = `${result.checked.toLocaleString('en-GH')} texts read${sinceDay ? ` since ${sinceDay}` : ''}`;
  const title = !done ? 'Reading your texts' : nothingYet ? 'No repeats yet' : found.length ? `${found.length} new ${found.length === 1 ? 'subscription' : 'subscriptions'}` : 'Nothing new';
  const line = done && !found.length && waiting > 0 ? `${waiting} already waiting to review` : read;
  const mascot: MascotState = !done ? 'searching' : found.length ? 'celebrate' : 'sleepy';
  // Three cards at most; the rest as "+N more".
  const cards = found.slice(0, Math.min(shown, SPOTS.length));
  const more = done ? found.length - SPOTS.length : 0;

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top + 4, paddingHorizontal: space.gutter, gap: 8 }}>
      <StageBack onPress={() => goBack()} />
      <MascotStage state={mascot}>
        {cards.map((f, i) => (
          <FloatCard key={f.id} slug={f.brand} name={f.name} line={`${cedi(f.amount)} ${per[f.cycle]}`} tag={{ text: 'New', bg: accent.sun, fg: accent.onSun }} at={SPOTS[i].at} rotate={SPOTS[i].rotate} label={`${f.name}, ${cedi(f.amount)} ${per[f.cycle]}, new`} />
        ))}
        {more > 0 && (
          <Animated.View entering={FadeIn.duration(motion.base)} style={{ position: 'absolute', zIndex: 2, right: 24, top: 70, height: 36, paddingHorizontal: 14, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: c.surface, boxShadow: c.floatShadow, transform: [{ rotate: '3deg' }] }}>
            <Text variant="caption" style={{ fontFamily: fonts.bodySemi }}>
              +{more} more
            </Text>
          </Animated.View>
        )}
      </MascotStage>
      <StageResult title={title} line={line}>
        {!done && <Progress value={found.length ? 0.35 + (shown / found.length) * 0.65 : 0.35} />}
      </StageResult>

      <View style={{ position: 'absolute', left: space.gutter, right: space.gutter, bottom: insets.bottom + 16, gap: 8, alignItems: 'center' }}>
        {nothingYet ? (
          // A first scan that found no repeats: add one by hand, or check the senders.
          <>
            <View style={{ alignSelf: 'stretch' }}>
              <Button label="Add a subscription" onPress={() => router.replace('/new/brand')} />
            </View>
            <QuietLink label="Senders we read" onPress={() => router.push('/settings/sms')} />
          </>
        ) : (
          <>
            <View style={{ alignSelf: 'stretch' }}>
              <Button
                label={!done ? 'Reading…' : found.length ? 'Review' : waiting ? `Review ${waiting} waiting` : 'Done'}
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
            {done && found.length > 0 && (
              <QuietLink
                label="Later"
                onPress={() => {
                  // Later keeps them: they wait in Review, and Home's row says so.
                  addScanResults([], found, result.payments.length);
                  router.back();
                }}
              />
            )}
          </>
        )}
      </View>
    </View>
  );
}
