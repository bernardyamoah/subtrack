/**
 * The text of a payment message or receipt. While amounts are hidden it shows •••• in the same place
 * and reveals on a tap (or press and hold); it hides again when amounts are hidden next time.
 */
import { useState, type ComponentProps } from 'react';
import { Pressable } from 'react-native';

import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';

export function MessageText({ children, ...props }: Omit<ComponentProps<typeof Text>, 'children'> & { children: string }) {
  const hidden = useAmountsHidden();
  const [shown, setShown] = useState(false);
  const [was, setWas] = useState(hidden);
  if (was !== hidden) {
    setWas(hidden);
    setShown(false);
  }
  if (!hidden || shown)
    return (
      <Text selectable {...props}>
        {children}
      </Text>
    );
  return (
    <Pressable onPress={() => setShown(true)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Message hidden. Show it">
      <Text {...props}>••••</Text>
    </Pressable>
  );
}
