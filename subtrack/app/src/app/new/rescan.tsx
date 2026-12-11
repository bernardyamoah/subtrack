import { useAmountsHidden } from '@/data/privacy';
import { isKnownService } from '@/data/brands';
import { getToday } from '@/data/today';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { ARow, ATile } from '@/components/aave';
import { Button } from '@/components/button';
import { BrandIcon } from '@/components/brand-icon';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { type Sms } from '@/data/sample-sms';
import { alertMessages, notificationsEnabled } from '@/data/notification-feed';
import { inbox, loadInbox } from '@/data/sms-inbox';
import { captureFromInbox } from '@/data/spending';
import { sortScan } from '@/data/live-sync';
import { aiAfterScan } from '@/data/ai-sort';
import { addScanResults, mergeCharges, useData, usePending, useSubscriptions, type Pending } from '@/data/store';
import { cedi, monthlyEquivalent } from '@/domain/money';
import { scanInbox } from '@/domain/scan';
import { useTheme } from '@/theme/theme';
import { layout, motion, space } from '@/theme/tokens';
import { goBack } from '@/navigation/go-back';
import { BarIcon, FlowBand, Group, Pill, Pinned } from '@/screens/band';
import { figureAt } from '@/screens/band-style';

const out = Easing.bezier(...motion.easing.out);

// Web preview only: two new charges that "arrived" since the last scan, so the screen has something to find.
const fresh: Sms[] = ['2026-09-16', '2026-10-16'].flatMap((d) => [
  { sender: 'MobileMoney', body: `Payment made for GHS 20.00 to AUDIOMACK. Current Balance: GHS 1,040.10.`, receivedAt: `${d}T09:00:00Z` },
  { sender: 'Ecobank', body: `Your card ending 4471 was debited GHS 25.00 at GOOGLE *GOOGLE ONE on ${d.slice(8)}-${d.slice(5, 7) === '09' ? 'SEP' : 'OCT'}-26.`, receivedAt: `${d}T10:00:00Z` },
]);
const extra = process.env.EXPO_OS === 'web' ? fresh : [];

/** The progress line on the band: a violet fill on an `aBandFill` track, full width. Slides in by transform. */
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
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      style={{ height: 8, borderRadius: 4, backgroundColor: c.aBandFill, overflow: 'hidden', marginTop: 4 }}>
      <Animated.View style={[{ flex: 1, borderRadius: 4, backgroundColor: c.aViolet, opacity: w ? 1 : 0 }, fill]} />
    </View>
  );
}

/** "Reading your texts" breathing 0.5 to 1 on a 1.2s linear loop while the texts are read; still under reduced motion. */
function Pulse({ children }: { children: string }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const o = useSharedValue(1);
  useEffect(() => {
    if (!reduce) o.set(withRepeat(withTiming(0.5, { duration: 600, easing: Easing.linear }), -1, true));
  }, [reduce, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.get() }));
  return (
    <Animated.View style={style}>
      <Text variant="body" color={c.aBandText2} accessibilityLiveRegion="polite">
        {children}
      </Text>
    </Animated.View>
  );
}

/** The band while reading: the pulsing line, the percent big, the bar, then how much was read. */
function ReadingBand({ value, line }: { value: number; line?: string }) {
  const { c } = useTheme();
  return (
    <FlowBand onBack={() => goBack()}>
      <View style={{ gap: 4 }}>
        <Pulse>Reading your texts</Pulse>
        <Text accessibilityRole="header" color={c.aBandText} style={figureAt(56)}>
          {Math.round(value * 100)}%
        </Text>
      </View>
      <Progress value={value} />
      {line ? (
        <Text variant="caption" color={c.aBandText2}>
          {line}
        </Text>
      ) : null}
    </FlowBand>
  );
}

type Source = 'texts' | 'alerts';
type Reads = Partial<Record<Source, number>>;
const sourceRow = {
  texts: { label: 'Payment texts', ios: 'message', android: 'sms' },
  alerts: { label: 'Payment alerts', ios: 'bell.badge', android: 'notifications_active' },
} as const;
// What a rescan reads: the texts, plus app payment alerts on Android when they're on or some are kept.
const sources = (): Source[] => (process.env.EXPO_OS === 'android' && (notificationsEnabled() || alertMessages().length) ? ['texts', 'alerts'] : ['texts']);

