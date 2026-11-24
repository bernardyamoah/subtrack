import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Sheet, useSheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

const options: { label: string; ios: string; android: 'add' | 'receipt_long' | 'account_balance_wallet' | 'sync'; href: Href }[] = [
  { label: 'Add a subscription', ios: 'plus', android: 'add', href: '/new/brand' },
  { label: 'Scan a receipt', ios: 'doc.text.viewfinder', android: 'receipt_long', href: '/new/scan' },
  { label: 'Log a payment', ios: 'wallet.pass', android: 'account_balance_wallet', href: '/spend/log' },
  { label: 'Rescan my texts', ios: 'arrow.triangle.2.circlepath', android: 'sync', href: '/new/rescan' },
];

function Options() {
  const { c } = useTheme();
  const { close } = useSheet();
  // The sheet slides away first, then the chosen flow takes its place.
  const go = (href: Href) => close(() => router.replace(href));
  return (
    <View style={{ gap: 4, marginHorizontal: -8 }}>
      {options.map((o) => (
        <Pressable
          key={o.label}
          onPress={() => go(o.href)}
          accessibilityRole="button"
          accessibilityLabel={o.label}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingHorizontal: 8, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: pressed ? c.fill : 'transparent' })}>
          <View style={{ width: 40, height: 40, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios={o.ios as never} android={o.android} size={20} color={c.ink} />
          </View>
          <Text variant="body" style={{ flex: 1 }}>
            {o.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** K20 Add sheet: a subscription two ways, a payment by hand, or a rescan. No title: the rows say it. */
export default function AddSheet() {
  return (
    <Sheet>
      <Options />
    </Sheet>
  );
}
