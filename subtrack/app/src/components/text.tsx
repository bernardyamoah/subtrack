import { Text as RNText, type TextProps } from 'react-native';

import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

// Ink type scale (DESIGN.md › Type). One family, Geist; hierarchy comes from weight and colour, not size jumps.
// `name`, `detail` and `label` are the older names, kept so call sites keep working:
// name = a row title, detail = a caption, label = a small strong label.
const variants = {
  display: { fontFamily: fonts.display, fontSize: 40, letterSpacing: -1.2, lineHeight: 44 },
  title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.6, lineHeight: 34 },
  heading: { fontFamily: fonts.display, fontSize: 17, letterSpacing: -0.2, lineHeight: 22 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 20 },
  bodyRegular: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  micro: { fontFamily: fonts.body, fontSize: 11, letterSpacing: 0.2, lineHeight: 14 },
  name: { fontFamily: fonts.body, fontSize: 15, lineHeight: 20 },
  detail: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 18 },
} as const;

export type TextVariant = keyof typeof variants;
type Props = TextProps & { variant?: TextVariant; color?: string; soft?: boolean };

export function Text({ variant = 'body', color, soft, style, ...rest }: Props) {
  const { c } = useTheme();
  return <RNText {...rest} style={[variants[variant], { color: color ?? (soft ? c.inkSoft : c.ink), fontVariant: ['tabular-nums'] }, style]} />;
}
