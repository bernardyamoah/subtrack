import { ReadingScreen } from '@/components/reading-screen';
import { autoSortWithAi, notesFrom } from '@/data/ai-sort';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Icon } from '@/components/icon';
import { Mascot } from '@/components/mascot';
import { Text } from '@/components/text';
import { brandBySlug } from '@/data/brands';
import { isConnected, runScan, type StreamRow } from '@/data/onboarding';
import { loadInbox } from '@/data/sms-inbox';
import { loadMail } from '@/data/gmail';
import { captureFromInbox } from '@/data/spending';
import { cedi, monthlyEquivalent } from '@/domain/money';
import { accent, border, motion } from '@/theme/tokens';

const INK = '#1E1712';
const CREAM = '#FFF4E0';
// The rhythm follows the message: noise flicks past, a kept payment holds long enough for its stamp to land and be read.
const HOLD = { skipped: 90, passed: 140, picked: 440 } as const;
const FIRST_MS = 320; // a beat before the first message, so the screen settles
const DONE_MS = 900; // the finished state stays up long enough to register
const VISIBLE = 6; // rows kept in the stream; older ones scroll off the top
const out = Easing.bezier(...motion.easing.out);
const pop = Easing.bezier(...motion.easing.pop);
// Older rows fade as they climb, so the eye stays on the newest one.
const fade = (fromBottom: number) => {
  'worklet';
  return Math.max(0.2, 1 - fromBottom * 0.15);
};

const ROW_GAP = 10;

/** A payment we kept: the message as it arrived, with a stamp saying what it became. */
function Picked({ row, reduce }: { row: StreamRow; reduce: boolean }) {
  const sub = row.sub!;
  const short = (brandBySlug(sub.brand)?.name ?? sub.name).replace(/ (Premium|Plus)$/, '');
  // The stamp lands just after the message: scale from 0.6 with the pop curve, 240ms.
  const stampIn = () => {
    'worklet';
    return {
      initialValues: {
        opacity: 0,
        transform: [{ rotate: '-4deg' }, { scale: reduce ? 1 : 0.6 }],
      },
      animations: {
        opacity: withDelay(120, withTiming(1, { duration: 80 })),
        transform: [
          { rotate: '-4deg' },
          {
            scale: withDelay(120, withTiming(1, { duration: motion.move, easing: pop })),
          },
        ],
      },
    };
  };
  return (
    <View>
      <View
        style={{
          width: '92%',
          paddingHorizontal: 12,
          paddingVertical: 10,
          gap: 4,
          borderRadius: 16,
          borderBottomLeftRadius: 4,
          backgroundColor: CREAM,
          borderWidth: border.width,
          borderColor: INK,
        }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {row.via === 'gmail' ? <Icon ios="envelope" android="mail" size={13} color="#1E1712B3" /> : <Icon ios="message" android="sms" size={13} color="#1E1712B3" />}
          <Text variant="label" color="#1E1712B3" style={{ fontSize: 12, flex: 1 }} numberOfLines={1}>
            {row.from}
          </Text>
        </View>
        <Text variant="detail" color={INK} style={{ fontSize: 13 }} numberOfLines={2}>
          {row.text}
        </Text>
      </View>
      <Animated.View
        entering={stampIn}
        style={{
          alignSelf: 'flex-end',
          marginTop: -10,
          marginRight: 14,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingVertical: 4,
          paddingLeft: 4,
          paddingRight: 10,
          borderRadius: 999,
          backgroundColor: row.again ? CREAM : accent.mint,
          borderWidth: border.width,
          borderColor: INK,
          transform: [{ rotate: '-4deg' }],
        }}>
        <BrandIcon slug={sub.brand} size={22} />
        <Text variant="name" color={INK} style={{ fontSize: 13 }}>
          {row.again ? `${short} · seen again` : `${short} · ${cedi(sub.amount)}`}
        </Text>
        <Icon ios="checkmark" android="check" size={14} color={INK} />
      </Animated.View>
    </View>
  );
}

/** Rows dim as they climb. The opacity eases to its new step instead of snapping each time a message lands. */
function Dim({ depth, children }: { depth: number; children: React.ReactNode }) {
  const o = useDerivedValue(() => withTiming(fade(depth), { duration: motion.base, easing: out }), [depth]);
  const style = useAnimatedStyle(() => ({ opacity: o.get() }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** The big count: each new number rises 14px into place (180ms ease-out), like a ticker. */
const tick = () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: 14 }] },
    animations: {
      opacity: withTiming(1, { duration: 180, easing: out }),
      transform: [{ translateY: withTiming(0, { duration: 180, easing: out }) }],
    },
  };
};

