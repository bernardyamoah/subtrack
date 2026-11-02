import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { PressCard } from '@/components/press-card';
import { useTheme } from '@/theme/theme';
import { accent, border } from '@/theme/tokens';

type IconName = Parameters<typeof Icon>[0];

/** 48dp round icon button (Android touch-target minimum). */
export function IconButton({ ios, android, label, onPress, dot, fill }: Pick<IconName, 'ios' | 'android'> & { label: string; onPress?: () => void; dot?: boolean; fill?: string }) {
  const { c } = useTheme();
  return (
    <PressCard onPress={onPress ?? (() => {})} accessibilityLabel={label} fill={fill} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', boxShadow: 'none' }}>
      <Icon ios={ios} android={android} size={20} color={c.ink} />
      {dot && <View style={{ position: 'absolute', top: 3, right: 3, width: 12, height: 12, borderRadius: 6, backgroundColor: accent.tomato, borderWidth: border.width, borderColor: c.line }} />}
    </PressCard>
  );
}
