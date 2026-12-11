import { autoSortWithAi, notesFrom } from '@/data/ai-sort';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { Icon } from '@/components/icon';
import { NumberRoll } from '@/components/number-roll';
import { Text } from '@/components/text';
import type { ScanFind } from '@/components/reading-screen';
import { FOREGROUND_PAGES, loadMail, peekOf, syncGmail } from '@/data/gmail';
import { isConnected, isOnboarded, markConnected, runScan, type Findings } from '@/data/onboarding';
import { usePrefs } from '@/data/prefs';
import { getSettings } from '@/data/settings';
import { loadInbox } from '@/data/sms-inbox';
import { captureFromInbox, captureFromMail } from '@/data/spending';
import { cedi, isMasked } from '@/domain/money';
import { LogoOrbit } from '@/features/onboarding/art';
import { OnbScreen } from '@/features/onboarding/screen';
import { haptic as feel } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

// The rhythm follows the message: noise flicks past, a kept payment holds long enough for its row to land.
const HOLD = { skipped: 90, passed: 140, picked: 440 } as const;
const FIRST_MS = 320; // a beat before the first message, so the screen settles
const DONE_MS = 900; // the finished state stays up long enough to register
const ios = process.env.EXPO_OS === 'ios';

type Phase = 'texts' | 'replay' | 'gmail' | 'done';
type Mail = { read: number; total: number; found: number };

// A tick for each plan that lands on the orbit; success when it's all read.
const haptic = (kind: 'find' | 'done') => (kind === 'done' ? feel.success() : feel.tick());

