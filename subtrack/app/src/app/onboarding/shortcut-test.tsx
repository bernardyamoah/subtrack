import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { Mascot } from '@/components/mascot';
import { brandBySlug, sourceLabels } from '@/data/brands';
import { markConnected, nextAfter, stepLabel } from '@/data/onboarding';
import { loadInbox } from '@/data/sms-inbox';
import { format, type CurrencyCode } from '@/domain/currency';
import { titleCase } from '@/domain/spending';
import { parseSms, sourceForSender } from '@/domain/sms-parser';
import type { Sms } from '@/data/sample-sms';
import { sendTest, useShortcutLast, whenLabel, type ShortcutLast } from '@/lib/shortcut';
import { goBack } from '@/navigation/go-back';
import { Pop } from '@/features/onboarding/motion';
import { OnbScreen } from '@/features/onboarding/screen';
import { BandMessage, KeptRow } from '@/screens/onboarding-step';

/** The text that just came in: the payment text it was, when the inbox has it, or only who sent it (a test from yourself). */
type Arrived = { sender: string; body: string; at: number; text?: Sms };

/** The payment text the Shortcut handed over at `at`, if it was one (the inbox keeps payment senders only). */
async function findText(last: NonNullable<ShortcutLast>): Promise<Sms | undefined> {
  const texts = await loadInbox().catch(() => [] as Sms[]);
  return [...texts].reverse().find((t) => Math.abs(new Date(t.receivedAt).getTime() - last.at) < 1000 && t.sender === last.sender.trim());
}

/**
 * I04 Test the Shortcut. Waiting (I04a): the searching mascot under the band while the person texts themselves "GHS 1 test". As
 * soon as any text comes through the Shortcut (checked every 2 s, and on return from Messages), I04b shows it.
 * `?again=1` when set up again from Settings: Next goes back there instead of on through onboarding.
 */
export default function ShortcutTest() {
  const { again } = useLocalSearchParams<{ again?: string }>();
  const last = useShortcutLast(2000);
  // Only a text that arrives after this screen opened counts: setting up again shouldn't pass on an old one.
  const before = useRef(last);
  const [arrived, setArrived] = useState<Arrived | null>(null);

  useEffect(() => {
    if (!last || (last.at === before.current?.at && last.count === before.current?.count)) return;
    let live = true;
    findText(last).then((text) => {
      if (!live) return;
      setArrived({ sender: last.sender.trim(), body: last.body, at: last.at, text });
      if (process.env.EXPO_OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    });
    return () => {
      live = false;
    };
  }, [last]);

  const next = () => {
    if (again) return goBack('/settings/sms');
    markConnected('sms');
    router.push(nextAfter('sms'));
  };
  const step = again ? undefined : stepLabel('sms');

  if (!arrived)
    return (
      <OnbScreen
        tone="wash"
        back
        step={step}
        stage={
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Mascot state="searching" size="xl" />
          </View>
        }
        title="Text yourself “GHS 1 test”."
        primary={{ label: 'Send a test', onPress: sendTest }}
        secondary={{ label: 'I’ll wait', onPress: next }}
      />
    );

  const tx = arrived.text ? parseSms(arrived.text.sender, arrived.text.body, arrived.text.receivedAt) : null;
  const source = sourceForSender(arrived.sender);
  const from = source ? sourceLabels[source].replace(/ card$/, '') : arrived.sender;
  const when = whenLabel(arrived.at);
  const time = whenLabel(arrived.at, false);
  const figure = tx ? format(tx.amount, tx.currency as CurrencyCode) : from;
  const shop = tx ? (brandBySlug(tx.merchant.toLowerCase())?.name ?? titleCase(tx.merchant)) : null;

  const label = tx ? 'First payment in' : 'First text in';
  return (
    <OnbScreen
      tone="band"
      back
      step={step}
      stage={
        // A test from yourself isn't a payment: the text still shows, so you can see it came through.
        <View style={{ flex: 1, justifyContent: 'center', gap: 16, paddingHorizontal: 24 }}>
          <BandMessage brand={source ?? undefined} from={from} when={time} text={arrived.text?.body ?? arrived.body} lines={4} />
          <Pop delay={200} from={{ y: 24, scale: 0.94 }}>
            <KeptRow name={shop ?? from} detail={shop ? `${when} · ${from}` : when} amount={tx ? figure : undefined} a11y={tx ? `${label}: ${figure} to ${shop}, ${when}` : `${label} from ${from}, ${when}`} />
          </Pop>
        </View>
      }
      title="It works."
      primary={{ label: 'Next', onPress: next }}
    />
  );
}
