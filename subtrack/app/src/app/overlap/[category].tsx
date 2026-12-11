import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { PressCard } from '@/components/press-card';
import { Sheet, useSheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cutList, overlapTitle, yearlySaving } from '@/domain/cut-list';
import { cedi } from '@/domain/money';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

function Plans({ category }: { category: string }) {
  'use no memo'; // cedi() reads the hide-amounts flag at call time
  const { c } = useTheme();
  const { close } = useSheet();
  const today = useToday();
  useAmountsHidden(); // re-render when amounts are hidden or shown
  const cut = cutList(useSubscriptions(), today).find((x) => x.kind === 'overlap' && x.category === category);
  if (!cut || cut.kind !== 'overlap') return null;
  // upTo is what keeping only the cheapest saves, so the cheapest is the one marked Keep.
  const keep = cut.subs.reduce((a, b) => (yearlySaving(b) < yearlySaving(a) ? b : a));
  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 4 }}>
        <Text variant="body" color={c.aText} accessibilityRole="header" style={{ fontSize: 22, lineHeight: 28, letterSpacing: -0.6 }}>
          Which one do you keep?
        </Text>
        <Text variant="caption" color={c.aText2}>
          {overlapTitle(cut.category, cut.subs.length)}, {cedi(cut.yearly)} a year together.
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {cut.subs.map((s) => {
          const kept = s.id === keep.id;
          return (
            <PressCard
              key={s.id}
              // The sheet slides away first, then the plan opens in its place.
              onPress={() => close(() => router.replace(`/sub/${s.id}`))}
              accessibilityLabel={`${s.name}, ${cedi(yearlySaving(s))} a year, ${kept ? 'cheapest, keep' : 'cancel'}. Open`}
              fill={kept ? c.aVioletSoft : c.aSurface}
              style={{ flex: 1, padding: 14, gap: 10, borderRadius: radius.lg, borderWidth: 1.5, borderColor: kept ? c.aViolet : 'transparent' }}>
              <BrandIcon slug={s.brand} label={s.name} size={40} />
              <View style={{ gap: 2 }}>
                <Text variant="body" color={c.aText} numberOfLines={1}>
                  {s.name}
                </Text>
                <Text variant="caption" color={c.aText3} numberOfLines={1}>
                  {cedi(yearlySaving(s))}
                </Text>
              </View>
              <Text variant="caption" color={kept ? c.aVioletText : c.aDanger} style={{ fontSize: 13 }}>
                {kept ? 'Keep' : 'Cancel'}
              </Text>
            </PressCard>
          );
        })}
      </View>
      <View
        accessible
        accessibilityLabel={`You'd save up to ${cedi(cut.upTo)} a year`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 16, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.aBand }}>
        <Text variant="caption" color={c.aBandText2} style={{ flex: 1 }}>
          {"You'd save"}
        </Text>
        <Text variant="body" color={c.aViolet} style={{ fontSize: 20, lineHeight: 26, letterSpacing: -0.6 }}>
          {cedi(cut.upTo)} a year
        </Text>
      </View>
    </View>
  );
}

/**
 * K03d Overlap (B04): the plans that do the same job (from Insights › Worth a look, or a plan's page),
 * what each costs a year, the cheapest marked Keep, and what keeping only it saves. Each opens its plan.
 */
export default function OverlapSheet() {
  const { category } = useLocalSearchParams<{ category: string }>();
  return (
    <Sheet>
      <Plans category={category} />
    </Sheet>
  );
}
