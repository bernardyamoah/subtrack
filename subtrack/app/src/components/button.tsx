import type { StyleProp, ViewStyle } from 'react-native';

import { Icon } from '@/components/icon';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { accent, fonts, radius } from '@/theme/tokens';

type IconName = Parameters<typeof Icon>[0];
export type ButtonIcon = Pick<IconName, 'ios' | 'android'>;

/**
 * `dark` is the Mood A name for the ink button and now means `primary`.
 * - primary: ink fill, canvas text. One per view, on the canvas.
 * - accent: sun fill. Only inside an ink card or a sheet, or onboarding's one main action.
 * - secondary: surface fill with a hairline.
 * - ghost: no fill.
 * - danger: surface fill, danger text (a destructive confirm that is not a hold).
 * - aInk / aFill: the Aave look's primary and secondary pills.
 */
export type ButtonTone = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger' | 'dark' | 'aInk' | 'aFill';

export function Button({
  label,
  onPress,
  tone = 'primary',
  disabled,
  icon,
  style,
}: {
  label: string;
  onPress?: () => void;
  tone?: ButtonTone;
  disabled?: boolean;
  icon?: ButtonIcon;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const map: Record<ButtonTone, { fill: string; text: string; edge?: string }> = {
    primary: { fill: c.ink, text: c.canvas },
    dark: { fill: c.ink, text: c.canvas },
    accent: { fill: accent.sun, text: accent.onSun },
    secondary: { fill: c.surface, text: c.ink, edge: c.hairline },
    ghost: { fill: 'transparent', text: c.ink },
    danger: { fill: c.surface, text: c.danger, edge: c.hairline },
    aInk: { fill: c.aInk, text: c.aOnInk },
    aFill: { fill: c.aFill, text: c.aText },
  };
  const t = map[tone];
  return (
    <PressCard
      onPress={onPress}
      disabled={disabled}
      fill={t.fill}
      outline={t.edge}
      accessibilityLabel={label}
      style={[{ height: 56, borderRadius: radius.pill, paddingHorizontal: 24, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }, style]}>
      {icon && <Icon ios={icon.ios} android={icon.android} size={20} color={t.text} />}
      <Text variant="body" color={t.text} style={{ fontFamily: fonts.bodySemi }} numberOfLines={1}>
        {label}
      </Text>
    </PressCard>
  );
}
