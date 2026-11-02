import { useState } from 'react';
import { View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { Dialog } from '@/components/dialog';
import { Icon } from '@/components/icon';
import { Group, Row } from '@/components/settings-list';
import { SettingsScreen } from '@/components/settings-screen';
import { ReadingScreen } from '@/components/reading-screen';
import { StatusCard } from '@/components/status-card';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { connectGmail, removeAccount, setServiceOn, syncGmail, useGmail, type MailAccount } from '@/data/gmail';
import { useTheme } from '@/theme/theme';
import { accent, border } from '@/theme/tokens';

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : null);
const AVATARS = [accent.sky, accent.grape, accent.mint, accent.bubble, accent.sun];

/** A round initial for an account, coloured by its place in the list. */
function Avatar({ email, i }: { email: string; i: number }) {
  return (
    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: AVATARS[i % AVATARS.length], borderWidth: border.width, borderColor: accent.lineOnAccent, alignItems: 'center', justifyContent: 'center' }}>
      <Text variant="name" color={accent.onAccent} style={{ fontSize: 15 }}>
        {email[0].toUpperCase()}
      </Text>
    </View>
  );
}

/** 19b Gmail: the connected accounts, what they found, check now. An account that's signed out gets its own Sign in. */
export default function GmailSettings() {
  const g = useGmail();
  const { c } = useTheme();
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<MailAccount | null>(null);
  // While Gmail is read (after connecting, or Check now): the reading screen with its count.
  const [reading, setReading] = useState<{ read: number; total: number } | null>(null);
  const readGmail = async () => {
    setReading({ read: 0, total: 0 });
    const added = await syncGmail(true, (read, total) => setReading({ read, total }));
    setReading(null);
    return added;
  };

  // Adds an account, or signs one back in (Google's picker asks which).
  const connect = async () => {
    if (busy) return;
    setBusy(true);
    const r = await connectGmail();
    if (typeof r === 'object') {
      const added = await readGmail();
      showToast(added ? `${added} waiting in Review` : `${r.email} connected`);
    } else if (r === 'failed') showToast('Gmail didn’t connect');
    setBusy(false);
  };
  const check = async () => {
    if (busy) return;
    setBusy(true);
    const added = await readGmail();
    setBusy(false);
    showToast(added === null ? 'Sign in again to check' : added ? `${added} waiting in Review` : 'Nothing new');
  };

  if (reading) return <ReadingScreen title="Reading your Gmail" read={reading.read} total={reading.total} />;

  if (!g.accounts.length)
    return (
      <SettingsScreen title="Gmail" primary={{ label: busy ? 'Connecting…' : 'Continue with Google', onPress: connect }}>
        <StatusCard fill={accent.sky} ios="envelope" android="mail" title="Gmail isn’t connected" />
      </SettingsScreen>
    );

  const live = g.accounts.filter((a) => !a.signedOut);
  const newest = live.map((a) => a.lastCheckedAt).reduce<string | null>((x, y) => (!x || (y && y > x) ? y : x), null);
  const allOut = !live.length;
  const many = g.accounts.length > 1;

  return (
    <SettingsScreen title="Gmail" primary={allOut ? { label: busy ? 'Signing in…' : 'Sign in again', onPress: connect } : { label: busy ? 'Checking…' : 'Check now', onPress: check }}>
      {allOut ? (
        <StatusCard alert fill={accent.tomato} ios="envelope.badge" android="unsubscribe" title="Signed out of Gmail" detail={many ? `${g.accounts.length} accounts` : g.accounts[0].email} />
      ) : (
        <StatusCard fill={accent.mint} ios="envelope" android="mail" title="Reading receipts" detail={[many ? `${g.accounts.length} accounts` : g.accounts[0].email, newest && `Checked ${when(newest)}`].filter(Boolean).join(' · ')} />
      )}

      <Group title="ACCOUNTS">
        {g.accounts.map((a, i) => (
          <Row
            key={a.email}
            first={!i}
            lead={<Avatar email={a.email} i={i} />}
            label={a.email}
            detail={a.signedOut ? 'Signed out' : a.lastCheckedAt ? `Checked ${when(a.lastCheckedAt)}` : 'Not checked yet'}
            detailColor={a.signedOut ? accent.tomato : undefined}
            // Signed out: the row signs it back in. Signed in: it asks whether to remove it.
            onPress={a.signedOut ? connect : () => setRemoving(a)}
            right={
              a.signedOut ? (
                <View style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: accent.sun, borderWidth: border.width, borderColor: accent.lineOnAccent }}>
                  <Text variant="label" color={accent.onAccent}>
                    Sign in
                  </Text>
                </View>
              ) : undefined
            }
          />
        ))}
        <Row
          lead={
            <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.paper2, borderWidth: border.width, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
              <Icon ios="plus" android="add" size={16} color={c.ink} />
            </View>
          }
          label="Add another account"
          onPress={connect}
          right={<View />}
        />
      </Group>

      {g.found.length > 0 && (
        <View style={{ opacity: allOut ? 0.5 : 1 }}>
          <Group title="FOUND IN YOUR EMAIL">
            {g.found.map((f, i) => (
              <Row key={f.key} first={!i} lead={<BrandIcon slug={f.brand} size={28} />} label={f.name} right={<Toggle value={!g.off.includes(f.key)} onChange={(v) => setServiceOn(f.key, v)} label={`Read ${f.name} receipts`} />} />
            ))}
          </Group>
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
