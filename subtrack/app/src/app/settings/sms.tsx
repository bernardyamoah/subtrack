import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, View } from 'react-native';

import { AaveScreen, AHeading, APill, ARow, ATile } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { Dialog } from '@/components/dialog';
import { Icon } from '@/components/icon';
import { MessageText } from '@/components/message-text';
import { InkCard } from '@/components/ink';
import { PressCard } from '@/components/press-card';
import { Group, Row } from '@/components/settings-list';
import { SettingsScreen } from '@/components/settings-screen';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { sendersFor, sourceLabels } from '@/data/brands';
import { updateSettings, useSettings } from '@/data/settings';
import { country } from '@/domain/currency';
import { inbox, loadInbox } from '@/data/sms-inbox';
import type { Sms } from '@/data/sample-sms';
import { useExpenses } from '@/data/spending';
import { tagTexts } from '@/domain/text-tags';
import { sourceForSender } from '@/domain/sms-parser';
import { agoLabel, sendTest, useShortcutLast, whenLabel } from '@/lib/shortcut';
import { useData } from '@/data/store';
import type { PaymentSource } from '@/domain/types';
import { useTheme } from '@/theme/theme';
import { accent, fonts, radius } from '@/theme/tokens';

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

const hm = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** One of the three counts under the recent texts: a 22/500 figure over its label, in a hairline tile. */
function Stat({ figure, label, color }: { figure: number; label: string; color: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, gap: 2, padding: 14, borderRadius: 16, borderCurve: 'continuous', borderWidth: 1, borderColor: c.aHairline }}>
      <Text color={color} style={{ fontFamily: fonts.body, fontSize: 22, lineHeight: 28 }}>
        {figure.toLocaleString('en-GH')}
      </Text>
      <Text variant="caption" color={c.aText3} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** F02 Payment texts (Android): on or off, how many were read, the newest four and what each became, the senders read. */
function InboxSettings() {
  const { c } = useTheme();
  const s = useSettings();
  const expenses = useExpenses();
  const [asking, setAsking] = useState(false);
  const [texts, setTexts] = useState<Sms[]>(inbox);
  useEffect(() => {
    loadInbox().then(setTexts);
  }, []);
  const senders = sendersIn(s.country);
  // A sender added in an update isn't in your saved settings yet: it's read until you turn it off.
  const reads = (id: PaymentSource) => s.senders[id] !== false;
  const last = useData((d) => d.lastSyncAt ?? d.lastScanAt);
  const tagged = useMemo(() => tagTexts(texts, expenses, s.home), [texts, expenses, s.home]);
  const recent = tagged.slice(-4).reverse();
  const plans = new Set(tagged.flatMap((t) => (t.tag === 'plan' && t.entry?.subId ? [t.entry.subId] : []))).size;
  const spending = tagged.filter((t) => t.tag === 'spending').length;
  const ignored = tagged.filter((t) => t.tag === 'ignored').length;
  const newest = texts.at(-1);
  const line = newest ? `${texts.length.toLocaleString('en-GH')} read · last at ${hm(newest.receivedAt)}` : last ? `Checked ${hm(last)}` : 'Not checked yet';
  const tags = {
    plan: { label: 'Plan', bg: c.aVioletSoft, fg: c.aVioletText },
    spending: { label: 'Spending', bg: c.aSurface, fg: c.aText2 },
    ignored: { label: 'Ignored', fg: c.aText3, outline: c.aBorder },
  } as const;

  return (
    <AaveScreen
      title="Payment texts"
      subtitle={s.sms ? line : 'Off'}
      actions={<Toggle aave value={s.sms} label="Read payment texts" onChange={(v) => (v ? updateSettings({ sms: true }) : setAsking(true))} />}>
      {recent.length > 0 && (
        <View style={{ gap: 8 }}>
          {recent.map(({ text, tag, entry }) => (
            <View key={`${text.sender}${text.receivedAt}${text.body.length}`} style={{ gap: 8, padding: 14, borderRadius: 16, borderCurve: 'continuous', backgroundColor: c.aFill, opacity: tag === 'ignored' ? 0.6 : 1 }}>
              <Text color={c.aText2} numberOfLines={1} style={{ fontFamily: fonts.body, fontSize: 12, lineHeight: 16 }}>
                {senderName(text.sender)}
              </Text>
              <MessageText variant="caption" color={c.aText} numberOfLines={2}>
                {text.body}
              </MessageText>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon ios="arrow.turn.down.right" android="subdirectory_arrow_right" size={16} color={c.aText3} />
                {entry?.brand ? <BrandIcon slug={entry.brand} label={entry.name} size={20} /> : null}
                {entry ? (
                  <Text variant="caption" color={c.aText2} numberOfLines={1} style={{ flexShrink: 1 }}>
                    {entry.name}
                  </Text>
                ) : null}
                <View style={{ flex: 1 }} />
                <APill {...tags[tag]} />
              </View>
            </View>
          ))}
        </View>
      )}

      {texts.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Stat figure={plans} label="Plans found" color={c.aVioletText} />
          <Stat figure={spending} label="Spending" color={c.aText} />
          <Stat figure={ignored} label="Ignored" color={c.aText3} />
        </View>
      )}

      {senders.length > 0 && (
        <View style={{ gap: 4 }}>
          <AHeading>{`Senders in ${country(s.country).name}`}</AHeading>
          <View>
            {senders.map((x, i) => (
              <ARow key={x.id} first={!i} lead={<BrandIcon slug={x.id} size={36} />} label={x.name} right={<Toggle aave value={reads(x.id)} onChange={(v) => updateSettings({ senders: { ...s.senders, [x.id]: v } })} label={`Read ${x.name} alerts`} />} />
            ))}
          </View>
        </View>
      )}

      <View>
        <ARow first lead={<ATile ios="arrow.clockwise" android="refresh" />} label="Scan now" onPress={() => router.push('/new/rescan')} />
        {/* Some phones (OnePlus, Oppo, Xiaomi…) stop an app that's swiped away, and a stopped app hears no texts until it's opened again. */}
        <ARow lead={<ATile ios="gearshape" android="settings" />} label="Background activity" value="Phone settings" onPress={() => Linking.openSettings()} />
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
    </AaveScreen>
  );
}
