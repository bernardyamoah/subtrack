import { autoSortWithAi, notesFrom } from '@/data/ai-sort';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Mark } from '@/components/mark';
import { Text } from '@/components/text';
import type { ScanBar, ScanFind } from '@/components/reading-screen';
import { FOREGROUND_PAGES, loadMail, peekOf, syncGmail } from '@/data/gmail';
import { isConnected, isOnboarded, markConnected, runScan, type Findings } from '@/data/onboarding';
import { usePrefs } from '@/data/prefs';
import { loadInbox } from '@/data/sms-inbox';
import { captureFromInbox, captureFromMail } from '@/data/spending';
import { cedi } from '@/domain/money';
import { LineButton } from '@/screens/onboarding-step';
import { useTheme } from '@/theme/theme';
import { fonts, layout, motion, radius, space } from '@/theme/tokens';

// The rhythm follows the message: noise flicks past, a kept payment holds long enough for its row to land.
const HOLD = { skipped: 90, passed: 140, picked: 440 } as const;
const FIRST_MS = 320; // a beat before the first message, so the screen settles
const DONE_MS = 900; // the finished state stays up long enough to register
const ios = process.env.EXPO_OS === 'ios';

type Phase = 'texts' | 'replay' | 'gmail' | 'done';
type Mail = { read: number; total: number; found: number };

const haptic = (kind: 'find' | 'done') => {
  if (process.env.EXPO_OS === 'web') return;
  if (kind === 'done') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  else Haptics.selectionAsync();
};

/** An amount as the receipt gave it: in the home currency through cedi() (so Hide amounts holds), else its own code. */
const money = (amount: number, currency: string) =>
  currency === 'GHS' ? cedi(amount) : new Intl.NumberFormat('en-GH', { style: 'currency', currency }).format(amount);

/** About how long the rest takes, from the rate so far; nothing until there's enough to go on. */
function timeLeft(mail: Mail, startedAt: number | null) {
  if (!startedAt || mail.read < 50 || !mail.total) return undefined;
  const perMs = mail.read / Math.max(1, Date.now() - startedAt);
  const s = Math.ceil((mail.total - mail.read) / perMs / 1000);
  return s > 90 ? `About ${Math.ceil(s / 60)} min` : `About ${Math.max(1, s)} s`;
}

// Gmail keeps reading after "Finish in the background". Once it's done and onboarding is saved (so the plans the
// texts found are tracked and nothing lands twice), what it found goes to Review through the usual sync.
let left = false;
function finishLater() {
  const go = () => syncGmail(true, undefined, 0).catch(() => null);
  if (isOnboarded()) return void go();
  const stop = usePrefs.subscribe((p) => {
    if (!p.onboarded) return;
    stop();
    go();
  });
}

/**
 * S · Scan (BRIEF.md › S): one screen from the first text to Results. The texts are read (S1), then replayed one
 * message at a time (S2) while Gmail is read alongside; then Gmail shows live (S3 asking, S4 reading), each plan it
 * names landing on the list; then Done (S5) and Results. Gmail failing part way stops on S7. iOS starts at Gmail.
 */
