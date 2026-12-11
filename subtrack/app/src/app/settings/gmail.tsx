import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AaveScreen, AHeading, ARow, AStatus } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { Dialog } from '@/components/dialog';
import { Icon } from '@/components/icon';
import { ReadBox } from '@/components/read-box';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { connectGmail, FOREGROUND_PAGES, type MailFind, removeAccount, setServiceOn, stillReading, syncGmail, useGmail, useGmailStore, type MailAccount } from '@/data/gmail';
import { brandForMerchant } from '@/data/brands';
import { useAmountsHidden } from '@/data/privacy';
import { parseEmail } from '@/domain/email-parser';
import { original } from '@/domain/money';
import { titleCase } from '@/domain/spending';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : null);
const services = ['netflix', 'spotify', 'youtube', 'googleone', 'chatgpt', 'notion', 'duolingo', 'canva', 'dstv'];

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** A connected account as a pill: a violet initial and the address. Signed out: it signs back in. */
function Account({ a, onPress }: { a: MailAccount; onPress?: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={a.signedOut ? `${a.email}, signed out. Sign in` : onPress ? `${a.email}. Remove` : a.email}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingLeft: 6, paddingRight: 14, borderRadius: radius.pill, backgroundColor: c.aFill, alignSelf: 'flex-start', opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.aViolet, alignItems: 'center', justifyContent: 'center' }}>
        <Text color={c.aOnViolet} style={{ fontFamily: fonts.body, fontSize: 13, lineHeight: 18 }}>
          {a.email.charAt(0).toUpperCase()}
        </Text>
      </View>
      <Text variant="caption" color={c.aText} numberOfLines={1} style={{ flexShrink: 1 }}>
        {a.email}
      </Text>
      {a.signedOut ? (
        <Text variant="caption" color={c.aDanger}>
          Sign in
        </Text>
      ) : onPress ? (
        <Icon ios="xmark" android="close" size={14} color={c.aText3} />
      ) : null}
    </Pressable>
  );
}

