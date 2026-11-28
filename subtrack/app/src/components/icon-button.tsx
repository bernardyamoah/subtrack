import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { PressCard } from '@/components/press-card';
import { useTheme } from '@/theme/theme';

type IconName = Parameters<typeof Icon>[0];

const BOX = 44;
const DISC = 40;

/**
 * A bar icon (DESIGN.md › Mobile layout › Icons in bars): a plain 24 px `ink` glyph in a 44 hit area, no circle
 * behind it. `fill` puts it on a 40 px disc of that colour; `onInk` is one sitting on the ink card (a `heroFill`
 * disc, `heroInk` glyph). `dot` marks something new, in danger.
 */
export function IconButton({
  ios,
  android,
  label,
  onPress,
  dot,
  fill,
  onInk,
}: Pick<IconName, 'ios' | 'android'> & { label: string; onPress?: () => void; dot?: boolean; fill?: string; onInk?: boolean }) {
  const { c } = useTheme();
  const disc = fill ?? (onInk ? c.heroFill : undefined);
  const size = disc ? DISC : BOX;
  return (
    <PressCard
      onPress={onPress ?? (() => {})}
      accessibilityLabel={label}
      fill={disc ?? 'transparent'}
      hitSlop={(48 - size) / 2}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
      <Icon ios={ios} android={android} size={disc ? 20 : 24} color={onInk ? c.heroInk : c.ink} />
      {dot && <View style={{ position: 'absolute', top: disc ? 7 : 9, right: disc ? 8 : 10, width: 8, height: 8, borderRadius: 4, backgroundColor: c.danger, borderWidth: 1.5, borderColor: disc ?? c.canvas }} />}
    </PressCard>
  );
}
