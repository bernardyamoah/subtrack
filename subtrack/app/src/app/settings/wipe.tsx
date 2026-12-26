import { reloadAppAsync } from 'expo';
import { router } from 'expo-router';
import * as Updates from 'expo-updates';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AaveScreen } from '@/components/aave';
import { Dialog } from '@/components/dialog';
import { HoldRing } from '@/components/hold-ring';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { wipeAi } from '@/data/ai-sort';
import { resetFx } from '@/data/fx';
import { removeAccount, useGmail, useGmailStore, wipeMail } from '@/data/gmail';
import { notificationsEnabled, wipeAlerts } from '@/data/notification-feed';
import { setPrefs } from '@/data/prefs';
import { resetSettings, useSettings } from '@/data/settings';
import { useSpending, wipeSpending } from '@/data/spending';
import { useData, wipeData } from '@/data/store';
import { markWipe } from '@/data/wipe-mark';
import { haptic } from '@/lib/haptics';
import { wipeReceipts } from '@/lib/share-receipt';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

let wiping = false;
/** Longest to wait for Google to answer a sign-out: the wipe goes on without it. */
const SIGN_OUT_MS = 10_000;

/** Back to a fresh install: every store the app keeps. */
function clearStores() {
  // First, so a check that is about to start sees the first run and stops.
  setPrefs({ onboarded: false, theme: 'system', hideAmounts: false, readNotes: [], receiptSplit: true, homeSort: 'newest', calendarSort: 'newest', spendSort: 'newest' });
  wipeData();
  wipeSpending();
  wipeAi();
  wipeMail();
  resetSettings();
  resetFx();
}

/** Everything on the phone goes, Gmail included, and the app starts over from its first run. */
async function wipeEverything() {
  // A second hold (or the dialog) while one wipe is still signing out of Gmail does nothing.
  if (wiping) return;
  wiping = true;
  markWipe();
  const mailboxes = useGmailStore.getState().accounts;
  clearStores();
  await wipeAlerts().catch(() => {});
  try {
    wipeReceipts();
  } catch {
    // Only cached images: Android clears them too.
  }
  // One at a time: each signs out of Google before the next. A failed or stuck sign-out doesn't stop the wipe.
  for (const a of mailboxes) await Promise.race([removeAccount(a.email).catch(() => {}), new Promise((r) => setTimeout(r, SIGN_OUT_MS))]);
  // A scan, Gmail check or AI reply already under way may have saved something since. Clear again, then
  // restart so none of them lives on; the next start clears whatever they save before that (wipe-mark).
  clearStores();
  await wipeAlerts().catch(() => {});
  router.replace('/onboarding');
  await Updates.reloadAsync()
    .catch(() => reloadAppAsync())
    .catch(() => {});
  wiping = false;
}

/** F09 Wipe everything: what goes (plans, payments, sources), export first, then hold to wipe. */
export default function WipeData() {
  const { c } = useTheme();
  const s = useSettings();
  const subs = useData((d) => d.subscriptions.length);
  const payments = useSpending((x) => x.expenses.length);
  const accounts = useGmail().accounts.length;
  const sources = accounts + (notificationsEnabled() ? 1 : 0) + (s.sms ? 1 : 0);
  const [asking, setAsking] = useState(false);
  const rows = [
    { label: 'Plans', n: subs },
    { label: 'Payments', n: payments },
    { label: 'Sources', n: sources },
  ];

  return (
    <AaveScreen
      title="Wipe everything"
      subtitle="Gone from this phone. No undo."
      footer={
        <View style={{ alignItems: 'center', gap: 10 }}>
          <HoldRing label="Hold to wipe" onConfirm={wipeEverything} onAsk={() => setAsking(true)} />
          <Text variant="body" color={c.aDanger}>
            Hold to wipe
          </Text>
        </View>
      }>
      <View style={{ gap: 8 }}>
        {rows.map((r) => (
          <View key={r.label} style={{ flexDirection: 'row', alignItems: 'center', height: 56, paddingHorizontal: 16, borderRadius: 16, borderCurve: 'continuous', backgroundColor: c.aDangerSoft }}>
            <Text variant="bodyRegular" color={c.aDanger} style={{ flex: 1 }}>
              {r.label}
            </Text>
            <Text color={c.aDanger} style={{ fontFamily: fonts.body, fontSize: 20, lineHeight: 26 }}>
              {r.n.toLocaleString('en-GH')}
            </Text>
          </View>
        ))}
        <Pressable
          onPress={() => {
            haptic.press();
            router.push('/settings/export');
          }}
          accessibilityRole="button"
          accessibilityLabel="Export first"
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', height: 56, paddingHorizontal: 16, borderRadius: 16, borderCurve: 'continuous', borderWidth: 1, borderColor: c.aHairline, opacity: pressed ? 0.7 : 1 })}>
          <Text variant="body" color={c.aText} style={{ flex: 1 }}>
            Export first
          </Text>
          <Icon ios="chevron.right" android="chevron_right" size={18} color={c.aText3} />
        </Pressable>
      </View>
      <Dialog
        open={asking}
        title="Wipe everything?"
        body="Gone from this phone. No undo."
        confirmLabel="Wipe"
        destructive
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          void wipeEverything();
        }}
      />
    </AaveScreen>
  );
}
