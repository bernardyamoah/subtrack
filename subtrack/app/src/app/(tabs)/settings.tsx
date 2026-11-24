import Constants from 'expo-constants';
import { router } from 'expo-router';
import { View } from 'react-native';

import { useCategories } from '@/data/spending';
import { currency } from '@/domain/currency';
import { useGmail } from '@/data/gmail';
import { notificationsEnabled } from '@/data/notification-feed';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Group, Row, RowIcon } from '@/components/settings-list';
import { Text } from '@/components/text';
import { Toggle } from '@/components/toggle';
import { usePrefs } from '@/data/prefs';
import { useShortcutLast } from '@/lib/shortcut';
import { updateSettings, useSettings } from '@/data/settings';
import { defaultReminder, useReminders } from '@/data/store';
import { hourLabel, remindLabel } from '@/domain/reminder';
import * as Updates from 'expo-updates';
import { setThemePref, useTheme, type ThemePref } from '@/theme/theme';

const themes: { id: ThemePref; label: string }[] = [
  { id: 'system', label: 'Auto' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

/** Compact three-way switch that sits at the end of the Theme row. */
function ThemeSwitch() {
  const { pref } = useTheme();
  const labels = themes.map((t) => t.label);
  return (
    <View accessibilityLabel="Theme">
      <Segmented small options={labels} value={themes.find((t) => t.id === pref)!.label} onChange={(l) => setThemePref(themes.find((t) => t.label === l)!.id)} />
    </View>
  );
}

/** K06 Settings: no ink card, no group labels. Every row opens its own screen; toggles change on the spot. */
const app = Constants.expoConfig;
const version = `${app?.version ?? ''}${app?.android?.versionCode ? ` (${app.android.versionCode})` : ''}`
// An over-the-air update on top of the installed build shows its short id: "1.0.1 (2) · 3f2a1c".
const ota = !Updates.isEmbeddedLaunch && Updates.updateId ? ` · ${Updates.updateId.slice(0, 6)}` : '';

// iPhones get texts through the Shortcut (BRIEF.md › I) and have no notification reader, so no Payment notifications.
const ios = process.env.EXPO_OS === 'ios';

export default function Settings() {
  const s = useSettings();
  const gmail = useGmail();
  const categories = useCategories();
  useReminders(); // re-read the default reminder when it changes
  const def = defaultReminder();
  const { c } = useTheme();
  const receiptStyle = usePrefs((p) => p.receiptStyle);
  const shortcut = useShortcutLast();

  return (
    <Screen gap={24}>
      <Text variant="title" accessibilityRole="header">
        Settings
      </Text>

      <Group>
        <Row first lead={<RowIcon ios="message" android="sms" />} label="Payment texts" value={ios ? (shortcut ? 'On' : 'Set up') : s.sms ? 'On' : 'Off'} onPress={() => router.push('/settings/sms')} />
        <Row lead={<RowIcon ios="envelope" android="mail" />} label="Gmail" value={!gmail.accounts.length ? 'Connect' : gmail.accounts.some((a) => a.signedOut) ? 'Sign in' : gmail.accounts.length > 1 ? `${gmail.accounts.length} accounts` : 'On'} onPress={() => router.push('/settings/gmail')} />
        {!ios && <Row lead={<RowIcon ios="bell.badge" android="notifications_active" />} label="Payment notifications" value={notificationsEnabled() ? 'On' : 'Off'} onPress={() => router.push('/settings/notifications')} />}
      </Group>

      <Group>
        <Row first lead={<RowIcon ios="bell" android="notifications" />} label="Default reminder" value={`${remindLabel(def).replace(' before', '')} · ${hourLabel(def.hour).replace(':00', '')}`} onPress={() => router.push('/settings/reminder')} />
      </Group>

      <Group>
        <Row first lead={<RowIcon ios="circle.lefthalf.filled" android="contrast" />} label="Theme" right={<ThemeSwitch />} />
        <Row lead={<RowIcon ios="sparkles" android="auto_awesome" />} label="Use AI" right={<Toggle value={s.aiSortOk} onChange={(aiSortOk) => updateSettings({ aiSortOk })} label="Use AI to sort payments and check scans" />} />
        <Row lead={<RowIcon ios="square.grid.2x2" android="category" />} label="Categories" value={`${categories.length}`} onPress={() => router.push('/spend/categories')} />
        <Row lead={<RowIcon ios="dollarsign.circle" android="payments" />} label="Currency" value={`${currency(s.showIn).short.trim()}${s.showIn !== s.home ? ' (converted)' : ''}`} onPress={() => router.push('/settings/currency')} />
        <Row lead={<RowIcon ios="doc.text" android="receipt_long" />} label="Receipt style" value={receiptStyle === 'statement' ? 'Statement' : 'Till roll'} onPress={() => router.push('/settings/receipt-style')} />
        <Row lead={<RowIcon ios="square.and.arrow.up" android="download" />} label="Export my data" onPress={() => router.push('/settings/export')} />
      </Group>

      {/* Wiping is a screen of its own: pick what goes, then hold to confirm. */}
      <Group>
        <Row first lead={<RowIcon ios="trash" android="delete" color={c.danger} />} label="Wipe data" labelColor={c.danger} onPress={() => router.push('/settings/wipe')} />
      </Group>
      {/* Which build this is, quietly, at the very end. */}
      <Text variant="caption" soft style={{ textAlign: 'center' }} selectable>
        {`subtrack ${version}${ota}`}
      </Text>
    </Screen>
  );
}
