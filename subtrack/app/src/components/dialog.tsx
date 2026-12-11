import { useEffect, useRef, type ReactNode } from 'react';
import { Modal, View } from 'react-native';

import { Button } from '@/components/button';
import { Sheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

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
                <Button tone="secondary" label={destructive ? 'Keep' : 'Not yet'} onPress={() => leave(onCancel)} />
              </View>
              <View style={{ flex: 1 }}>
                {/* Inside a sheet the main action is sun; a destructive one is the danger button. */}
                <Button tone={destructive ? 'danger' : 'accent'} label={confirmLabel} onPress={() => leave(onConfirm)} />
              </View>
            </View>
          }>
          {body && (
            <Text variant="bodyRegular" soft style={{ textAlign: 'center' }}>
              {body}
            </Text>
          )}
          {children}
          {changes && changes.length > 0 && (
            <View style={{ borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: c.aFill, overflow: 'hidden' }}>
              {changes.map((ch, i) => (
                <View key={ch.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.aHairline }}>
                  <Text variant="caption" soft style={{ width: 82 }}>
                    {ch.label}
                  </Text>
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                    {ch.from !== undefined && (
                      <>
                        <Text variant="caption" soft style={{ textDecorationLine: 'line-through' }}>
                          {ch.from}
                        </Text>
                        <Text variant="caption" soft>
                          →
                        </Text>
                      </>
                    )}
                    <Text variant="body">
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
