import { View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { Text } from '@/components/text';
import { accent } from '@/theme/tokens';

const points = '50,2 58,20 76,8 76,28 96,26 86,44 100,56 82,64 90,84 70,82 64,100 50,88 36,100 30,82 10,84 18,64 0,56 14,44 4,26 24,28 24,8 42,20';

/** Starburst sticker for price changes. */
export function Burst({ label, size = 64 }: { label: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] }}>
      <Svg viewBox="0 0 100 100" width={size} height={size} style={{ position: 'absolute' }}>
        <Polygon points={points} fill={accent.tomato} stroke={accent.lineOnAccent} strokeWidth={4} />
      </Svg>
      <Text variant="name" color="#FFFFFF" style={{ fontSize: size * 0.2 }}>
        {label}
      </Text>
    </View>
  );
}
