import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';

import { brandImages, type BrandSlug } from '@/data/brand-images';
import { Text } from '@/components/text';
import { vendorFor } from '@/domain/vendors';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

// iCloud+ and the gym have no App Store icon; they get styled placeholder tiles.
const placeholders = {
  icloud: { bg: '#FFFFFF', fg: '#3693F5', symbol: 'cloud.fill', android: 'cloud' },
  gym: { bg: '#111111', fg: '#F5C400', symbol: 'dumbbell.fill', android: 'fitness_center' },
} as const;

/** 10 at the 36 px row size, scaled for other sizes; 5 at the calendar's 16 px. */
// Names people type for a custom subscription that mean a brand we have art for.
const aliases: Record<string, BrandSlug> = { mtn: 'mtnmomo', momo: 'mtnmomo', mtnmomo: 'mtnmomo', vodafone: 'telecel', vodafonecash: 'telecelcash', tcash: 'telecelcash' };

/**
 * The artwork for a slug, or for a name: a custom subscription that matches a brand ("Mtn" gets
 * the MTN MoMo logo), or a shop, bank or gateway in the vendor glossary ("Melcom Spintex").
 */
function resolve(slug: string, label?: string): string {
  if (slug in brandImages || slug in placeholders || !label) return slug;
  const key = label.toLowerCase().replace(/[^a-z0-9]/g, '');
  const first = label.toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9]/g, '');
  return aliases[key] ?? (key in brandImages ? key : (aliases[first] ?? vendorFor(label)?.slug ?? slug));
}

/** True when a slug, or the name beside it, has a logo to show (not just an initial). */
export function hasLogo(slug: string | undefined, label?: string) {
  const s = resolve(slug ?? '', label);
  return s in brandImages || s in placeholders;
}

const cornerFor = (size: number) => (size <= 20 ? 5 : Math.round(size * 0.29)); // 48 px: 14 (M01)

/**
 * A brand's logo (DESIGN.md › Row): 36 px, radius 10, with a 1 px inner `logoLine` outline so a dark logo
 * still holds its edge on a dark surface. Logos keep their own colours. `outline` overrides the line
 * colour ('transparent' drops it). Something we have no artwork for gets a `fill` tile with its initial.
 */
export function BrandIcon({ slug: given, size = 36, outline, label }: { slug: string; size?: number; outline?: string; label?: string }) {
  const { c } = useTheme();
  const slug = resolve(given, label);
  const r = cornerFor(size);
  const frame = { width: size, height: size, borderRadius: r, overflow: 'hidden' as const, borderCurve: 'continuous' as const };
  // Drawn over the artwork, so the line sits inside the edge rather than growing the tile.
  const line = outline === 'transparent' ? null : <View pointerEvents="none" style={{ position: 'absolute', inset: 0, borderRadius: r, borderCurve: 'continuous', borderWidth: 1, borderColor: outline ?? c.logoLine }} />;

  if (slug in placeholders) {
    const p = placeholders[slug as keyof typeof placeholders];
    return (
      <View style={[frame, { backgroundColor: p.bg, alignItems: 'center', justifyContent: 'center' }]}>
        <SymbolView name={{ ios: p.symbol, android: p.android, web: p.android }} tintColor={p.fg} size={size * 0.5} />
        {line}
      </View>
    );
  }

  if (!(slug in brandImages)) {
    return (
      <View style={[frame, { backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }]}>
        <Text variant="body" color={c.ink} style={{ fontFamily: fonts.bodySemi, fontSize: size * 0.42, lineHeight: size * 0.52 }}>
          {(label ?? slug).trim().charAt(0).toUpperCase()}
        </Text>
      </View>
    );
  }

  return (
    <View style={frame}>
      <Image source={brandImages[slug as BrandSlug]} style={{ width: '100%', height: '100%' }} contentFit="cover" accessibilityIgnoresInvertColors />
      {line}
    </View>
  );
}
