import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

/**
 * Draws a fixed-width child (a 360 wide receipt) at `scale`, taking only the scaled room in the layout. The child
 * keeps its own size, so text and rules lay out exactly as they do at full size. `onHeight` reports the child's
 * unscaled height.
 */
export function Scaled({ width, scale, children, onHeight }: { width: number; scale: number; children: ReactNode; onHeight?: (h: number) => void }) {
  const [h, setH] = useState(0);
  return (
    <View style={{ width: width * scale, height: h * scale }}>
      <View
        onLayout={(e) => {
          const next = e.nativeEvent.layout.height;
          setH(next);
          onHeight?.(next);
        }}
        style={{ position: 'absolute', top: 0, left: 0, width, transformOrigin: 'top left', transform: [{ scale }] }}>
        {children}
      </View>
    </View>
  );
}
