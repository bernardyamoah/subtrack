import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { accent, border, elevation } from '@/theme/tokens';

/** The tilted square badge at the top of a setup step (07, 07b, 07c, 21). */
export function StepBadge({ ios, android, fill, color = accent.onAccent }: { ios: string; android: string; fill: string; color?: string }) {
  return (
    <View
      style={{
        width: 64,
        height: 64,
        borderRadius: 18,
        backgroundColor: fill,
        borderWidth: border.width,
        borderColor: accent.lineOnAccent,
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ rotate: '-6deg' }],
        boxShadow: `0 ${elevation.offset}px 0 ${accent.lineOnAccent}`,
      }}>
      <Icon ios={ios as never} android={android as never} size={30} color={color} />
    </View>
  );
}
