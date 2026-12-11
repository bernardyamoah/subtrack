import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { useTheme } from '@/theme/theme';

/**
 * The subtrack mark (design/assets/icon/mark-violet.svg, mark-violet-dark.svg): three stacked cards and a violet bar.
 * `onBand`: on the dark `aBand` in either mode, so the dark version with a lighter edge round the front card.
 */
export function Mark({ size = 32, onBand }: { size?: number; onBand?: boolean }) {
  const { mode } = useTheme();
  const dark = onBand || mode === 'dark';
  return (
    // The a11y props sit on a View: on web, Svg passes them to the DOM.
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 1024 1024">
        <Rect x={296.96} y={189.44} width={430.08} height={204.8} rx={61.44} fill={dark ? '#4F4F4F' : '#CFCFCD'} />
        <Rect x={245.76} y={276.48} width={532.48} height={204.8} rx={76.8} fill={dark ? '#B0B0AE' : '#8F8F8E'} />
        {dark ? (
          <Rect x={188.16} y={382.72} width={647.68} height={401.92} rx={88.32} fill="#1F1F23" stroke={onBand ? '#55555C' : '#2E2E33'} strokeWidth={onBand ? 12 : 7.68} />
        ) : (
          <Rect x={184.32} y={378.88} width={655.36} height={409.6} rx={92.16} fill="#151517" />
        )}
        <Rect x={286.72} y={614.4} width={450.56} height={71.68} rx={35.84} fill="#2C2C31" />
        <Rect x={286.72} y={614.4} width={296.96} height={71.68} rx={35.84} fill="#998EFF" />
      </Svg>
    </View>
  );
}
