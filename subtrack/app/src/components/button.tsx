import { Icon } from '@/components/icon';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { accent, radius } from '@/theme/tokens';

type IconName = Parameters<typeof Icon>[0];

export function Button({ label, onPress, tone = 'primary', disabled, icon }: { label: string; onPress?: () => void; tone?: 'primary' | 'dark'; disabled?: boolean; icon?: Pick<IconName, 'ios' | 'android'> }) {
  const fill = tone === 'primary' ? accent.sun : '#1E1712';
  const color = tone === 'primary' ? accent.onAccent : accent.sun;
  return (
    <PressCard
      onPress={disabled ? undefined : onPress}
      fill={fill}
      outline={accent.lineOnAccent}
      shadow={accent.lineOnAccent}
      accessibilityLabel={label}
      style={{ height: 58, borderRadius: radius.pill, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}>
      {icon && <Icon ios={icon.ios} android={icon.android} size={20} color={color} />}
      <Text variant="name" color={color} style={{ fontSize: 18 }}>
        {label}
      </Text>
    </PressCard>
  );
}