export default function Scanning() {
  // ?preview=texts|gmail|both opens the scan straight from the URL in development (gmail alone is the iOS flow).
  const { preview } = useLocalSearchParams<{ preview?: string }>();
  if (__DEV__ && preview) {
    if (preview !== 'gmail') markConnected('sms');
    if (preview !== 'texts') markConnected('gmail');
  }
  const [phase, setPhase] = useState<Phase>(ios ? 'gmail' : 'texts');
  const [scan, setScan] = useState<Findings | null>(null);
  const [shown, setShown] = useState(0);
  const [gmail, setGmail] = useState<'off' | 'running' | 'done' | 'failed'>('off');
  const [mail, setMail] = useState<Mail>({ read: 0, total: 0, found: 0 });
  const [mailFinds, setMailFinds] = useState<ScanFind[]>([]);
  const [final, setFinal] = useState<ScanFind[] | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);

  const readGmail = () => {
    setGmail('running');
    setMail({ read: 0, total: 0, found: 0 });
    setStartedAt(null);
    loadMail((read, total, found, p) => {
      if (total) setStartedAt((t) => t ?? Date.now());
      setMail({ read, total, found });
      const f = p?.find;
      if (f) setMailFinds((xs) => (xs.some((x) => x.brand === f.brand) ? xs : [{ id: `gmail-${f.brand}`, brand: f.brand, name: f.name, amount: money(f.amount, f.currency) }, ...xs]));
    }, FOREGROUND_PAGES).then(async (emails) => {
      if (!emails) return void setGmail('failed');
      await captureFromMail(emails).catch(() => null);
      // The full scan, texts and mail: Done lists what Results will show, Gmail's finds on top.
      const all = runScan();
      // Gmail's plans keep the amount as the receipt gave it, as they showed while landing.
      const asLanded = new Map<string, string>();
      emails.forEach((e) => {
        const f = peekOf(e).find;
        if (f) asLanded.set(f.brand, money(f.amount, f.currency));
      });
      setFinal(
        [...all.found]
          .sort((a, b) => Number(b.via.includes('gmail') && !a.via.includes('gmail')) - Number(a.via.includes('gmail') && !b.via.includes('gmail')))
          .map((f) => ({ id: f.sub.id, brand: f.sub.brand, name: f.sub.name, amount: (!f.via.includes('sms') && asLanded.get(f.sub.brand)) || cedi(f.sub.amount) })),
      );
      setGmail('done');
      if (left) finishLater();
    });
  };

  useEffect(() => {
    left = false;
    (async () => {
      // Every debit also goes into the spending log (subscriptions are only the repeats). With "Use AI" on, what
      // lands in To sort gets sorted straight after. On iOS the inbox is what the Shortcut has handed over so far;
      // it isn't scanned for plans (runScan skips texts there), so the screen starts on Gmail.
      const messages = await loadInbox();
      captureFromInbox(messages).then(() => autoSortWithAi(notesFrom(messages)).catch(() => 0));
      // Gmail is read alongside the texts' replay; its finds show once the replay is through.
      if (isConnected('gmail')) readGmail();
      const texts = runScan({ withMail: false });
      setScan(texts);
      setPhase(texts.stream.length ? 'replay' : isConnected('gmail') ? 'gmail' : 'done');
    })();
  }, []);

  // S2: the texts replay one message at a time.
  const stream = useMemo(() => scan?.stream ?? [], [scan]);
  const latest = stream[shown - 1];
  useEffect(() => {
    if (phase !== 'replay') return;
    const end = shown >= stream.length;
    const t = setTimeout(() => (end ? setPhase(gmail === 'off' ? 'done' : 'gmail') : setShown((n) => n + 1)), latest ? HOLD[latest.kind] : FIRST_MS);
    return () => clearTimeout(t);
  }, [phase, shown, stream.length, latest, gmail]);
  useEffect(() => {
    if (phase === 'replay' && latest?.kind === 'picked' && !latest.again) haptic('find');
  }, [phase, latest]);

  // Once on Gmail, what it says decides the screen: still reading, done (S5), or stopped (S7).
  const view = phase === 'gmail' ? (gmail === 'done' ? 'done' : gmail === 'failed' ? 'stopped' : 'gmail') : phase;

  const textFinds: ScanFind[] = useMemo(
    () =>
      stream
        .slice(0, shown)
        .filter((r) => r.kind === 'picked' && !r.again && r.sub)
        .map((r) => ({ id: r.id, brand: r.sub!.brand, name: r.sub!.name, amount: cedi(r.sub!.amount) }))
        .reverse(),
    [stream, shown],
  );
  // A plan in both counts once, from the texts.
  const liveMail = mailFinds.filter((m) => !textFinds.some((t) => t.brand === m.brand));
  const showMail = view === 'gmail' || view === 'stopped' || view === 'done';
  const finds = view === 'done' && final ? final : (showMail ? [...liveMail, ...textFinds] : textFinds);
  const mailCount = showMail ? liveMail.length : 0;
  useEffect(() => {
    if (view === 'gmail' && mailCount) haptic('find');
  }, [view, mailCount]);

  useEffect(() => {
    if (view !== 'done') return;
    haptic('done');
    const t = setTimeout(() => router.replace('/onboarding/results'), DONE_MS);
    return () => clearTimeout(t);
  }, [view]);

  const texts = scan?.checked.sms ?? 0;
  const progress = stream.length ? shown / stream.length : 1;
  const n = (x: number) => x.toLocaleString('en-GH');
  const onMail = view === 'gmail' || view === 'stopped' || (view === 'done' && gmail !== 'off');
  const replayLeft = Math.max(1, Math.ceil(stream.slice(shown).reduce((ms, r) => ms + HOLD[r.kind], 0) / 1000));

  let bar: ScanBar = { waiting: true };
  let count = 'MoMo and bank texts';
  let right: string | undefined;
  if (view === 'replay') {
    bar = { share: progress };
    count = `${n(Math.round(texts * progress))} of ${n(texts)} texts`;
    right = `About ${replayLeft} s`;
  } else if (view === 'gmail') {
    bar = mail.total ? { share: mail.read / mail.total } : { waiting: true };
    count = mail.total ? `${n(mail.read)} of ${n(mail.total)} emails` : 'Asking Gmail for receipts';
    right = timeLeft(mail, startedAt);
  } else if (view === 'stopped') {
    bar = { stopped: mail.total ? mail.read / mail.total : 0 };
    count = `${n(mail.read)} of ${n(mail.total)} emails`;
  } else if (view === 'done') {
    bar = { share: 1 };
    count = onMail ? `${n(mail.total)} of ${n(mail.total)} emails` : `${n(texts)} of ${n(texts)} texts`;
    right = 'Done';
  }

  const toResults = () => {
    // Gmail already through (it finished during the replay): Results gets its finds too.
    if (gmail === 'done') runScan();
    else left = true;
    router.replace('/onboarding/results');
  };
  const foot =
    view === 'stopped'
      ? {
          label: 'Carry on without the rest',
          onPress: () => {
            runScan();
            router.replace('/onboarding/results');
          },
        }
      : view === 'replay' || view === 'gmail'
        ? { label: 'Finish in the background', onPress: toResults }
        : undefined;

  return (
    <ScanScreen
      caption={view === 'stopped' ? 'Gmail stopped answering' : onMail ? 'Reading your Gmail' : 'Reading your texts'}
      bar={bar}
      count={count}
      right={right}
      finds={finds}
      foot={foot}
      action={
        view === 'stopped'
          ? {
              label: 'Try again',
              onPress: () => {
                setPhase('gmail');
                readGmail();
              },
            }
          : undefined
      }
    />
  );
}

