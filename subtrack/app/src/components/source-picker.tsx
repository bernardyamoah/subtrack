import { Modal, Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Sheet, useSheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { sourceLabels } from '@/data/brands';
import type { Expense } from '@/data/spending';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

type Source = Expense['source'];
const options: { id: Source; label: string }[] = [{ id: 'cash', label: 'Cash' }, ...Object.entries(sourceLabels).map(([id, label]) => ({ id: id as Source, label }))];

function List({ value, onPick, onClose }: { value: Source; onPick: (s: Source) => void; onClose: () => void }) {
  const { c } = useTheme();
  const { close } = useSheet();
  return (
    <View style={{ backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: c.aHairline, overflow: 'hidden' }}>
      {options.map((o, i) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => {
              haptic.select();
              close(() => {
                onClose();
                onPick(o.id);
              });
            }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingVertical: 14, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: c.aHairline, backgroundColor: pressed ? c.aFill : 'transparent' })}>
            <Text variant="body" style={{ flex: 1 }}>
              {o.label}
            </Text>
            {on && (
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: c.aInk, alignItems: 'center', justifyContent: 'center' }}>
                <Icon ios="checkmark" android="check" size={14} color={c.aOnInk} />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** What paid for it: cash, or one of the wallets and cards the app reads. */
export function SourcePicker({ open, value, onPick, onClose }: { open: boolean; value: Source; onPick: (s: Source) => void; onClose: () => void }) {
  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {open && (
        <Sheet title="Paid from" onDismiss={onClose}>
          <List value={value} onPick={onPick} onClose={onClose} />
        </Sheet>
      )}
    </Modal>
  );
}
