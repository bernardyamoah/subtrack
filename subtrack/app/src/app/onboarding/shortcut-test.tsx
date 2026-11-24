import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { CardStack, KeepCard, Message, OnboardingStep, QuietLink, useStackColors } from '@/components/onboarding';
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
import { motion } from '@/theme/tokens';

/** The text that just came in: the payment text it was, when the inbox has it, or only who sent it (a test from yourself). */
type Arrived = { sender: string; body: string; at: number; text?: Sms };

/** The payment text the Shortcut handed over at `at`, if it was one (the inbox keeps payment senders only). */
async function findText(last: NonNullable<ShortcutLast>): Promise<Sms | undefined> {
  const texts = await loadInbox().catch(() => [] as Sms[]);
  return [...texts].reverse().find((t) => Math.abs(new Date(t.receivedAt).getTime() - last.at) < 1000 && t.sender === last.sender.trim());
}

/**
 * I04 Test the Shortcut. Waiting (I04a): the searching mascot while the person texts themselves "GHS 1 test". As
 * soon as any text comes through the Shortcut (checked every 2 s, and on return from Messages), I04b shows it.
 * `?again=1` when set up again from Settings: Next goes back there instead of on through onboarding.
 */
export default function ShortcutTest() {
  const { again } = useLocalSearchParams<{ again?: string }>();
  const colors = useStackColors();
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
      <OnboardingStep
        step={step}
        within={0.9}
        title="Text yourself “GHS 1 test”."
        hero={
          <View style={{ alignItems: 'center' }}>
            <Mascot state="searching" size="xl" />
          </View>
        }
        action="Send a test"
        onAction={sendTest}
        secondary={<QuietLink label="I’ll wait" onPress={next} />}
      />
    );

  const tx = arrived.text ? parseSms(arrived.text.sender, arrived.text.body, arrived.text.receivedAt) : null;
  const source = sourceForSender(arrived.sender);
  const from = source ? sourceLabels[source].replace(/ card$/, '') : arrived.sender;
  const when = whenLabel(arrived.at);
  const time = whenLabel(arrived.at, false);
  const figure = tx ? format(tx.amount, tx.currency as CurrencyCode) : from;
  const shop = tx ? (brandBySlug(tx.merchant.toLowerCase())?.name ?? titleCase(tx.merchant)) : null;

  return (
    <OnboardingStep
      step={step}
      within={1}
      title="It works."
      hero={
        <Animated.View entering={FadeIn.duration(motion.base)}>
          <CardStack
            back={[
              { tone: 'far', inset: 50, radius: 18 },
              // A test from yourself isn't a payment: the text still shows behind, so you can see it came through.
              { tone: 'near', inset: 20, radius: 22, content: <Message brand={source ?? undefined} from={from} when={time} fg={colors.near.fg} text={arrived.text?.body ?? arrived.body} lines={4} /> },
            ]}
            front={<KeepCard label={tx ? 'First payment in' : 'First text in'} figure={figure} chips={shop ? [shop, when] : [when]} a11y={tx ? `First payment in: ${figure} to ${shop}, ${when}` : `First text in from ${from}, ${when}`} />}
          />
        </Animated.View>
      }
      action="Next"
      onAction={next}
    />
  );
}
