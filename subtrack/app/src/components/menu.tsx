import { useRef } from 'react';
import { Modal, Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Sheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

export type MenuItem = { label: string; ios: string; android: string; onPress: () => void; destructive?: boolean };

/**
 * More-options as a bottom action drawer (the K20 Add sheet's look): rows of a 40 px `fill` glyph tile and a
 * label at thumb height, no group box, `fill` when pressed; a destructive one in `danger`, last. Choosing slides the drawer away, then acts (often opening
 * a confirm drawer, so the two never overlap).
 */
export function Menu({ open, onClose, items, title }: { open: boolean; onClose: () => void; items: MenuItem[]; title?: string }) {
  const { c } = useTheme();
  const closeRef = useRef<((then?: () => void) => void) | null>(null);
  const pick = (it: MenuItem) => {
    haptic.press();
    const go = () => {
      onClose();
      it.onPress();
    };
    if (closeRef.current) closeRef.current(go);
    else go();
  };

  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {open && (
        <Sheet title={title} closeRef={closeRef} onDismiss={onClose}>
          <View accessibilityRole="menu" style={{ gap: 4, marginHorizontal: -8 }}>
            {items.map((it) => {
              const color = it.destructive ? c.aDanger : c.aText;
              return (
                <Pressable
                  key={it.label}
                  accessibilityRole="menuitem"
                  accessibilityLabel={it.label}
                  onPress={() => pick(it)}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingHorizontal: 8, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: pressed ? c.aFill : 'transparent' })}>
                  <View style={{ width: 40, height: 40, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: it.destructive ? c.aDangerSoft : c.aFill, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon ios={it.ios as never} android={it.android as never} size={20} color={color} />
                  </View>
                  <Text variant="body" color={color}>
                    {it.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Sheet>
      )}
    </Modal>
  );
}
