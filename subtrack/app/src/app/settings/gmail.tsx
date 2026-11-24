import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { Dialog } from '@/components/dialog';
import { Icon } from '@/components/icon';
import { Chip, InkCard, Section } from '@/components/ink';
import { PressCard } from '@/components/press-card';
import { ReadBox } from '@/components/read-box';
import { ScanBarView } from '@/components/reading-screen';
import { Row } from '@/components/settings-list';
import { SettingsScreen } from '@/components/settings-screen';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { connectGmail, FOREGROUND_PAGES, type MailFind, removeAccount, setServiceOn, stillReading, syncGmail, useGmail, useGmailStore, type MailAccount } from '@/data/gmail';
import { useTheme } from '@/theme/theme';
import { accent, radius } from '@/theme/tokens';

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : null);
const services = ['netflix', 'spotify', 'youtube', 'googleone', 'chatgpt', 'notion', 'duolingo', 'canva', 'dstv'];

/** A 36 px glyph tile, so glyph rows line up with logo rows. */
function Tile({ ios, android }: { ios: string; android: string }) {
  const { c } = useTheme();
  return (
    <View style={{ width: 36, height: 36, borderRadius: radius.sm, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <Icon ios={ios as never} android={android as never} size={20} color={c.ink} />
    </View>
  );
}

/** The status card (K41): a heading and one line, then the card's one action when it has one. While Gmail is read, the 6 px bar (G1). */
function Status({ title, detail, action, bar }: { title: string; detail?: string; action?: { label: string; onPress: () => void }; bar?: number | 'waiting' }) {
  const { c } = useTheme();
  return (
    <InkCard>
      <View style={{ gap: 4 }}>
        <Text variant="heading" color={c.heroInk}>
          {title}
        </Text>
        {detail ? (
          <Text variant="caption" color={c.heroSoft}>
            {detail}
          </Text>
        ) : null}
      </View>
      {bar !== undefined && <ScanBarView bar={bar === 'waiting' ? { waiting: true } : { share: bar }} height={6} />}
      {action && (
        <PressCard onPress={action.onPress} fill={accent.sun} accessibilityLabel={action.label} style={{ height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' }}>
          <Text variant="body" color={accent.onSun}>
            {action.label}
          </Text>
        </PressCard>
      )}
    </InkCard>
  );
}

function Group({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>{children}</View>;
}

/** 19b Gmail: the connected accounts, what they found, check now. An account that's signed out gets its own Sign in. */
export default function GmailSettings() {
  const { c } = useTheme();
  const g = useGmail();
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<MailAccount | null>(null);
  // While Gmail is read (after connecting, or Check now) the page stays: the status card shows how far in (G1), and
  // each plan it names joins the top of "Found in your email" marked New (BRIEF.md › S).
  const [reading, setReading] = useState<{ read: number; total: number } | null>(null);
  const [arriving, setArriving] = useState<MailFind[]>([]);
  const [fresh, setFresh] = useState<string[]>([]);
  // What the last check brought in (G2): N to review, or nothing new. Stays until the page is left.
  const [result, setResult] = useState<number | null>(null);
  const readGmail = async () => {
    const before = new Set(useGmailStore.getState().found.map((f) => f.key));
    setResult(null);
    setArriving([]);
    setReading({ read: 0, total: 0 });
    // Stays up at least a moment, so a quick check reads as a check and not a flicker.
    const [added] = await Promise.all([
      syncGmail(
        true,
        (read, total, _found, p) => {
          setReading({ read, total });
          const f = p?.find;
          if (f && !before.has(f.brand)) setArriving((xs) => (xs.some((x) => x.key === f.brand) ? xs : [{ key: f.brand, brand: f.brand, name: f.name }, ...xs]));
        },
        FOREGROUND_PAGES,
      ),
      new Promise((r) => setTimeout(r, 1400)),
    ]);
    setReading(null);
    setArriving([]);
    setFresh(useGmailStore.getState().found.map((f) => f.key).filter((k) => !before.has(k)));
    if (added !== null) setResult(added);
    return added;
  };

  // Adds an account, or signs one back in (Google's picker asks which).
  const connect = async () => {
    if (busy) return;
    setBusy(true);
    const r = await connectGmail();
    if (typeof r === 'object') {
      const added = await readGmail();
      if (!added) showToast(`${r.email} connected`);
    } else if (r === 'failed') showToast('Gmail didn’t connect');
    setBusy(false);
  };
  const check = async () => {
    if (busy) return;
    setBusy(true);
    const added = await readGmail();
    setBusy(false);
    if (added === null) showToast('Sign in again to check');
  };

  if (!g.accounts.length)
    return (
      <SettingsScreen title="Gmail">
        <Status title="Gmail isn’t connected" action={{ label: busy ? 'Connecting…' : 'Continue with Google', onPress: connect }} />
        <ReadBox read title="What it reads" items={['Receipts from shops and apps', 'Renewal and billing emails']}>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', paddingTop: 2 }}>
            {services.map((s) => (
              <BrandIcon key={s} slug={s} size={24} />
            ))}
          </View>
        </ReadBox>
      </SettingsScreen>
    );

  const live = g.accounts.filter((a) => !a.signedOut);
  const newest = live.map((a) => a.lastCheckedAt).reduce<string | null>((x, y) => (!x || (y && y > x) ? y : x), null);
  const allOut = !live.length;
  const looked = live.reduce((n, a) => n + (g.mail[a.email]?.pass.looked ?? 0), 0);
  const many = g.accounts.length > 1;
  // New finds first: the ones arriving while it reads, or the ones the last check brought in.
  const newKeys = new Set([...arriving.map((f) => f.key), ...fresh]);
  const shownFinds = [...arriving.filter((f) => !g.found.some((x) => x.key === f.key)), ...g.found].sort((a, b) => Number(newKeys.has(b.key)) - Number(newKeys.has(a.key)));

  return (
    <SettingsScreen title="Gmail" primary={allOut ? undefined : { label: busy ? 'Checking…' : 'Check now', onPress: check }}>
      {reading ? (
        <Status
          title="Checking your Gmail"
          detail={reading.total ? `${reading.read.toLocaleString('en-GH')} of ${reading.total.toLocaleString('en-GH')} emails` : 'Asking Gmail for receipts'}
          bar={reading.total ? reading.read / reading.total : 'waiting'}
        />
      ) : result !== null ? (
        <Status
          title={result ? `${result} new from Gmail` : 'Nothing new'}
          detail="Checked just now"
          action={result ? { label: `Review ${result}`, onPress: () => router.push('/review') } : undefined}
        />
      ) : allOut ? (
        <Status title="Signed out of Gmail" detail={many ? `${g.accounts.length} accounts` : g.accounts[0].email} action={{ label: busy ? 'Signing in…' : 'Sign in again', onPress: connect }} />
      ) : (
        <Status
          title={stillReading() ? 'Still reading older mail' : 'Reading your Gmail'}
          detail={[many ? `${g.accounts.length} accounts` : null, stillReading() ? `${looked.toLocaleString('en-GH')} looked at so far` : newest ? `Checked ${when(newest)}` : 'Not checked yet'].filter(Boolean).join(' · ')}
        />
      )}

      <Group>
        {g.accounts.map((a, i) => (
          <Row
            key={a.email}
            first={!i}
            lead={<Tile ios="envelope" android="mail" />}
            label={a.email}
            // One account: its check time is on the card. Several: each row says its own.
            detail={a.signedOut ? 'Signed out' : many ? (a.lastCheckedAt ? `Checked ${when(a.lastCheckedAt)}` : 'Not checked yet') : undefined}
            detailColor={a.signedOut ? c.danger : undefined}
            // Signed out: the row signs it back in. Signed in: it asks whether to remove it.
            onPress={a.signedOut ? connect : () => setRemoving(a)}
            right={<Chip label={a.signedOut ? 'Sign in' : 'Remove'} tone={a.signedOut ? 'ink' : 'fill'} />}
          />
        ))}
        <Row lead={<Tile ios="plus" android="add" />} label="Add another account" onPress={connect} />
      </Group>

      {shownFinds.length > 0 && (
        <View style={{ opacity: allOut && !reading ? 0.5 : 1 }}>
          <Section title="Found in your email">
            <Group>
              {shownFinds.map((f, i) => (
                <Row key={f.key} first={!i} lead={<BrandIcon slug={f.brand} label={f.name} size={36} />} label={f.name} detail={newKeys.has(f.key) ? 'New' : undefined} right={<Toggle value={!g.off.includes(f.key)} onChange={(v) => setServiceOn(f.key, v)} label={`Read ${f.name} receipts`} />} />
              ))}
            </Group>
          </Section>
        </View>
      )}

      <Dialog
        open={!!removing}
        title={`Remove ${removing?.email ?? ''}?`}
        confirmLabel="Remove"
        destructive
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          const a = removing!;
          setRemoving(null);
          await removeAccount(a.email);
          showToast(`${a.email} removed`, { tone: 'deleted' });
        }}
      />
    </SettingsScreen>
  );
}
