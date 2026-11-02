import { router, type Href } from 'expo-router';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { PressCard } from '@/components/press-card';
import { Sheet, useSheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { accent, border } from '@/theme/tokens';

const options: { label: string; ios: string; android: 'edit' | 'document_scanner' | 'refresh' | 'payments'; bg: string; href: Href }[] = [
  { label: 'Log a payment', ios: 'banknote', android: 'payments', bg: accent.grape, href: '/spend/log' },
  { label: 'Add a subscription', ios: 'pencil.line', android: 'edit', bg: accent.sun, href: '/new/brand' },
  { label: 'From a receipt', ios: 'doc.text.viewfinder', android: 'document_scanner', bg: accent.sky, href: '/new/scan' },
  { label: 'Rescan my texts', ios: 'arrow.clockwise', android: 'refresh', bg: accent.mint, href: '/new/rescan' },
];

function Options() {
  const { c } = useTheme();
  const { close } = useSheet();
  // The sheet slides away first, then the chosen flow takes its place.
  const go = (href: Href) => close(() => router.replace(href));
  return (
    <View style={{ gap: 14 }}>
      {options.map((o) => (
        <PressCard key={o.label} onPress={() => go(o.href)} accessibilityLabel={o.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 }}>
          <View style={{ width: 50, height: 50, borderRadius: 15, backgroundColor: o.bg, borderWidth: border.width, borderColor: accent.lineOnAccent, alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios={o.ios as never} android={o.android} color={accent.onAccent} />
          </View>
          <Text variant="name" style={{ flex: 1 }}>
            {o.label}
          </Text>
          <Icon ios="chevron.right" android="chevron_right" size={20} color={c.ink} />
        </PressCard>
      ))}
    </View>
  );
}

/** 15 Add sheet: a payment by hand, or a subscription three ways. Nothing else. */
export default function AddSheet() {
  return (
    <Sheet title="Add">
      <Options />
    </Sheet>
  );
}
