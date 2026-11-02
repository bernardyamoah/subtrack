import { Text as RNText, type TextProps } from 'react-native';

import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

const variants = {
  display: { fontFamily: fonts.display, fontSize: 40, letterSpacing: -1.5, lineHeight: 44 },
  title: { fontFamily: fonts.display, fontSize: 30, letterSpacing: -0.8, lineHeight: 33 },
  heading: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26 },
  name: { fontFamily: fonts.display, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21 },
  detail: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.bodyStrong, fontSize: 12, lineHeight: 16 },
} as const;

type Props = TextProps & { variant?: keyof typeof variants; color?: string; soft?: boolean };

export function Text({ variant = 'body', color, soft, style, ...rest }: Props) {
  const { c } = useTheme();
  return <RNText {...rest} style={[variants[variant], { color: color ?? (soft ? c.inkSoft : c.ink), fontVariant: ['tabular-nums'] }, style]} />;
}
