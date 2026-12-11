import { Pressable, View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { Text } from '@/components/text';
import { useToday } from '@/data/today';
import { cedi, daysUntil, dueLabel } from '@/domain/money';
import { onTrial } from '@/domain/trials';
import type { Subscription } from '@/domain/types';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

const cycleLabel = { weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' } as const;

/**
 * A subscription row (M01 Home): 48 px logo, name and amount (17 semibold) on the first line, where it's paid from and
 * when it's due (15) on the second; 76 high.
 * The cycle shows only when it isn't monthly. Urgency is the due label turning `danger` at two days or fewer,
 * never a coloured row. Inside a Group pass `first` for the top row; every other row draws the hairline
 * above it, inset to the text. Pressed: `fill`. `featured` is kept for Mood A call sites and no longer
 * changes the look (Ink has no brand-filled rows).
 */
export function SubRow({ sub, onPress, first, hideDate }: { sub: Subscription; onPress?: () => void; featured?: boolean; first?: boolean; hideDate?: boolean }) {
  const today = useToday();
  const { c } = useTheme();
  const days = daysUntil(sub.nextCharge, today);
  // A free trial (K01t) says so under the name, and its due label says when it ends.
  const trial = onTrial(sub, today);
  const due = trial ? (days === 0 ? 'Ends today' : days === 1 ? 'Ends tomorrow' : `Ends ${dueLabel(sub.nextCharge, today)}`) : dueLabel(sub.nextCharge, today);
  const line = trial ? 'Free trial' : [sub.cycle !== 'monthly' ? cycleLabel[sub.cycle] : null, sub.sourceLabel].filter(Boolean).join(' · ');
  // `first` undefined: a standalone row with no divider (the Mood A use).
  const divider = first === false;

  return (
    <Pressable
      onPress={
        onPress &&
        (() => {
          haptic.press();
          onPress();
        })
      }
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${sub.name}, ${cedi(sub.amount)}, ${due}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16, backgroundColor: pressed ? c.fill : 'transparent' })}>
      <BrandIcon slug={sub.brand} label={sub.name} size={48} />
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, paddingVertical: 14, paddingRight: 16, borderTopWidth: divider ? 1 : 0, borderTopColor: c.hairline }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" style={{ fontFamily: fonts.bodySemi }} numberOfLines={1}>
            {sub.name}
          </Text>
          <Text variant="caption" soft numberOfLines={1}>
            {line}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text variant="body" style={{ fontFamily: fonts.bodySemi }} selectable>
            {cedi(sub.amount)}
          </Text>
          {/* `hideDate`: the Home agenda already shows the day beside the row. */}
          {!hideDate && (
            <Text variant="caption" color={days <= 2 ? c.danger : c.inkSoft}>
              {due}
            </Text>
          )}
        </View>
      </View>
    </Pressable>
  );
}
