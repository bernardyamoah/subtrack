import { View, type ViewStyle } from 'react-native';

import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

/**
 * A payment text as it arrives (K12): sender in `micro`, an optional time on the right, the message in
 * `caption`. On the canvas it is a flat `surface` bubble; `onInk` puts it inside an ink card on `heroFill`.
 */
export function SmsBubble({ from, text, time, onInk, style }: { from: string; text: string; time?: string; onInk?: boolean; style?: ViewStyle }) {
  const { c } = useTheme();
  const soft = onInk ? c.heroSoft : c.inkSoft;
  return (
    <View style={[{ paddingVertical: 12, paddingHorizontal: 14, gap: 6, backgroundColor: onInk ? c.heroFill : c.surface, borderRadius: 14, borderCurve: 'continuous' }, style]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text variant="micro" color={soft} style={{ fontFamily: fonts.bodySemi }}>
          {from}
        </Text>
        {time ? (
          <Text variant="micro" color={soft}>
            {time}
          </Text>
        ) : null}
      </View>
      <Text variant="caption" color={onInk ? c.heroInk : c.ink}>
        {text}
      </Text>
    </View>
  );
}