/** One row per source the scan reads: waiting, reading (spinner), or done with how many messages it gave. */
function Sources({ reads }: { reads: Reads }) {
  const { c } = useTheme();
  const list = sources();
  const reading = list.find((s) => reads[s] === undefined);
  return (
    <View style={{ paddingHorizontal: space.gutter, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
      <Group>
        {list.map((s, i) => {
          const n = reads[s];
          const row = sourceRow[s];
          return (
            <ARow
              key={s}
              first={i === 0}
              lead={<ATile ios={row.ios} android={row.android} />}
              label={row.label}
              detail={n === undefined ? undefined : `${n.toLocaleString('en-GH')} read`}
              value={n === undefined && s !== reading ? 'Waiting' : undefined}
              right={n !== undefined ? <Icon ios="checkmark.circle" android="check_circle" size={20} color={c.aSuccess} /> : s === reading ? <ActivityIndicator color={c.aViolet} accessibilityLabel="Reading" /> : undefined}
            />
          );
        })}
      </Group>
    </View>
  );
}

const cycleWord = { weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' } as const;

/** One found plan: its logo, name, where it was seen, then the amount and how often. */
function Found({ f, first }: { f: Pending; first: boolean }) {
  'use no memo'; // cedi() reads the mask, currency and rate at call time
  useAmountsHidden(); // re-render when the mask, currency or rate change
  const { c } = useTheme();
  return (
    <View accessible accessibilityLabel={`${f.name}, ${cedi(f.amount)} ${cycleWord[f.cycle].toLowerCase()}, new`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.aHairline }}>
      <BrandIcon slug={f.brand} label={f.name} size={44} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" color={c.aText} numberOfLines={1}>
          {f.name}
        </Text>
        <Text variant="caption" color={c.aText2} numberOfLines={1}>
          {f.evidence.from}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Text variant="body" color={c.aText}>
          {cedi(f.amount)}
        </Text>
        <Text variant="caption" color={c.aText2}>
          {cycleWord[f.cycle]}
        </Text>
      </View>
    </View>
  );
}

/** Rescan texts, from Home or +: only what's new since last time. */
export default function Rescan() {
  // Read the inbox again (anything new since the last scan is in it), then look for new plans.
  const [ready, setReady] = useState(false);
  const [reads, setReads] = useState<Reads>({});
  useEffect(() => {
    // Every debit also goes into the spending log (subscriptions are only the repeats).
    const failed = () => showToast('Couldn’t read your texts', { tone: 'error' });
    loadInbox((source, n) => setReads((r) => ({ ...r, [source]: n })))
      .then((messages) => {
        captureFromInbox(messages)
          .then(() => aiAfterScan(messages))
          .catch(failed);
        setReady(true);
      })
      // A failed read still ends Reading, with what was found before.
      .catch(() => {
        failed();
        setReady(true);
      });
  }, []);
  return ready ? <Finder reads={reads} /> : <Reading reads={reads} />;
}

/** Reading: the band with the pulsing line and a first stretch of the bar. Never a blank screen. */
function Reading({ reads }: { reads: Reads }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.aCanvas, gap: 20 }}>
      <ReadingBand value={0.2} />
      <Sources reads={reads} />
    </View>
  );
}

function Finder({ reads }: { reads: Reads }) {
  'use no memo'; // cedi() reads the mask, currency and rate at call time
  useAmountsHidden(); // re-render when the mask, currency or rate change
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
  // Pending has a plan's amount and cycle, all monthlyEquivalent reads.
  const together = found.reduce((sum, f) => sum + monthlyEquivalent(f as never), 0);
  const review = () => {
    // New finds go to the review stack, each with the message it came from as evidence.
    addScanResults([], found, result.payments.length);
    router.replace('/review');
  };

  // Done and nothing new: the whole screen goes dark, one tick, one line, one action.
  if (done && !found.length) {
    const title = nothingYet ? 'No repeats yet' : 'Nothing new';
    const line = waiting > 0 ? `${waiting} already waiting to review` : read;
    return (
      <View style={{ flex: 1, backgroundColor: c.aBand, paddingTop: insets.top + 4, paddingHorizontal: space.gutter }}>
        <StatusBar style="light" />
        <View style={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', marginLeft: -10 }}>
          <BarIcon ios="arrow.left" android="arrow_back" label="Back" color={c.aBandText} onPress={() => goBack()} />
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingBottom: 120 }}>
          <View style={{ width: 72, height: 72, marginBottom: 6, borderRadius: 36, backgroundColor: c.aBandFill, alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios="checkmark" android="check" size={28} color={c.aBandText} />
          </View>
          <Text accessibilityRole="header" color={c.aBandText} style={{ ...figureAt(30), textAlign: 'center' }}>
            {title}
          </Text>
          <Text variant="caption" color={c.aBandText2} style={{ textAlign: 'center' }}>
            {line}
          </Text>
        </View>
        <Pinned>
          {nothingYet ? (
            // A first scan that found no repeats: add one by hand, or check the senders.
            <>
              <Pill label="Add a subscription" fill={c.aBandText} text={c.aBand} onPress={() => router.replace('/new/brand')} />
              <Pill label="Senders we read" fill={c.aBand} text={c.aBandText} outline={c.aBandFill} onPress={() => router.push('/settings/sms')} />
            </>
          ) : (
            <Pill label={waiting ? `Review ${waiting} waiting` : 'Done'} fill={c.aBandText} text={c.aBand} onPress={() => (waiting ? router.replace('/review') : router.back())} />
          )}
        </Pinned>
      </View>
    );
  }

  const list = found.slice(0, shown);
  return (
    <View style={{ flex: 1, backgroundColor: c.aCanvas }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 200, gap: 20 }}>
        {!done ? (
          <ReadingBand value={0.35 + (shown / found.length) * 0.65} line={read} />
        ) : (
          <FlowBand onBack={() => goBack()}>
            <View style={{ gap: 4 }}>
              <Text variant="body" color={c.aBandText2}>
                {sinceDay ? 'Found since last scan' : 'Found in your texts'}
              </Text>
              <Text accessibilityRole="header" color={c.aBandText} style={figureAt(56)}>
                {found.length} new
              </Text>
            </View>
            <Text variant="body" color={c.aViolet}>
              {cedi(together)} a month together
            </Text>
          </FlowBand>
        )}
        {!done && <Sources reads={reads} />}
        {list.length > 0 && (
          <View style={{ paddingHorizontal: space.gutter, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
            <Group>
              {list.map((f, i) => (
                <Found key={f.id} f={f} first={i === 0} />
              ))}
            </Group>
          </View>
        )}
      </ScrollView>
      <Pinned bg={c.aCanvas}>
        <Button tone="aInk" label={!done ? 'Reading…' : `Review ${found.length}`} disabled={!done} onPress={() => (done ? review() : undefined)} />
        {done && (
          <Pill
            label="Later"
            fill={c.aCanvas}
            text={c.aText2}
            onPress={() => {
              // Later keeps them: they wait in Review, and Home's row says so.
              addScanResults([], found, result.payments.length);
              router.back();
            }}
          />
        )}
      </Pinned>
    </View>
  );
}
