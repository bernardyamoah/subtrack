import { View, type ViewStyle } from 'react-native';

import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { border, elevation } from '@/theme/tokens';

export function SmsBubble({ from, text, style }: { from: string; text: string; style?: ViewStyle }) {
  const { c } = useTheme();
  return (
    <View style={[{ padding: 12, gap: 4, backgroundColor: c.surface, borderRadius: 18, borderBottomLeftRadius: 4, borderWidth: border.width, borderColor: c.line, boxShadow: `0 ${elevation.offset}px 0 ${c.shadow}` }, style]}>
      <Text variant="label" soft>
        {from}
      </Text>
      <Text variant="detail">{text}</Text>
    </View>
  );
}
