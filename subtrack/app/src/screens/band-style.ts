import type { TextStyle, ViewStyle } from 'react-native';

import { fonts, radius } from '@/theme/tokens';

// Style helpers for the band screens on Aave (see screens/band.tsx) and onboarding.

/** The big figure: weight 500, tight tracking; 48 on the band, steps down past ten characters so it stays on one line. */
export const figure = (text: string, size = 48): TextStyle => {
  const s = text.length <= 10 ? size : text.length <= 13 ? Math.round(size * 0.8) : Math.round(size * 0.66);
  return { fontFamily: fonts.body, fontSize: s, lineHeight: Math.round(s * 1.15), letterSpacing: -s * 0.05 };
};

/** A group of rows: `aSurface`, radius 20, rows padded 16 inside. */
export const group = (c: { aSurface: string }): ViewStyle => ({ backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' });

/** A big figure at a fixed size: weight 500, tracking pulled in by 5% of its size. */
export const figureAt = (size: number) => ({ fontFamily: fonts.body, fontSize: size, lineHeight: size + 6, letterSpacing: -size * 0.05 });

/** The onboarding band's title: 32/500, tight. */
export const bandTitle = { fontFamily: fonts.body, fontSize: 32, lineHeight: 38, letterSpacing: -1 } as const;
/** The band's bottom corners. */
export const BAND_R = 28;
