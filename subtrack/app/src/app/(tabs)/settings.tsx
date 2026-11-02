import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { useCategories } from '@/data/spending';
import { useFx } from '@/data/fx';
import { useGmail } from '@/data/gmail';
import { Screen } from '@/components/screen';
import { Group, Row, RowIcon } from '@/components/settings-list';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { updateSettings, useSettings } from '@/data/settings';
import { defaultReminder, useReminders } from '@/data/store';
import { hourLabel, remindLabel } from '@/domain/reminder';
import { haptic } from '@/lib/haptics';
import { setThemePref, useTheme, type ThemePref } from '@/theme/theme';
import { accent, border } from '@/theme/tokens';

const themes: { id: ThemePref; label: string }[] = [
  { id: 'system', label: 'Auto' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

/** Compact three-way switch that sits at the end of the Theme row. */
function ThemeSwitch() {
  const { c, pref } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Theme" style={{ flexDirection: 'row', padding: 3, gap: 2, borderRadius: 999, backgroundColor: c.paper2, borderWidth: border.soft, borderColor: c.line }}>
      {themes.map((t) => {
        const on = t.id === pref;
        return (
          <Pressable
            key={t.id}
            onPress={() => {
              haptic.select();
              setThemePref(t.id);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            aria-checked={on}
            accessibilityLabel={t.id === 'system' ? 'Match the phone' : t.label}
            style={{ paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, backgroundColor: on ? c.solid : 'transparent' }}>
            <Text variant="label" color={on ? accent.sun : c.ink} style={{ fontSize: 12 }}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 19 Settings: every row opens its own screen; toggles change on the spot. */
const app = Constants.expoConfig;
const version = `${app?.version ?? ''}${app?.android?.versionCode ? ` (${app.android.versionCode})` : ''}`;

export default function Settings() {
  const s = useSettings();
  const gmail = useGmail();
  const categories = useCategories();
  const fx = useFx();
  useReminders(); // re-read the default reminder when it changes
  const def = defaultReminder();

  return (
    <Screen gap={18}>
      <Text variant="title" accessibilityRole="header">
        Settings
      </Text>

      <Group title="SOURCES">
        <Row first lead={<RowIcon ios="message" android="sms" />} label="Payment texts" value={s.sms ? 'On' : 'Off'} onPress={() => router.push('/settings/sms')} />
        <Row lead={<RowIcon ios="envelope" android="mail" />} label="Gmail" value={!gmail.accounts.length ? 'Connect' : gmail.accounts.some((a) => a.signedOut) ? 'Sign in' : gmail.accounts.length > 1 ? `${gmail.accounts.length} accounts` : 'On'} onPress={() => router.push('/settings/gmail')} />
        <Row lead={<RowIcon ios="bell.badge" android="notifications_active" />} label="Payment notifications" tag="Soon" onPress={() => showToast('Coming soon')} />
      </Group>

      <Group title="REMINDERS">
        <Row first lead={<RowIcon ios="bell" android="notifications" />} label="Default reminder" value={`${remindLabel(def).replace(' before', '')} · ${hourLabel(def.hour).replace(':00', '')}`} onPress={() => router.push('/settings/reminder')} />
        <Row lead={<RowIcon ios="calendar.badge.clock" android="event_upcoming" />} label="Free trials ending" right={<Toggle value={s.trials} onChange={(trials) => updateSettings({ trials })} label="Remind me when free trials end" />} />
      </Group>

      <Group title="APP">
        <Row first lead={<RowIcon ios="circle.lefthalf.filled" android="contrast" />} label="Theme" right={<ThemeSwitch />} />
        <Row lead={<RowIcon ios="sparkles" android="auto_awesome" />} label="Use AI" right={<Toggle value={s.aiSortOk} onChange={(aiSortOk) => updateSettings({ aiSortOk })} label="Use AI to sort payments and check scans" />} />
        <Row lead={<RowIcon ios="square.grid.2x2" android="category" />} label="Categories" value={`${categories.length}`} onPress={() => router.push('/spend/categories')} />
        <Row lead={<RowIcon ios="dollarsign.circle" android="payments" />} label="Currency" value={`${s.showIn === 'USD' ? 'US$' : 'GH₵'}${fx.usd ? ` · $1 = ₵${fx.usd}` : ''}`} onPress={() => router.push('/settings/currency')} />
        <Row lead={<RowIcon ios="square.and.arrow.up" android="download" />} label="Export my data" onPress={() => router.push('/settings/export')} />
      </Group>

      {/* Wiping is a screen of its own: pick what goes, then hold to confirm. */}
      <Group title="DATA">
        <Row first lead={<RowIcon ios="trash" android="delete" />} label="Wipe data" onPress={() => router.push('/settings/wipe')} />
      </Group>
      {/* Which build this is, quietly, at the very end. */}
      <Text variant="detail" soft style={{ textAlign: 'center', paddingTop: 4 }} selectable>
        {`subtrack ${version}`}
      </Text>
    </Screen>
  );
}