/** One step of the funnel: a centred pill, narrower each step down. */
function Step({ label, width, bg, fg }: { label: string; width: `${number}%`; bg: string; fg: string }) {
  return (
    <View style={{ width, alignSelf: 'center', height: 44, borderRadius: radius.pill, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text variant="body" color={fg} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** F03 Gmail: the accounts, how many emails became receipts, the latest ones, check now. A signed-out account gets its own Sign in. */
export default function GmailSettings() {
  'use no memo';
  const { c } = useTheme();
  const g = useGmail();
  const hidden = useAmountsHidden();
  const [leaving, setLeaving] = useState(false);
  const [removing, setRemoving] = useState<MailAccount | null>(null);
  const [busy, setBusy] = useState(false);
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
    } else if (r === 'failed') showToast('Gmail didn’t connect', { tone: 'error' });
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
      <AaveScreen title="Gmail">
        <AStatus title="Gmail isn’t connected" action={{ label: busy ? 'Connecting…' : 'Continue with Google', onPress: connect }} />
        <ReadBox read title="What it reads" items={['Receipts from shops and apps', 'Renewal and billing emails']}>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', paddingTop: 2 }}>
            {services.map((s) => (
              <BrandIcon key={s} slug={s} size={24} />
            ))}
          </View>
        </ReadBox>
      </AaveScreen>
    );

  const live = g.accounts.filter((a) => !a.signedOut);
  const newest = live.map((a) => a.lastCheckedAt).reduce<string | null>((x, y) => (!x || (y && y > x) ? y : x), null);
  const allOut = !live.length;
  const looked = live.reduce((n, a) => n + (g.mail[a.email]?.pass.looked ?? 0), 0);
  const many = g.accounts.length > 1;
  // New finds first: the ones arriving while it reads, or the ones the last check brought in.
  const newKeys = new Set([...arriving.map((f) => f.key), ...fresh]);
  const shownFinds = [...arriving.filter((f) => !g.found.some((x) => x.key === f.key)), ...g.found].sort((a, b) => Number(newKeys.has(b.key)) - Number(newKeys.has(a.key)));

  // Every receipt the reads kept, newest first, as the charge it was read as.
  const latest = live
    .flatMap((a) => g.mail[a.email]?.kept ?? [])
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
    .flatMap((e) => {
      const tx = parseEmail(e);
      return tx ? [{ e, tx, brand: brandForMerchant(tx.merchant) }] : [];
    })
    .slice(0, 5);
  const kept = live.reduce((n, a) => n + (g.mail[a.email]?.kept.length ?? 0), 0);

  return (
    <AaveScreen key={hidden ? 'hidden' : 'shown'} title="Gmail" primary={allOut ? undefined : { label: busy ? 'Checking…' : 'Check now', onPress: check }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {g.accounts.map((a) => (
          // Signed out: it signs back in. With several accounts, a signed-in one asks whether to remove just it.
          <Account key={a.email} a={a} onPress={a.signedOut ? connect : many ? () => setRemoving(a) : undefined} />
        ))}
        <Pressable
          onPress={connect}
          accessibilityRole="button"
          accessibilityLabel="Add another account"
          style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, backgroundColor: c.aFill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
          <Icon ios="plus" android="add" size={18} color={c.aText} />
        </Pressable>
      </View>

      {reading ? (
        <AStatus
          title="Checking your Gmail"
          detail={reading.total ? `${reading.read.toLocaleString('en-GH')} of ${reading.total.toLocaleString('en-GH')} emails` : 'Asking Gmail for receipts'}
          bar={reading.total ? reading.read / reading.total : null}
        />
      ) : result !== null ? (
        <AStatus title={result ? `${result} new from Gmail` : 'Nothing new'} detail="Checked just now" action={result ? { label: `Review ${result}`, onPress: () => router.push('/review') } : undefined} />
      ) : allOut ? (
        <AStatus title="Signed out of Gmail" detail={many ? `${g.accounts.length} accounts` : g.accounts[0].email} action={{ label: busy ? 'Signing in…' : 'Sign in again', onPress: connect }} />
      ) : stillReading() || !newest ? (
        <AStatus title={stillReading() ? 'Still reading older mail' : 'Not checked yet'} detail={stillReading() ? `${looked.toLocaleString('en-GH')} looked at so far` : undefined} />
      ) : null}

      {!allOut && (
        <View style={{ gap: 6 }}>
          <Step label={`${looked.toLocaleString('en-GH')} emails`} width="100%" bg={c.aFill} fg={c.aText3} />
          <Step label={`${g.found.length.toLocaleString('en-GH')} services`} width="78%" bg={c.aVioletSoft} fg={c.aVioletText} />
          <Step label={`${kept.toLocaleString('en-GH')} receipts`} width="56%" bg={c.aViolet} fg={c.aOnViolet} />
          {newest && !stillReading() && (
            <Text variant="caption" color={c.aText3} style={{ textAlign: 'center', paddingTop: 4 }}>
              {`Checked ${when(newest)}`}
            </Text>
          )}
        </View>
      )}

      {latest.length > 0 && (
        <View style={{ gap: 4 }}>
          <AHeading>Latest receipts</AHeading>
          <View>
            {latest.map(({ e, tx, brand }, i) => (
              <ARow
                key={`${e.receivedAt}${e.subject}`}
                first={!i}
                lead={<BrandIcon slug={brand?.slug ?? tx.merchant} label={brand?.name ?? titleCase(tx.merchant)} size={36} />}
                label={brand?.name ?? titleCase(tx.merchant)}
                detail={`${brand ? 'Plan' : 'Receipt'} · ${hidden ? '••••' : original(tx.amount, tx.currency)}`}
                value={day(e.receivedAt)}
              />
            ))}
          </View>
        </View>
      )}

      {shownFinds.length > 0 && (
        <View style={{ gap: 4, opacity: allOut && !reading ? 0.5 : 1 }}>
          <AHeading>Services</AHeading>
          <View>
            {shownFinds.map((f, i) => (
              <ARow key={f.key} first={!i} lead={<BrandIcon slug={f.brand} label={f.name} size={36} />} label={f.name} detail={newKeys.has(f.key) ? 'New' : undefined} right={<Toggle aave value={!g.off.includes(f.key)} onChange={(v) => setServiceOn(f.key, v)} label={`Read ${f.name} receipts`} />} />
            ))}
          </View>
        </View>
      )}

      <Pressable
        onPress={() => setLeaving(true)}
        accessibilityRole="button"
        accessibilityLabel="Disconnect Gmail"
        style={({ pressed }) => ({ height: 48, paddingHorizontal: 20, borderRadius: radius.pill, backgroundColor: c.aFill, alignSelf: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
        <Text variant="body" color={c.aDanger}>
          Disconnect Gmail
        </Text>
      </Pressable>

      <Dialog
        open={!!removing}
        title={`Remove ${removing?.email ?? ''}?`}
        confirmLabel="Remove"
        destructive
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          const a = removing!;
          setRemoving(null);
          await removeAccount(a.email).then(
            () => showToast(`${a.email} removed`, { tone: 'deleted' }),
            () => showToast(`Couldn’t remove ${a.email}`, { tone: 'error' }),
          );
        }}
      />
      <Dialog
        open={leaving}
        title={many ? `Disconnect ${g.accounts.length} accounts?` : `Disconnect ${g.accounts[0].email}?`}
        confirmLabel="Disconnect"
        destructive
        onCancel={() => setLeaving(false)}
        onConfirm={async () => {
          setLeaving(false);
          // One at a time: each signs out of Google before the next. One that fails doesn't stop the rest.
          const failed: string[] = [];
          for (const a of g.accounts) await removeAccount(a.email).catch(() => failed.push(a.email));
          showToast(failed.length ? `Couldn’t disconnect ${failed.join(', ')}` : 'Gmail disconnected', { tone: failed.length ? 'error' : 'deleted' });
        }}
      />
    </AaveScreen>
  );
}
