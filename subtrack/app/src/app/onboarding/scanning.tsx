import { autoSortWithAi, notesFrom } from '@/data/ai-sort';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';

import { ScanView, useThrottled, type ScanBar, type ScanFind, type ScanNear } from '@/components/reading-screen';
import { FOREGROUND_PAGES, loadMail, peekOf, syncGmail, useGmailStore, type MailPeek } from '@/data/gmail';
import { isConnected, isOnboarded, markConnected, runScan, type Findings, type StreamRow } from '@/data/onboarding';
import { usePrefs } from '@/data/prefs';
import { loadInbox } from '@/data/sms-inbox';
import { captureFromInbox, captureFromMail } from '@/data/spending';
import { cedi } from '@/domain/money';
import { useTheme } from '@/theme/theme';

// The rhythm follows the message: noise flicks past, a kept payment holds long enough for its row to land.
const HOLD = { skipped: 90, passed: 140, picked: 440 } as const;
const FIRST_MS = 320; // a beat before the first message, so the screen settles
const DONE_MS = 900; // the finished state stays up long enough to register
const NEAR_MS = 600; // the email on the card behind changes at most this often, so it can be read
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

/** "Spotify <no-reply@spotify.com>" → "Spotify". */
const senderName = (from: string) => from.replace(/<[^>]*>/, '').replace(/"/g, '').trim() || from;
const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** The sender's logo for a text on the grey card: the wallet or bank it came from, or the plan's own for a receipt. */
function senderBrand(row: StreamRow, sender: string) {
  if (row.via === 'gmail') return row.sub?.brand;
  const s = sender.toLowerCase();
  const known: [RegExp, string][] = [
    [/momo|mobile ?money|mtn/, 'mtnmomo'],
    [/telecel|vodafone|t-?cash/, 'telecelcash'],
    [/at ?money|airteltigo/, 'atmoney'],
    [/ecobank/, 'ecobank'],
    [/gcb/, 'gcb'],
    [/stanbic/, 'stanbic'],
    [/absa/, 'absa'],
    [/fidelity/, 'fidelity'],
    [/cal ?bank/, 'calbank'],
  ];
  return known.find(([re]) => re.test(s))?.[1];
}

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
  const { mode } = useTheme();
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
  const [peek, setPeek] = useState<MailPeek | null>(null);
  const [mailFinds, setMailFinds] = useState<ScanFind[]>([]);
  const [final, setFinal] = useState<ScanFind[] | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const account = useGmailStore((s) => s.accounts.find((a) => !a.signedOut)?.email ?? '');

  const readGmail = () => {
    setGmail('running');
    setMail({ read: 0, total: 0, found: 0 });
    setStartedAt(null);
    loadMail((read, total, found, p) => {
      if (total) setStartedAt((t) => t ?? Date.now());
      setMail({ read, total, found });
      if (!p) return;
      setPeek(p);
      const f = p.find;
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

  // What the grey card shows. Texts: the one being read (skipped ones were never read, so it keeps the last one
  // that was). Gmail: the email just looked at, at most one change every 600 ms.
  const shownPeek = useThrottled(peek, NEAR_MS);
  const reading = stream.slice(0, Math.max(shown, 1)).filter((r) => r.text).at(-1) ?? stream.find((r) => r.text);
  let near: ScanNear = { kind: 'senders' };
  if (view === 'replay' && reading) {
    const [sender, when = ''] = reading.from.split(' · ');
    near = { kind: 'message', key: reading.id, brand: senderBrand(reading, sender), from: sender, when, text: reading.text ?? '' };
  } else if (view !== 'texts' && gmail !== 'off') {
    near = shownPeek
      ? {
          kind: 'message',
          key: `${shownPeek.receivedAt}${shownPeek.subject}`,
          brand: shownPeek.find?.brand,
          from: senderName(shownPeek.from),
          when: day(shownPeek.receivedAt),
          subject: shownPeek.subject,
          text: shownPeek.find ? `${shownPeek.find.name}, ${money(shownPeek.find.amount, shownPeek.find.currency)}` : '',
        }
      : { kind: 'account', email: account };
  }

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
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <ScanView
        caption={view === 'stopped' ? 'Gmail stopped answering' : onMail ? 'Reading your Gmail' : 'Reading your texts'}
        found={finds.length}
        bar={bar}
        count={count}
        right={right}
        near={near}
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
    </>
  );
}
