import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Sheet, useSheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { useData } from '@/data/store';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

type Option = { label: string; title: string; sub: string; ios: string; android: 'add' | 'receipt_long' | 'account_balance_wallet' | 'sync'; href: Href };

/** "2 min ago", "3 h ago", or the day: when the texts were last read. */
const since = (iso: string) => {
  const min = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.round(min / 60)} h ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

function Options() {
  const { c } = useTheme();
  const { close } = useSheet();
  const lastScan = useData((d) => d.lastScanAt);
  // The sheet slides away first, then the chosen flow takes its place.
  const go = (href: Href) => close(() => router.replace(href));
  const add: Option = { label: 'Add a subscription', title: 'Add a subscription', sub: 'Pick from 200+ services', ios: 'plus', android: 'add', href: '/new/brand' };
  const tiles: Option[] = [
    { label: 'Scan a receipt', title: 'Scan a receipt', sub: 'Photo or screenshot', ios: 'doc.text.viewfinder', android: 'receipt_long', href: '/new/scan' },
    { label: 'Log a payment', title: 'Log a payment', sub: 'Cash, card, MoMo', ios: 'wallet.pass', android: 'account_balance_wallet', href: '/spend/log' },
    { label: 'Rescan my texts', title: 'Rescan texts', sub: lastScan ? since(lastScan) : 'Texts and Gmail', ios: 'arrow.triangle.2.circlepath', android: 'sync', href: '/new/rescan' },
  ];
  return (
    <View style={{ gap: 8 }}>
      {/* The loud one: an ink card with the violet tile. */}
      <Pressable
        onPress={() => go(add.href)}
        accessibilityRole="button"
        accessibilityLabel={add.label}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 20, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.aBand, opacity: pressed ? 0.85 : 1 })}>
        <View style={{ width: 48, height: 48, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: c.aViolet, alignItems: 'center', justifyContent: 'center' }}>
          <Icon ios={add.ios as never} android={add.android} size={22} color={c.aOnViolet} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" color={c.aBandText} style={{ fontSize: 17, lineHeight: 22 }}>
            {add.title}
          </Text>
          <Text variant="caption" color={c.aBandText2}>
            {add.sub}
          </Text>
        </View>
        <Icon ios="chevron.right" android="chevron_right" size={18} color={c.aBandText2} />
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        {tiles.map((o) => (
          <Pressable
            key={o.label}
            onPress={() => go(o.href)}
            accessibilityRole="button"
            accessibilityLabel={o.label}
            style={({ pressed }) => ({ flex: 1, gap: 6, padding: 16, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.aSurface, opacity: pressed ? 0.7 : 1 })}>
            <View style={{ marginBottom: 8 }}>
              <Icon ios={o.ios as never} android={o.android} size={20} color={c.aText} />
            </View>
            <Text variant="caption" color={c.aText2}>
              {o.sub}
            </Text>
            <Text variant="body" color={c.aText} style={{ fontSize: 17, lineHeight: 22 }}>
              {o.title}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Add sheet: a subscription two ways, a payment by hand, or a rescan. The subscription is the loud one. */
export default function AddSheet() {
  return (
    <Sheet title="Add">
      <Options />
    </Sheet>
  );
}
