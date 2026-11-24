import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ProgressBar } from '@/components/ink';
import { SpendingCard, WalletTile } from '@/components/spending-card';
import { Text } from '@/components/text';
import { useSafe } from '@/data/safe';
import { cedi } from '@/domain/money';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

/**
 * Home's daily number (K01, states in K08): what's safe to spend today of today's share, the days to payday,
 * and a thin bar of what today has used. A quiet `surface` card so the ink card stays the loud one.
 * Over the share: the figure and a full bar in `danger`. No payday yet: "Set your payday", no bar.
 * Without a balance from your texts it's the spending card instead.
 */
export function SafeCard() {
  const { c } = useTheme();
  const { ready, safe } = useSafe();
  if (!ready) return <SpendingCard />;
  const used = safe && safe.perDay > 0 ? Math.min(1, safe.spentToday / safe.perDay) : safe ? 1 : 0;
  const over = !!safe && safe.left < 0;
  const label = safe ? (over ? `Over today's share by ${cedi(-safe.left)}` : `Safe to spend today: ${cedi(safe.left)} of ${cedi(safe.perDay)}, ${safe.days} days to payday`) : 'Safe to spend today: set your payday';
  return (
    <Pressable
      onPress={() => router.push(safe ? '/safe' : '/safe/payday')}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({ gap: 14, padding: 16, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: pressed ? c.fill : c.surface })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <WalletTile />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="caption" soft>
            {over ? 'Over today’s share' : 'Safe to spend today'}
          </Text>
          {safe ? (
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
              <Text variant="heading" color={over ? c.danger : c.ink}>
                {cedi(Math.abs(safe.left))}
              </Text>
              {!over && (
                <Text variant="caption" soft>
                  of {cedi(safe.perDay)}
                </Text>
              )}
            </View>
          ) : (
            <Text variant="heading">Set your payday</Text>
          )}
        </View>
        {safe && (
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <Text variant="body" style={{ fontFamily: fonts.bodySemi }}>
              {safe.days} {safe.days === 1 ? 'day' : 'days'}
            </Text>
            <Text variant="caption" soft>
              to payday
            </Text>
          </View>
        )}
        <Icon ios="chevron.right" android="chevron_right" size={18} color={c.inkSoft} />
      </View>
      {safe && <ProgressBar onInk={false} value={over ? 1 : used} color={over ? c.danger : c.ink} />}
    </Pressable>
  );
}
