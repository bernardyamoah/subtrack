import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { BrandIcon } from '@/components/brand-icon';
import { IconButton } from '@/components/icon-button';
import { Mascot, type MascotState } from '@/components/mascot';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { fonts, motion, radius } from '@/theme/tokens';

// The mascot screens on the mobile layout (M25 Rescan, MO05b Gmail failed): a back icon alone at the top, the
// mascot in the middle of a 400 high stage with cards floating around it, then a title and one line centred
// under it. The screen puts its pill button and a quiet second action at the bottom.

/** The back icon, alone at the top left. */
export function StageBack({ onPress }: { onPress: () => void }) {
  return (
    <View style={{ height: 44, marginHorizontal: -6, alignItems: 'flex-start' }}>
      <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={onPress} />
    </View>
  );
}

/** The stage: the mascot in the middle (220, or `size`), whatever floats around it as children. */
export function MascotStage({ state, top = 90, children }: { state: MascotState; top?: number; children?: ReactNode }) {
  return (
    <View style={{ height: 400, width: '100%', maxWidth: 390, alignSelf: 'center' }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top, alignItems: 'center' }}>
        <Mascot state={state} size="xl" />
      </View>
      {children}
    </View>
  );
}

/**
 * A card floating on the stage: a logo (or `lead`), a name and one line, a tag at the end. Tilted a little (`rotate`), placed
 * by `at`; it fades in as it lands. Above the mascot.
 */
export function FloatCard({ slug, lead, name, line, tag, at, rotate, width = 224, label }: { slug?: string; lead?: ReactNode; name: string; line: string; tag: { text: string; bg: string; fg: string }; at: ViewStyle; rotate: string; width?: ViewStyle['width']; label: string }) {
  const { c } = useTheme();
  return (
    <Animated.View
      entering={FadeIn.duration(motion.base)}
      accessible
      accessibilityLabel={label}
      style={[{ position: 'absolute', zIndex: 2, width, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingLeft: 10, paddingRight: 14, borderRadius: 18, borderCurve: 'continuous', backgroundColor: c.surface, boxShadow: c.floatShadow, transform: [{ rotate }] }, at]}>
      {lead ?? <BrandIcon slug={slug ?? name} label={name} size={36} />}
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="caption" style={{ fontFamily: fonts.bodySemi }} numberOfLines={1}>
          {name}
        </Text>
        <Text variant="micro" soft numberOfLines={1} style={{ fontFamily: fonts.regular }}>
          {line}
        </Text>
      </View>
      <View style={{ height: 24, paddingHorizontal: 8, borderRadius: radius.pill, backgroundColor: tag.bg, justifyContent: 'center' }}>
        <Text variant="micro" color={tag.fg} numberOfLines={1} style={{ fontFamily: fonts.bodySemi }}>
          {tag.text}
        </Text>
      </View>
    </Animated.View>
  );
}

/** The title (28 bold) and one line, centred under the stage; `children` under them (a progress line). */
export function StageResult({ title, line, children }: { title: string; line?: string; children?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', gap: 8, paddingHorizontal: 4 }}>
      <Text variant="title" accessibilityRole="header" accessibilityLiveRegion="polite" style={{ fontFamily: fonts.bold, textAlign: 'center' }}>
        {title}
      </Text>
      {line ? (
        <Text variant="caption" soft style={{ textAlign: 'center' }}>
          {line}
        </Text>
      ) : null}
      {children}
    </View>
  );
}
