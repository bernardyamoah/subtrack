import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { Dialog } from '@/components/dialog';
import { InkCard, Section } from '@/components/ink';
import { PressCard } from '@/components/press-card';
import { Group, Row } from '@/components/settings-list';
import { SettingsScreen } from '@/components/settings-screen';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { sendersFor, sourceLabels } from '@/data/brands';
import { updateSettings, useSettings } from '@/data/settings';
import { country } from '@/domain/currency';
import { loadInbox } from '@/data/sms-inbox';
import { sourceForSender } from '@/domain/sms-parser';
import { agoLabel, sendTest, useShortcutLast, whenLabel } from '@/lib/shortcut';
import { useData } from '@/data/store';
import type { PaymentSource } from '@/domain/types';
import { useTheme } from '@/theme/theme';
import { accent, radius } from '@/theme/tokens';

/** The senders read where you are, by name ("MTN MoMo", "Ecobank"). */
const sendersIn = (country: string) => sendersFor(country).map((id) => ({ id, name: sourceLabels[id].replace(/ card$/, '') }));

/** The status card's one action (DESIGN.md › InkCard on a settings sub-page): a sun button inside the card. */
function CardAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <PressCard onPress={onPress} fill={accent.sun} accessibilityLabel={label} style={{ height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' }}>
      <Text variant="body" color={accent.onSun}>
        {label}
      </Text>
    </PressCard>
  );
}

/** "MTN MoMo", "Ecobank": the wallet or bank a sender ID belongs to, or the ID itself. */
const senderName = (sender: string) => {
  const source = sourceForSender(sender);
  return source ? sourceLabels[source].replace(/ card$/, '') : sender.trim();
};

/** Payment texts: Android reads the inbox (K40); an iPhone gets them from the Shortcut (I06). */
export default function SmsSettings() {
  return process.env.EXPO_OS === 'ios' ? <ShortcutSettings /> : <InboxSettings />;
}

/**
 * I06 Settings › Payment texts (iOS): whether the Shortcut is delivering (the last text and when), a test, the
 * senders that have texted so far, and the setup again. No Stop: turning it off means deleting the automation.
 */
function ShortcutSettings() {
  const { c } = useTheme();
  const last = useShortcutLast();
  const [texted, setTexted] = useState<{ name: string; slug: string; at: number }[]>([]);
  useEffect(() => {
    loadInbox().then((texts) => {
      // Newest text per sender, newest sender first.
      const by = new Map<string, { name: string; slug: string; at: number }>();
      texts.forEach((t) => {
        const name = senderName(t.sender);
        const at = new Date(t.receivedAt).getTime();
        if ((by.get(name)?.at ?? 0) < at) by.set(name, { name, slug: sourceForSender(t.sender) ?? name, at });
      });
      setTexted([...by.values()].sort((a, b) => b.at - a.at));
    });
  }, [last?.count]);

  return (
    <SettingsScreen title="Payment texts">
      <InkCard>
        <View style={{ gap: 4 }}>
          <Text variant="heading" color={c.heroInk} accessibilityRole="header">
            {last ? 'Shortcut working' : 'No texts yet'}
          </Text>
          {last ? (
            <Text variant="caption" color={c.heroSoft}>
              Last text {agoLabel(last.at)} · {senderName(last.sender)}
            </Text>
          ) : null}
        </View>
        <CardAction label="Send a test" onPress={sendTest} />
      </InkCard>
      {texted.length > 0 && (
        <Group title="Senders">
          {texted.map((x, i) => (
            <Row key={x.name} first={!i} lead={<BrandIcon slug={x.slug} label={x.name} size={36} />} label={x.name} value={whenLabel(x.at, false)} />
          ))}
        </Group>
      )}
      <Group>
        <Row first lead={null} label="Set up again" onPress={() => router.push('/onboarding/shortcut?again=1')} />
      </Group>
    </SettingsScreen>
  );
}

/** 19a SMS alerts (K40): which senders are read, scan now, or stop. */
function InboxSettings() {
  const { c } = useTheme();
  const s = useSettings();
  const [asking, setAsking] = useState(false);
  const senders = sendersIn(s.country);
  // A sender added in an update isn't in your saved settings yet: it's read until you turn it off.
  const reads = (id: PaymentSource) => s.senders[id] !== false;
  const on = senders.filter((x) => reads(x.id)).length;
  const last = useData((d) => d.lastSyncAt ?? d.lastScanAt);
  const checked = last ? `Checked ${new Date(last).toLocaleString('en-GB', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : 'Not checked yet';
  const group = { backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous' as const, overflow: 'hidden' as const };

  if (!s.sms)
    return (
      <SettingsScreen title="Payment texts">
        <InkCard>
          <Text variant="heading" color={c.heroInk} accessibilityRole="header">
            Not reading texts
          </Text>
          <CardAction label="Start reading again" onPress={() => updateSettings({ sms: true })} />
        </InkCard>
      </SettingsScreen>
    );

  return (
    <SettingsScreen title="Payment texts" primary={{ label: 'Scan now', onPress: () => router.push('/new/rescan') }} secondary={{ label: 'Stop reading texts', destructive: true, onPress: () => setAsking(true) }}>
      <InkCard>
        <View style={{ gap: 4 }}>
          <Text variant="heading" color={c.heroInk}>
            Reading payment texts
          </Text>
          <Text variant="caption" color={c.heroSoft}>
            {checked} · {on} of {senders.length} senders
          </Text>
        </View>
      </InkCard>
      {senders.length > 0 && (
        <Section title={`Senders we read in ${country(s.country).name}`}>
          <View style={group}>
            {senders.map((x, i) => (
              <Row key={x.id} first={!i} lead={<BrandIcon slug={x.id} size={36} />} label={x.name} right={<Toggle value={reads(x.id)} onChange={(v) => updateSettings({ senders: { ...s.senders, [x.id]: v } })} label={`Read ${x.name} alerts`} />} />
            ))}
          </View>
        </Section>
      )}
      {/* Some phones (OnePlus, Oppo, Xiaomi…) stop an app that's swiped away, and a stopped app hears no texts until it's opened again. */}
      <View style={group}>
        <Row first lead={null} label="Background activity" value="Phone settings" onPress={() => Linking.openSettings()} />
      </View>
      <Dialog
        open={asking}
        title="Stop reading texts?"
        body="New payments won’t show up."
        confirmLabel="Stop"
        destructive
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          updateSettings({ sms: false });
          showToast('SMS reading is off', { tone: 'deleted', undo: () => updateSettings({ sms: true }) });
        }}
      />
    </SettingsScreen>
  );
}
