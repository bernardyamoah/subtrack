import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import * as Updates from 'expo-updates';
import { useState, type ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import { AaveScreen, ARow, ATile } from '@/components/aave';
import { Icon } from '@/components/icon';
import { Mark } from '@/components/mark';
import { Text } from '@/components/text';
import { Toggle } from '@/components/toggle';
import { homePer, useFx } from '@/data/fx';
import { useGmail } from '@/data/gmail';
import { notificationsEnabled } from '@/data/notification-feed';
import { setAmountsHidden, useAmountsHidden } from '@/data/privacy';
import { updateSettings, useSettings } from '@/data/settings';
import { useCategories } from '@/data/spending';
import { defaultReminder, useData, useReminders } from '@/data/store';
import { currency } from '@/domain/currency';
import { remindLabel } from '@/domain/reminder';
import { paydayLabel } from '@/domain/safe';
import { haptic } from '@/lib/haptics';
import { useShortcutLast } from '@/lib/shortcut';
import { setThemePref, useTheme, type ThemePref } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

/** F01 Settings (Aave): where payments come from as a little map, the look, then flat rows. */
const app = Constants.expoConfig;
const version = `${app?.version ?? ''}${app?.android?.versionCode ? ` (${app.android.versionCode})` : ''}`;
// An over-the-air update on top of the installed build shows its short id: "1.0.1 (2) · 3f2a1c".
const ota = !Updates.isEmbeddedLaunch && Updates.updateId ? ` · ${Updates.updateId.slice(0, 6)}` : '';

// iPhones get texts through the Shortcut (BRIEF.md › I) and have no notification reader, so no Payment notifications.
const ios = process.env.EXPO_OS === 'ios';

type Glyph = Pick<ComponentProps<typeof Icon>, 'ios' | 'android'>;
type Node = Glyph & { name: string; value: string; on: boolean; href: Href };

const MAP_H = 200;
const PILL_H = 52;

/** A source on the map: a violet glyph disc, its name and what it has read. */
function SourcePill({ node }: { node: Node }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.press();
        router.push(node.href);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${node.name}, ${node.value}`}
      style={({ pressed }) => ({ height: PILL_H, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 10, paddingRight: 16, borderRadius: radius.pill, backgroundColor: c.aFill, borderWidth: 1, borderColor: c.aHairline, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.aVioletSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon ios={node.ios} android={node.android} size={18} color={c.aViolet} />
      </View>
      <View>
        <Text variant="body" color={c.aText} numberOfLines={1}>
          {node.name}
        </Text>
        <Text variant="caption" color={c.aText3} numberOfLines={1}>
          {node.value}
        </Text>
      </View>
    </Pressable>
  );
}

/** The mark in the middle with a line to each source: violet when it's on, grey when it's off. */
function SourceMap({ nodes }: { nodes: [Node, Node, Node] }) {
  const { c } = useTheme();
  const [w, setW] = useState(0);
  const mid = { x: w / 2, y: MAP_H / 2 };
  const ends = [
    { x: w / 4, y: PILL_H / 2 },
    { x: (w * 3) / 4, y: PILL_H / 2 },
    { x: w / 2, y: MAP_H - PILL_H / 2 },
  ];
  const slot = [
    { left: 0, top: 0, width: '50%' },
    { right: 0, top: 0, width: '50%' },
    { left: 0, right: 0, bottom: 0 },
  ] as const;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: MAP_H }}>
      {w > 0 && (
        <Svg width={w} height={MAP_H} style={{ position: 'absolute' }}>
          {ends.map((p, i) => (
            <Line key={nodes[i].name} x1={mid.x} y1={mid.y} x2={p.x} y2={p.y} stroke={nodes[i].on ? c.aViolet : c.aBorder} strokeWidth={2} />
          ))}
        </Svg>
      )}
      <View style={{ position: 'absolute', left: mid.x - 30, top: mid.y - 30, width: 60, height: 60, borderRadius: 18, borderCurve: 'continuous', backgroundColor: c.aSurface, borderWidth: 1, borderColor: c.aHairline, alignItems: 'center', justifyContent: 'center' }}>
        <Mark size={40} />
      </View>
      {nodes.map((n, i) => (
        <View key={n.name} style={{ position: 'absolute', alignItems: 'center', ...slot[i] }}>
          <SourcePill node={n} />
        </View>
      ))}
    </View>
  );
}

const themes: { id: ThemePref; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'Auto' },
];

/** A ring in miniature (grey track, violet arc) for a theme thumbnail. */
function MiniRing({ track }: { track: string }) {
  const { c } = useTheme();
  const r = 13;
  const len = 2 * Math.PI * r;
  return (
    <Svg width={32} height={32}>
      <Circle cx={16} cy={16} r={r} stroke={track} strokeWidth={4} fill="none" />
      <Circle cx={16} cy={16} r={r} stroke={c.aViolet} strokeWidth={4} fill="none" strokeDasharray={[len * 0.6, len]} strokeLinecap="round" transform="rotate(-90 16 16)" />
    </Svg>
  );
}

/** Light, Dark, Auto as three small pictures of the app; the chosen one has a violet edge. */
function Appearance() {
  const { c, pref } = useTheme();
  const light = <View style={{ flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}><MiniRing track="#ECEBE8" /></View>;
  const dark = <View style={{ flex: 1, backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center' }}><MiniRing track="#2A2525" /></View>;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Appearance" style={{ flexDirection: 'row', gap: 10 }}>
      {themes.map((t) => {
        const on = pref === t.id;
        return (
          <Pressable
            key={t.id}
            onPress={() => {
              if (on) return;
              haptic.select();
              setThemePref(t.id);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={t.label}
            style={{ flex: 1, gap: 8, alignItems: 'center' }}>
            <View style={{ alignSelf: 'stretch', height: 72, borderRadius: 14, borderCurve: 'continuous', overflow: 'hidden', flexDirection: 'row', borderWidth: on ? 2 : 1, borderColor: on ? c.aViolet : c.aHairline }}>
              {t.id === 'light' ? light : t.id === 'dark' ? dark : (
                <>
                  <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} />
                  <View style={{ flex: 1, backgroundColor: '#111111' }} />
                  <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
                    <MiniRing track="#858387" />
                  </View>
                </>
              )}
            </View>
            <Text variant="body" color={on ? c.aVioletText : c.aText2} style={{ fontSize: 13, lineHeight: 18 }}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The three sources on the map, each with what it has read and whether it's on. */
function useSources(): [Node, Node, Node] {
  'use no memo'; // notificationsEnabled() asks the phone each render
  const s = useSettings();
  const gmail = useGmail();
  const read = useData((d) => d.paymentsRead);
  const shortcut = useShortcutLast();
  const receipts = gmail.accounts.filter((a) => !a.signedOut).reduce((n, a) => n + (gmail.mail[a.email]?.kept.length ?? 0), 0);
  const textsOn = ios ? !!shortcut : s.sms;
  const texts: Node = { name: 'Texts', ios: 'message', android: 'sms', value: textsOn ? `${read.toLocaleString('en-GH')} read` : 'Off', on: textsOn, href: '/settings/sms' };
  const mail: Node = {
    name: 'Gmail',
    ios: 'envelope',
    android: 'mail',
    value: !gmail.accounts.length ? 'Connect' : gmail.accounts.some((a) => a.signedOut) ? 'Sign in' : `${receipts.toLocaleString('en-GH')} receipts`,
    on: gmail.accounts.some((a) => !a.signedOut),
    href: '/settings/gmail',
  };
  const alerts: Node = ios
    ? { name: 'Shortcut', ios: 'bolt', android: 'bolt', value: shortcut ? 'On' : 'Set up', on: !!shortcut, href: '/settings/sms' }
    : { name: 'Alerts', ios: 'bell.badge', android: 'notifications_active', value: notificationsEnabled() ? 'On' : 'Off', on: notificationsEnabled(), href: '/settings/notifications' };
  return [texts, mail, alerts];
}

/** "GH₵ · USD 12.99": home, then the rate of what amounts show in (or the dollar). */
function moneyLabel(home: string, showIn: string) {
  const other = showIn !== home ? showIn : home === 'USD' ? 'EUR' : 'USD';
  const per = homePer(other);
  return `${currency(home).symbol.trim()}${per ? ` · ${other} ${per.toFixed(2)}` : ''}`;
}

export default function Settings() {
  'use no memo'; // defaultReminder() and homePer() read stores directly; the hooks below only trigger the re-render
  const { c } = useTheme();
  const s = useSettings();
  const categories = useCategories();
  const hidden = useAmountsHidden();
  const sources = useSources();
  useFx(); // re-read the rate when it changes
  useReminders(); // re-read the default reminder when it changes
  const def = defaultReminder();

  return (
    <AaveScreen title="Settings" tab>
      <SourceMap nodes={sources} />

      <Appearance />

      <View>
        <ARow first lead={<ATile ios="bell" android="notifications" />} label="Reminders" value={def.on ? `${remindLabel(def)} · ${def.hour}:00` : 'Off'} onPress={() => router.push('/settings/reminder')} />
        <ARow lead={<ATile ios="calendar" android="event" />} label="Payday" value={s.payday ? paydayLabel(s.payday) : 'Set'} onPress={() => router.push('/safe/payday')} />
        <ARow lead={<ATile ios="dollarsign.circle" android="payments" />} label="Currency" value={moneyLabel(s.home, s.showIn)} onPress={() => router.push('/settings/currency')} />
        <ARow lead={<ATile ios="eye.slash" android="visibility_off" />} label="Hide amounts" right={<Toggle aave value={hidden} onChange={setAmountsHidden} label="Hide amounts" />} />
        <ARow lead={<ATile ios="sparkles" android="auto_awesome" />} label="Use AI" right={<Toggle aave value={s.aiSortOk} onChange={(aiSortOk) => updateSettings({ aiSortOk })} label="Use AI to sort payments and check scans" />} />
        <ARow lead={<ATile ios="square.grid.2x2" android="category" />} label="Categories" value={`${categories.length}`} onPress={() => router.push('/spend/categories')} />
        <ARow lead={<ATile ios="square.and.arrow.up" android="download" />} label="Export" onPress={() => router.push('/settings/export')} />
        <ARow lead={<ATile ios="trash" android="delete" danger />} label="Wipe everything" danger onPress={() => router.push('/settings/wipe')} />
      </View>

      {/* Which build this is, quietly, at the very end. */}
      <Text variant="caption" color={c.aText3} style={{ textAlign: 'center', fontFamily: fonts.regular }} selectable>
        {`subtrack ${version}${ota}`}
      </Text>
    </AaveScreen>
  );
}
