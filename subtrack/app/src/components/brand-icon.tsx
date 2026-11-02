import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';

import { brandImages, type BrandSlug } from '@/data/brand-images';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { accent, border } from '@/theme/tokens';

// iCloud+ and the gym have no App Store icon; they get styled placeholder tiles.
const placeholders = {
  icloud: { bg: '#FFFFFF', fg: '#3693F5', symbol: 'cloud.fill', android: 'cloud' },
  gym: { bg: '#111111', fg: '#F5C400', symbol: 'dumbbell.fill', android: 'fitness_center' },
} as const;

export function BrandIcon({ slug, size = 46, outline, label }: { slug: string; size?: number; outline?: string; label?: string }) {
  const { c } = useTheme();
  const frame = {
    width: size,
    height: size,
    borderRadius: Math.round(size * 0.27),
    borderWidth: border.width,
    borderColor: outline ?? c.line,
    overflow: 'hidden' as const,
    borderCurve: 'continuous' as const,
  };

  if (slug in placeholders) {
    const p = placeholders[slug as keyof typeof placeholders];
    return (
      <View style={[frame, { backgroundColor: p.bg, alignItems: 'center', justifyContent: 'center' }]}>
        <SymbolView name={{ ios: p.symbol, android: p.android, web: p.android }} tintColor={p.fg} size={size * 0.5} />
      </View>
    );
  }

  // Something we have no artwork for (typed in by hand): a yellow tile with its initial.
  if (!(slug in brandImages)) {
    return (
      <View style={[frame, { backgroundColor: accent.sun, borderColor: outline ?? accent.lineOnAccent, alignItems: 'center', justifyContent: 'center' }]}>
        <Text variant="name" color={accent.onAccent} style={{ fontSize: size * 0.45, lineHeight: size * 0.55 }}>
          {(label ?? slug).trim().charAt(0).toUpperCase()}
        </Text>
      </View>
    );
  }

  return (
    <View style={frame}>
      <Image source={brandImages[slug as BrandSlug]} style={{ width: '100%', height: '100%' }} contentFit="cover" accessibilityIgnoresInvertColors />
    </View>
  );
}