const linear = Easing.linear;

/** The bar: `aViolet` on `aBandFill`, moving linearly. Waiting: a short piece sweeps across (still under reduced motion). */
function Bar({ bar }: { bar: ScanBar }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const share = 'share' in bar ? bar.share : 'stopped' in bar ? bar.stopped : 0;
  const waiting = 'waiting' in bar;
  const w = useSharedValue(share);
  const sweep = useSharedValue(0);
  useEffect(() => {
    w.set(reduce ? share : withTiming(share, { duration: 400, easing: linear }));
  }, [share, reduce, w]);
  useEffect(() => {
    sweep.set(0);
    if (waiting && !reduce) sweep.set(withRepeat(withTiming(1, { duration: 1200, easing: linear }), -1));
  }, [waiting, reduce, sweep]);
  const fill = useAnimatedStyle(() => ({ width: `${Math.round(w.get() * 1000) / 10}%` }));
  const chunk = useAnimatedStyle(() => ({ left: `${-30 + sweep.get() * 130}%` }));
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: c.aBandFill, overflow: 'hidden' }}>
      {waiting ? (
        <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, width: '30%', borderRadius: 4, backgroundColor: c.aViolet }, chunk]} />
      ) : (
        <Animated.View style={[{ height: 8, borderRadius: 4, backgroundColor: 'stopped' in bar ? c.aBandText2 : c.aViolet }, fill]} />
      )}
    </View>
  );
}