/** A message we skipped unread (codes, chats) or read and passed over (money in, one-offs). */
function Other({ row }: { row: StreamRow }) {
  const skipped = row.kind === 'skipped';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View
        style={{
          width: skipped ? '66%' : '74%',
          paddingHorizontal: 12,
          paddingVertical: 10,
          gap: 6,
          borderRadius: 16,
          borderBottomLeftRadius: 4,
          borderWidth: 1.5,
          borderColor: '#FFF4E059',
        }}>
        <Text variant="label" color="#FFF4E099" style={{ fontSize: 12 }} numberOfLines={1}>
          {row.from}
        </Text>
        {skipped ? (
          // Redacted on purpose: these were never read, so there's nothing to show.
          <View style={{ gap: 6 }} accessibilityLabel="Not read">
            <View
              style={{
                width: '90%',
                height: 8,
                borderRadius: 4,
                backgroundColor: '#FFF4E026',
              }}
            />
            <View
              style={{
                width: '60%',
                height: 8,
                borderRadius: 4,
                backgroundColor: '#FFF4E026',
              }}
            />
          </View>
        ) : (
          <Text variant="detail" color="#FFF4E0B3" style={{ fontSize: 12 }} numberOfLines={1}>
            {row.text}
          </Text>
        )}
      </View>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          flexShrink: 1,
        }}>
        <Icon ios={skipped ? 'eye.slash' : 'arrow.turn.down.right'} android={skipped ? 'visibility_off' : 'subdirectory_arrow_right'} size={13} color="#FFF4E099" />
        <Text variant="label" color="#FFF4E099" style={{ fontSize: 12 }}>
          {row.why}
        </Text>
      </View>
    </View>
  );
}

/**
 * 08 Scanning, the message sorter: the inbox replays one message at a time. Payments that
 * are subscriptions get stamped and counted; codes and chats stay redacted (we never read
 * them); money in and one-offs are passed over. Then Results.
 */
export default function Scanning() {
  // Read the inbox first (the phone's payment alerts; a moment even for a busy year), then sort it.
  const [phase, setPhase] = useState<'texts' | 'gmail' | 'ready'>('texts');
  const [mail, setMail] = useState({ read: 0, total: 0 });
  useEffect(() => {
    (async () => {
      // Every debit also goes into the spending log (subscriptions are only the repeats).
      const messages = await loadInbox();
      // With "Use AI" on, what lands in To sort gets sorted straight after.
      captureFromInbox(messages).then(() => autoSortWithAi(notesFrom(messages)).catch(() => 0));
      // Gmail (when connected) is read next; its receipts only add subscriptions. It can take a while.
      if (isConnected('gmail')) {
        setPhase('gmail');
        await loadMail((read, total) => setMail({ read, total }));
      }
      setPhase('ready');
    })();
  }, []);
  return phase === 'ready' ? <Sorter /> : <ReadingScreen title={phase === 'gmail' ? 'Reading your Gmail' : 'Reading your texts'} read={mail.read} total={mail.total} unit={phase === 'gmail' ? 'emails' : ''} />;
}

