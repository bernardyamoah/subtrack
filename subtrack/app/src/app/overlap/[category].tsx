import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { Icon } from '@/components/icon';
import { Sheet, useSheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cutList, overlapTitle, yearlySaving } from '@/domain/cut-list';
import { cedi } from '@/domain/money';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

function Plans({ category }: { category: string }) {
  const { c } = useTheme();
  const { close } = useSheet();
  const today = useToday();
  const cut = cutList(useSubscriptions(), today).find((x) => x.kind === 'overlap' && x.category === category);
  if (!cut || cut.kind !== 'overlap') return null;
  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
          <Text variant="heading" accessibilityRole="header">
            {overlapTitle(cut.category, cut.subs.length)}
          </Text>
          <Text variant="caption" soft>
            a year
          </Text>
        </View>
        <Text variant="caption" color={c.success} style={{ fontFamily: fonts.body }}>
          Keep one, save up to {cedi(cut.upTo)} a year
        </Text>
      </View>
      <View>
        {cut.subs.map((s, i) => (
          <Pressable
            key={s.id}
            // The sheet slides away first, then the plan opens in its place.
            onPress={() => close(() => router.replace(`/sub/${s.id}`))}
            accessibilityRole="button"
            accessibilityLabel={`${s.name}, ${cedi(yearlySaving(s))} a year. Open`}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline, opacity: pressed ? 0.6 : 1 })}>
            <BrandIcon slug={s.brand} label={s.name} size={36} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="body" numberOfLines={1}>
                {s.name}
              </Text>
              <Text variant="caption" soft numberOfLines={1}>
                {s.sourceLabel}
              </Text>
            </View>
            <Text variant="body" style={{ fontFamily: fonts.bodySemi }}>
              {cedi(yearlySaving(s))}
            </Text>
            <Icon ios="chevron.right" android="chevron_right" size={18} color={c.inkSoft} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/**
 * K03d Overlap: the plans that do the same job (from Insights › Worth a look, or a plan's page),
 * what they cost a year each, and what keeping only the cheapest saves. Each opens its plan.
 */
export default function OverlapSheet() {
  const { category } = useLocalSearchParams<{ category: string }>();
  return (
    <Sheet>
      <Plans category={category} />
    </Sheet>
  );
}