/**
 * G09 Scanning: the whole screen is the band. The mark, what is being read, the share as one big figure, the bar,
 * then the plans found so far as logos. Try again (Gmail stopped) and the foot button sit under it.
 */
function ScanScreen({
  caption,
  bar,
  count,
  right,
  finds,
  foot,
  action,
}: {
  caption: string;
  bar: ScanBar;
  count: string;
  right?: string;
  finds: ScanFind[];
  foot?: { label: string; onPress: () => void };
  action?: { label: string; onPress: () => void };
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const share = 'share' in bar ? bar.share : 'stopped' in bar ? bar.stopped : null;
  const shown = finds.slice(0, 6);
  return (
    <View style={{ flex: 1, backgroundColor: c.aBand, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, paddingHorizontal: space.gutter }}>
      <View style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, paddingHorizontal: 28 }}>
          <Mark size={88} onBand />
          <Text variant="bodyRegular" color={c.aBandText2} style={{ textAlign: 'center' }}>
            {caption}
          </Text>
          <Text accessibilityLabel={share === null ? caption : `${Math.round(share * 100)} percent`} color={c.aBandText} style={{ fontFamily: fonts.body, fontSize: 64, lineHeight: 70, letterSpacing: -3, fontVariant: ['tabular-nums'] }}>
            {share === null ? '…' : `${Math.round(share * 100)}%`}
          </Text>
          <View style={{ alignSelf: 'stretch', gap: 10 }}>
            <Bar bar={bar} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <Text variant="caption" color={c.aBandText2} style={{ flexShrink: 1 }} numberOfLines={1}>
                {count}
              </Text>
              {right ? (
                <Text variant="caption" color={c.aBandText}>
                  {right}
                </Text>
              ) : null}
            </View>
          </View>
          <View style={{ alignItems: 'center', gap: 12, paddingTop: 12, minHeight: 80 }} accessible accessibilityLiveRegion="polite" accessibilityLabel={finds.length ? `${finds.length} found so far: ${finds.map((f) => f.name).join(', ')}` : 'Nothing found yet'}>
            {finds.length ? (
              <>
                <Text variant="caption" color={c.aBandText2}>
                  Found so far
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
                  {shown.map((f) => (
                    <Animated.View key={f.id} entering={FadeIn.duration(motion.base)}>
                      <BrandIcon slug={f.brand} label={f.name} size={36} outline="transparent" />
                    </Animated.View>
                  ))}
                  {finds.length > shown.length && (
                    <View style={{ height: 36, minWidth: 36, paddingHorizontal: 8, borderRadius: radius.tile, backgroundColor: c.aBandFill, alignItems: 'center', justifyContent: 'center' }}>
                      <Text variant="caption" color={c.aBandText}>{`+${finds.length - shown.length}`}</Text>
                    </View>
                  )}
                </View>
              </>
            ) : null}
          </View>
        </View>
        <View style={{ gap: 10, minHeight: 52 }}>
          {action ? (
            <Animated.View entering={FadeIn.duration(motion.base)}>
              <Button tone="aFill" label={action.label} onPress={action.onPress} />
            </Animated.View>
          ) : null}
          {foot ? <LineButton band label={foot.label} onPress={foot.onPress} /> : null}
        </View>
      </View>
    </View>
  );
}