function Sorter() {
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const scan = useMemo(() => runScan(), []);
  const { stream } = scan;
  const [shown, setShown] = useState(0);
  const done = shown >= stream.length;

  const latest = stream[shown - 1];
  useEffect(() => {
    if (done) {
      const t = setTimeout(() => router.replace('/onboarding/results'), DONE_MS);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setShown((n) => n + 1), latest ? HOLD[latest.kind] : FIRST_MS);
    return () => clearTimeout(t);
  }, [shown, done, latest]);

  // A light tap for each new find, in the same frame the row lands; a success when it's all done. Phone only.
  useEffect(() => {
    if (process.env.EXPO_OS === 'web') return;
    if (done) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (latest?.kind === 'picked' && !latest.again) Haptics.selectionAsync();
  }, [latest, done]);

  const sofar = stream.slice(0, shown);
  const picked = sofar.filter((r) => r.kind === 'picked' && !r.again);
  const total = picked.reduce((n, r) => n + monthlyEquivalent(r.sub!), 0);
  const progress = stream.length ? shown / stream.length : 1;
  // The fill is full width and slides in from the left, so its rounded end stays round (scaleX would squash it).
  const [trackW, setTrackW] = useState(0);
  const fillX = useSharedValue(0);
  useEffect(() => {
    fillX.set(
      withTiming(-(1 - progress) * trackW, {
        duration: reduce ? 0 : motion.move,
        easing: out,
      }),
    );
  }, [progress, trackW, reduce, fillX]);
  const bar = useAnimatedStyle(() => ({
    transform: [{ translateX: fillX.get() }],
  }));

  const read = (n: number, what: string) => `${Math.round(n * progress)} ${what}`;
  const stats = [scan.checked.sms && read(scan.checked.sms, 'texts'), scan.checked.gmail && read(scan.checked.gmail, 'emails'), read(scan.payments, 'payments')].filter(Boolean).join(' · ');

  const visible = sofar.slice(-VISIBLE);
  // The whole stream moves as one: when a message lands, the column starts one row lower and eases up
  // into place (220ms ease-out). One transform on one view, instead of a layout animation per row,
  // so rows never overlap mid-move and nothing re-lays-out while it runs. Reduced motion: no slide.
  const lift = useSharedValue(0);
  const slideIn = (h: number) => {
    if (reduce) return;
    lift.set(h + ROW_GAP);
    lift.set(withTiming(0, { duration: 220, easing: out }));
  };
  const column = useAnimatedStyle(() => ({ transform: [{ translateY: lift.get() }] }));

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: INK,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 24,
      }}>
      <StatusBar style="light" />
      <View style={{ paddingHorizontal: 20, gap: 6 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
          <Text variant="detail" color="#FFF4E0B3">
            {done ? `Done. ${picked.length} found.` : scan.checked.gmail ? 'Reading your texts and Gmail…' : 'Reading your texts…'}
          </Text>
          {/* Searching while it reads, celebrating when it's done. The swap crossfades. In the flow, so it never sits on the tile below. */}
          <Animated.View key={done ? 'done' : 'reading'} entering={FadeIn.duration(motion.base)}>
            <Mascot state={done ? 'celebrate' : 'searching'} size="sm" />
          </Animated.View>
        </View>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
          }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${picked.length} found so far, ${cedi(total)} a month`}>
            <View style={{ height: 74, overflow: 'hidden' }}>
              <Animated.View key={picked.length} entering={reduce ? FadeIn.duration(motion.fast) : tick}>
                <Text
                  variant="display"
                  color={accent.sun}
                  style={{
                    fontSize: 72,
                    lineHeight: 74,
                    fontVariant: ['tabular-nums'],
                  }}>
                  {picked.length}
                </Text>
              </Animated.View>
            </View>
            <Text variant="name" color={CREAM} style={{ paddingBottom: 10 }}>
              {'found\nso far'}
            </Text>
          </View>
          <View
            style={{
              alignItems: 'flex-end',
              paddingVertical: 8,
              paddingHorizontal: 12,
              marginBottom: 8,
              borderRadius: 16,
              backgroundColor: '#FFF4E01A',
              borderWidth: 1.5,
              borderColor: '#FFF4E040',
            }}>
            <Text variant="name" color={accent.sun} style={{ fontSize: 18, fontVariant: ['tabular-nums'] }}>
              {cedi(total)}
            </Text>
            <Text variant="label" color="#FFF4E099" style={{ fontSize: 11 }}>
              a month so far
            </Text>
          </View>
        </View>
      </View>

      <View style={{ flex: 1, minHeight: 0, justifyContent: 'flex-end', paddingHorizontal: 16, paddingTop: 12, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Animated.View style={[{ gap: ROW_GAP }, column]}>
          {visible.map((row, i) => {
            const newest = i === visible.length - 1;
            return (
              <Animated.View key={row.id} entering={FadeIn.duration(motion.base)} onLayout={newest ? (e) => slideIn(e.nativeEvent.layout.height) : undefined}>
                <Dim depth={visible.length - 1 - i}>{row.kind === 'picked' ? <Picked row={row} reduce={reduce} /> : <Other row={row} />}</Dim>
              </Animated.View>
            );
          })}
        </Animated.View>
      </View>

      <View style={{ paddingHorizontal: 20, paddingTop: 14, gap: 10 }}>
        <View
          style={{
            height: 14,
            borderRadius: 7,
            padding: 2,
            borderWidth: border.width,
            borderColor: CREAM,
            backgroundColor: '#FFF4E01F',
          }}>
          <View onLayout={(e) => setTrackW(e.nativeEvent.layout.width)} style={{ flex: 1, borderRadius: 5, overflow: 'hidden' }}>
            <Animated.View style={[{ flex: 1, borderRadius: 5, backgroundColor: accent.sun }, bar]} />
          </View>
        </View>
        <Text variant="label" color="#FFF4E099" style={{ fontSize: 12 }}>
          {stats}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon ios="lock" android="lock" size={14} color="#FFF4E099" />
          <Text variant="label" color="#FFF4E099" style={{ fontSize: 12 }}>
            Chats and codes are skipped unread
          </Text>
        </View>
      </View>
    </View>
  );
}
