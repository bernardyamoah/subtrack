import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { PressCard } from '@/components/press-card';
import { useTheme } from '@/theme/theme';

type IconName = Parameters<typeof Icon>[0];

const SIZE = 40;

/**
 * 40 px round icon button with a 48 hit area (Android minimum). `fill` background, `ink` glyph;
 * `onInk` for one sitting on the ink card (heroFill / heroInk). `dot` marks something new, in danger.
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
  const bg = fill ?? (onInk ? c.heroFill : c.fill);
  return (
    <PressCard onPress={onPress ?? (() => {})} accessibilityLabel={label} fill={bg} hitSlop={(48 - SIZE) / 2} style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center' }}>
      <Icon ios={ios} android={android} size={20} color={onInk ? c.heroInk : c.ink} />
      {dot && <View style={{ position: 'absolute', top: 7, right: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: c.danger, borderWidth: 1.5, borderColor: bg }} />}
    </PressCard>
  );
}
