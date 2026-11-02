import { useEffect, useRef, type ReactNode } from 'react';
import { Modal, View } from 'react-native';

import { PressCard } from '@/components/press-card';
import { Sheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { accent, border, radius } from '@/theme/tokens';

export type Change = { label: string; from?: string; to: string };

/**
 * Confirm before a save or a delete, as a bottom drawer: it rises from the bottom
 * (where the thumb already is), with the choice at thumb height. Cancel and confirm
 * both slide it away first, then act. Drag down or tap the scrim to cancel.
 */
export function Dialog({
  open,
  title,
  body,
  changes,
  confirmLabel,
  destructive,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  body?: string;
  changes?: Change[];
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}) {
  const { c } = useTheme();
  const closeRef = useRef<((then?: () => void) => void) | null>(null);
  // A destructive question gets a warning tap as it appears, so it's felt as well as seen.
  useEffect(() => {
    if (open && destructive) haptic.warn();
  }, [open, destructive]);
  const leave = (then: () => void) => (closeRef.current ? closeRef.current(then) : then());

  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={() => leave(onCancel)} statusBarTranslucent>
      {open && (
        <Sheet
          title={title}
          closeRef={closeRef}
          onDismiss={onCancel}
          footer={
            <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
              <View style={{ flex: 1 }}>
                <PressCard onPress={() => leave(onCancel)} accessibilityLabel="Cancel" style={{ height: 54, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', boxShadow: 'none', borderWidth: border.soft }}>
                  <Text variant="name">{destructive ? 'Keep' : 'Not yet'}</Text>
                </PressCard>
              </View>
              <View style={{ flex: 1 }}>
                <PressCard
                  onPress={() => leave(onConfirm)}
                  fill={destructive ? accent.tomato : accent.sun}
                  outline={accent.lineOnAccent}
                  shadow={accent.lineOnAccent}
                  accessibilityLabel={confirmLabel}
                  style={{ height: 54, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' }}>
                  <Text variant="name" color={destructive ? '#FFFFFF' : accent.onAccent}>
                    {confirmLabel}
                  </Text>
                </PressCard>
              </View>
            </View>
          }>
          {body && (
            <Text variant="body" soft style={{ textAlign: 'center' }}>
              {body}
            </Text>
          )}
          {children}
          {changes && changes.length > 0 && (
            <View style={{ borderRadius: radius.sm, backgroundColor: c.surface, borderWidth: border.soft, borderColor: c.line, overflow: 'hidden' }}>
              {changes.map((ch, i) => (
                <View key={ch.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.inkFaint }}>
                  <Text variant="label" soft style={{ width: 82 }}>
                    {ch.label}
                  </Text>
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                    {ch.from !== undefined && (
                      <>
                        <Text variant="detail" soft style={{ textDecorationLine: 'line-through' }}>
                          {ch.from}
                        </Text>
                        <Text variant="detail" soft>
                          →
                        </Text>
                      </>
                    )}
                    <Text variant="name" style={{ fontSize: 14 }}>
                      {ch.to}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </Sheet>
      )}
    </Modal>
  );
}
