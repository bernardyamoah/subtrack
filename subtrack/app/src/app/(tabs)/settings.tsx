import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import * as Updates from 'expo-updates';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AaveScreen } from '@/components/aave';
import { Flag } from '@/components/flag';
import { Icon } from '@/components/icon';
import { Menu } from '@/components/menu';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { Toggle } from '@/components/toggle';
import { homePer, useFx } from '@/data/fx';
import { useGmail } from '@/data/gmail';
import { notificationsEnabled } from '@/data/notification-feed';
import { setAmountsHidden, useAmountsHidden } from '@/data/privacy';
import { updateSettings, useSettings } from '@/data/settings';
import { useCategories } from '@/data/spending';
import { defaultReminder, useData, useReminders } from '@/data/store';
import { country, currency } from '@/domain/currency';
import { remindLabel } from '@/domain/reminder';
import { paydayLabel } from '@/domain/safe';
import { haptic } from '@/lib/haptics';
import { useShortcutLast } from '@/lib/shortcut';
import { setThemePref, useTheme, type ThemePref } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

/** F01d Settings (Aave): a plain grouped list. Sources, Preferences, Your data, then the build. */
const app = Constants.expoConfig;
const version = `${app?.version ?? ''}${app?.android?.versionCode ? ` (${app.android.versionCode})` : ''}`;
// An over-the-air update on top of the installed build shows its short id: "1.0.1 (2) · 3f2a1c".
const ota = !Updates.isEmbeddedLaunch && Updates.updateId ? ` · ${Updates.updateId.slice(0, 6)}` : '';

// iPhones get texts through the Shortcut (BRIEF.md › I) and have no notification reader, so no Payment notifications.
const ios = process.env.EXPO_OS === 'ios';

type Glyph = Pick<ComponentProps<typeof Icon>, 'ios' | 'android'>;

const themes: { id: ThemePref; label: string; ios: string; android: string }[] = [
  { id: 'light', label: 'Light', ios: 'sun.max', android: 'light_mode' },
  { id: 'dark', label: 'Dark', ios: 'moon', android: 'dark_mode' },
  { id: 'system', label: 'Auto', ios: 'circle.lefthalf.filled', android: 'contrast' },
];

