import { useRef } from 'react';
import { Modal, Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Sheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { accent, border, radius } from '@/theme/tokens';

export type MenuItem = { label: string; ios: string; android: string; onPress: () => void; destructive?: boolean };

/**
 * More-options as a bottom action drawer: big rows at thumb height, the destructive
 * one last and set apart. Choosing slides the drawer away, then acts (often opening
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
          <View accessibilityRole="menu" style={{ borderRadius: radius.md, backgroundColor: c.surface, borderWidth: border.width, borderColor: c.line, overflow: 'hidden' }}>
            {items.map((it, i) => {
              const color = it.destructive ? accent.tomato : c.ink;
              return (
                <Pressable
                  key={it.label}
                  accessibilityRole="menuitem"
                  accessibilityLabel={it.label}
                  onPress={() => pick(it)}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 14,
                    minHeight: 56,
                    paddingHorizontal: 16,
                    borderTopWidth: i ? (it.destructive ? border.width : 1) : 0,
                    borderTopColor: it.destructive ? c.line : c.inkFaint,
                    backgroundColor: pressed ? c.paper2 : 'transparent',
                  })}>
                  <Icon ios={it.ios as never} android={it.android as never} size={22} color={color} />
                  <Text variant="name" color={color} style={{ fontSize: 16 }}>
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
