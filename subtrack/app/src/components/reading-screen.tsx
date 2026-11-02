import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Mascot } from '@/components/mascot';
import { Text } from '@/components/text';
import { accent, motion } from '@/theme/tokens';

const INK = '#1E1712';
const CREAM = '#FFF4E0';

/**
 * 08a Reading: the searching coin in the middle (still, like every mascot), with what's being read and, when
 * there's a count (Gmail; an empty `unit` for none), a bar that fills as it comes in
 * ("142 of 300 emails"). Used by the first scan and by Settings → Gmail while it checks.
 */
export function ReadingScreen({ title, read = 0, total = 0, unit = 'emails' }: { title: string; read?: number; total?: number; unit?: string }) {
  const insets = useSafeAreaInsets();
  const [trackW, setTrackW] = useState(0);
  const share = total ? Math.min(1, read / total) : 0;
  const fill = useAnimatedStyle(() => ({ width: withTiming(share * trackW, { duration: motion.base }) }));
  // Texts are read in one go; a count (and its bar) only shows when there's one to give.
  const counted = unit !== '';

  return (
    <View style={{ flex: 1, backgroundColor: INK, paddingTop: insets.top, paddingBottom: insets.bottom, alignItems: 'center', justifyContent: 'center', gap: 20, paddingHorizontal: 40 }}>
      <StatusBar style="light" />
      <Mascot state="searching" size="lg" />
      <Animated.View key={title} entering={FadeIn.duration(motion.base)}>
        <Text variant="heading" color={CREAM} style={{ textAlign: 'center' }}>
          {title}
        </Text>
      </Animated.View>
      {counted && (
        <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: 12 }}>
          <View onLayout={(e) => setTrackW(e.nativeEvent.layout.width)} style={{ alignSelf: 'stretch', height: 10, borderRadius: 999, backgroundColor: '#FFF4E01F', borderWidth: 1, borderColor: '#FFF4E040', overflow: 'hidden' }}>
            <Animated.View style={[{ height: '100%', borderRadius: 999, backgroundColor: accent.sun }, fill]} />
          </View>
          <Text variant="label" color="#FFF4E099" style={{ fontVariant: ['tabular-nums'] }} accessibilityLiveRegion="polite">
            {total ? `${read} of ${total} ${unit}` : ' '}
          </Text>
        </View>
      )}
    </View>
  );
}