/** A section: its 13/500 label, then the rows on one rounded `aSurface` card. */
function Group({ label, children }: { label: string; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Text accessibilityRole="header" color={c.aText3} style={{ paddingHorizontal: 4, fontFamily: fonts.body, fontSize: 13, lineHeight: 18 }}>
        {label}
      </Text>
      <View style={{ backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous', paddingHorizontal: 16 }}>{children}</View>
    </View>
  );
}

/** A 50-high row: a 30 glyph tile, the name, a value, then a chevron when it opens something (or a control). */
function Row({
  ios: i,
  android,
  label,
  value,
  right,
  first,
  danger,
  href,
  flip,
  flag,
}: Glyph & { label: string; value?: string; /** A country flag before the value. */ flag?: string; right?: ReactNode; first?: boolean; danger?: boolean; href?: Href | (() => void); /** A toggle row: a tap anywhere on it flips the switch. */ flip?: () => void }) {
  const { c } = useTheme();
  const body = (
    <>
      <View style={{ width: 30, height: 30, borderRadius: 9, borderCurve: 'continuous', backgroundColor: danger ? c.aDangerSoft : c.aCanvas, alignItems: 'center', justifyContent: 'center' }}>
        <Icon ios={i} android={android} size={16} color={danger ? c.aDanger : c.aText} />
      </View>
      <Text variant="body" color={danger ? c.aDanger : c.aText} numberOfLines={1} style={{ flex: 1 }}>
        {label}
      </Text>
      {flag ? <Flag code={flag} size={14} /> : null}
      {value ? (
        <Text color={c.aText3} numberOfLines={1} style={{ flexShrink: 1, textAlign: 'right', fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 }}>
          {value}
        </Text>
      ) : null}
      {right ?? (href && !danger && <Icon ios="chevron.right" android="chevron_right" size={16} color={c.aText3} />)}
    </>
  );
  const style = { height: 50, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.aHairline };
  // The Toggle inside stays the one accessible switch; the row only widens its tap target.
  if (flip)
    return (
      <Pressable
        accessible={false}
        onPress={() => {
          haptic.select();
          flip();
        }}
        style={style}>
        {body}
      </Pressable>
    );
  if (!href) return <View style={style}>{body}</View>;
  return (
    <PressCard onPress={() => (typeof href === 'function' ? href() : router.push(href))} fill="transparent" accessibilityLabel={[label, value].filter(Boolean).join(', ')} style={[style, { borderRadius: 0 }]}>
      {body}
    </PressCard>
  );
}

/** The three sources, each with what it has read, or what to do next. */
function Sources() {
  'use no memo'; // notificationsEnabled() asks the phone each render
  const s = useSettings();
  const gmail = useGmail();
  const read = useData((d) => d.paymentsRead);
  const shortcut = useShortcutLast();
  const receipts = gmail.accounts.filter((a) => !a.signedOut).reduce((n, a) => n + (gmail.mail[a.email]?.kept.length ?? 0), 0);
  const textsOn = ios ? !!shortcut : s.sms;
  return (
    <Group label="Sources">
      <Row first ios="message" android="sms" label="Payment texts" value={textsOn ? `${read.toLocaleString('en-GH')} read` : 'Off'} href="/settings/sms" />
      <Row ios="envelope" android="mail" label="Gmail" value={!gmail.accounts.length ? 'Connect' : gmail.accounts.some((a) => a.signedOut) ? 'Sign in' : `${receipts.toLocaleString('en-GH')} receipts`} href="/settings/gmail" />
      {ios ? (
        <Row ios="bolt" android="bolt" label="Shortcut" value={shortcut ? 'On' : 'Set up'} href="/settings/sms" />
      ) : (
        <Row ios="bell.badge" android="notifications_active" label="Payment alerts" value={notificationsEnabled() ? 'On' : 'Off'} href="/settings/notifications" />
      )}
    </Group>
  );
}

/** "GH₵ · USD 12.99": home, then the rate of what amounts show in (or the dollar). */
function moneyLabel(home: string, showIn: string) {
  const other = showIn !== home ? showIn : home === 'USD' ? 'EUR' : 'USD';
  const per = homePer(other);
  return `${currency(home).symbol.trim()}${per ? ` · ${other} ${per.toFixed(2)}` : ''}`;
}

export default function Settings() {
  'use no memo'; // defaultReminder() and homePer() read stores directly; the hooks below only trigger the re-render
  const { c, pref } = useTheme();
  const s = useSettings();
  const categories = useCategories();
  const hidden = useAmountsHidden();
  useFx(); // re-read the rate when it changes
  useReminders(); // re-read the default reminder when it changes
  const def = defaultReminder();

  const [picking, setPicking] = useState(false);

  return (
    <AaveScreen title="Settings" tab>
      <Sources />

      <Group label="Preferences">
        <Row first ios="circle.lefthalf.filled" android="contrast" label="Appearance" value={themes.find((t) => t.id === pref)?.label} href={() => setPicking(true)} />
        <Row ios="bell" android="notifications" label="Reminders" value={def.on ? `${remindLabel(def)} · ${def.hour}:00` : 'Off'} href="/settings/reminder" />
        <Row ios="wallet.pass" android="account_balance_wallet" label="Payday" value={s.payday ? paydayLabel(s.payday) : 'Set'} href="/safe/payday" />
        <Row ios="arrow.left.arrow.right" android="currency_exchange" label="Currency" value={moneyLabel(s.home, s.showIn)} href="/settings/currency" />
        <Row ios="globe" android="public" label="Country" flag={s.country} value={country(s.country).name} href="/settings/country" />
        <Row ios="square.grid.2x2" android="category" label="Categories" value={`${categories.length}`} href="/spend/categories" />
        <Row ios="eye.slash" android="visibility_off" label="Hide amounts" flip={() => setAmountsHidden(!hidden)} right={<Toggle aave value={hidden} onChange={setAmountsHidden} label="Hide amounts" />} />
        <Row
          ios="sparkles"
          android="auto_awesome"
          label="Use AI"
          flip={() => updateSettings({ aiSortOk: !s.aiSortOk })}
          right={<Toggle aave value={s.aiSortOk} onChange={(aiSortOk) => updateSettings({ aiSortOk })} label="Use AI to sort payments and check scans" />}
        />
      </Group>

      <Group label="Your data">
        <Row first ios="square.and.arrow.down" android="download" label="Export" href="/settings/export" />
        <Row danger ios="trash" android="delete" label="Wipe everything" href="/settings/wipe" />
      </Group>

      {/* Which build this is, quietly, at the very end. */}
      <Text color={c.aText3} style={{ textAlign: 'center', fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 }} selectable>
        {`subtrack ${version}${ota}`}
      </Text>

      <Menu
        open={picking}
        onClose={() => setPicking(false)}
        title="Appearance"
        items={themes.map((t) => ({ label: t.label, ios: t.ios, android: t.android, onPress: () => setThemePref(t.id) }))}
      />
    </AaveScreen>
  );
}