/** An amount as the receipt gave it: in the home currency through cedi() (so Hide amounts holds), else its own code. */
const money = (amount: number, currency: string) =>
  currency === getSettings().home ? cedi(amount) : isMasked() ? '••••' : new Intl.NumberFormat('en-GH', { style: 'currency', currency }).format(amount);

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

  const readGmail = () => {
    setGmail('running');
    setMail({ read: 0, total: 0, found: 0 });
    loadMail((read, total, found, p) => {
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

  const progress = stream.length ? shown / stream.length : 1;
  const onMail = view === 'gmail' || view === 'stopped' || (view === 'done' && gmail !== 'off');

  // One row per source: how far it is, and whether it's reading, done or stopped.
  const rows: Source[] = [];
  if (!ios) rows.push({ key: 'texts', label: 'Texts', ios: 'message', android: 'chat_bubble', share: view === 'texts' ? 0 : view === 'replay' ? progress : 1, state: view === 'texts' || view === 'replay' ? 'reading' : 'done' });
  if (gmail !== 'off' || isConnected('gmail'))
    rows.push({
      key: 'gmail',
      label: 'Gmail',
      ios: 'envelope',
      android: 'mail',
      share: gmail === 'done' ? 1 : mail.total ? mail.read / mail.total : 0,
      state: gmail === 'failed' ? 'stopped' : gmail === 'done' ? 'done' : 'reading',
    });
  const share = rows.length ? rows.reduce((n, r) => n + r.share, 0) / rows.length : 1;

  const toResults = () => {
    // Gmail already through (it finished during the replay): Results gets its finds too.
    if (gmail === 'done') runScan();
    else left = true;
    router.replace('/onboarding/results');
  };

  return (
    <OnbScreen
      tone="band"
      stageLabel={`${view === 'stopped' ? 'Gmail stopped' : onMail ? 'Reading Gmail' : 'Reading texts'}. ${finds.length} found${finds.length ? `: ${finds.map((f) => f.name).join(', ')}` : ''}`}
      stage={<ScanRing share={share} finds={finds} />}
      primary={
        view === 'stopped'
          ? {
              label: 'Try again',
              onPress: () => {
                setPhase('gmail');
                readGmail();
              },
            }
          : view === 'replay' || view === 'gmail'
            ? { label: 'Finish in background', onPress: toResults }
            : undefined
      }
      secondary={
        view === 'stopped'
          ? {
              label: 'Carry on',
              onPress: () => {
                runScan();
                router.replace('/onboarding/results');
              },
            }
          : undefined
      }>
      <View style={{ gap: 18, paddingTop: 4 }}>
        {rows.map((r) => (
          <SourceRow key={r.key} row={r} />
        ))}
      </View>
    </OnbScreen>
  );
}

type Source = { key: string; label: string; ios: 'message' | 'envelope'; android: 'chat_bubble' | 'mail'; share: number; state: 'reading' | 'done' | 'stopped' };

const RING = 120;
const STROKE = 10;
const ORBIT = 168;
const LOGO = 34;
const BOX = 2 * ORBIT + LOGO;
const CIRC = 2 * Math.PI * RING;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** The ring: a violet arc for how far the scan is, the count found in the middle, found logos popping onto the orbit. */
function ScanRing({ share, finds }: { share: number; finds: ScanFind[] }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const p = useSharedValue(share);
  useEffect(() => {
    p.set(reduce ? share : withTiming(share, { duration: 400, easing: Easing.linear }));
  }, [share, reduce, p]);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: CIRC * (1 - p.get()) }));
  // Oldest first, so each logo keeps its place on the orbit as more land.
  const logos = [...finds].reverse().map((f) => ({ id: f.id, slug: f.brand, name: f.name }));
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <LogoOrbit logos={logos} radius={ORBIT} size={LOGO} slots={8} start={15} stagger={0}>
        <Svg width={BOX} height={BOX} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
          <Circle cx={BOX / 2} cy={BOX / 2} r={RING} stroke={c.aBandFill} strokeWidth={STROKE} fill="none" />
          <AnimatedCircle cx={BOX / 2} cy={BOX / 2} r={RING} stroke={c.aViolet} strokeWidth={STROKE} fill="none" strokeLinecap="round" strokeDasharray={`${CIRC} ${CIRC}`} animatedProps={arc} />
        </Svg>
        <View style={{ alignItems: 'center' }}>
          <NumberRoll text={String(finds.length)} color={c.aBandText} style={{ fontFamily: fonts.body, fontSize: 72, lineHeight: 80, letterSpacing: -3 }} />
          <Text variant="bodyRegular" color={c.aBandText2} style={{ fontSize: 16, lineHeight: 22 }}>
            found
          </Text>
        </View>
      </LogoOrbit>
    </View>
  );
}

/** A source: its glyph, its name, a thin bar, then a check, a spinner or a stop mark. */
function SourceRow({ row }: { row: Source }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const w = useSharedValue(row.share);
  useEffect(() => {
    w.set(reduce ? row.share : withTiming(row.share, { duration: 400, easing: Easing.linear }));
  }, [row.share, reduce, w]);
  const fill = useAnimatedStyle(() => ({ width: `${Math.round(w.get() * 1000) / 10}%` }));
  const done = row.state === 'done';
  return (
    <View accessible accessibilityLabel={`${row.label}: ${row.state === 'stopped' ? 'stopped' : done ? 'done' : `${Math.round(row.share * 100)} percent`}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Icon ios={row.ios} android={row.android} size={22} color={c.aText2} />
      <Text variant="body" color={c.aText} style={{ width: 56, fontSize: 16, lineHeight: 22 }}>
        {row.label}
      </Text>
      <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: c.aFill, overflow: 'hidden' }}>
        <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: done ? c.aInk : row.state === 'stopped' ? c.aText3 : c.aViolet }, fill]} />
      </View>
      <View style={{ width: 24, alignItems: 'center' }}>
        {row.state === 'reading' ? (
          <ActivityIndicator size="small" color={c.aText3} />
        ) : (
          <Icon ios={done ? 'checkmark' : 'exclamationmark.circle'} android={done ? 'check' : 'error'} size={20} color={done ? c.aSuccess : c.aDanger} />
        )}
      </View>
    </View>
  );
}
