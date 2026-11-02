import { router } from 'expo-router';
import { Modal, Pressable, View } from 'react-native';

import { CategoryIcon } from '@/components/category-icon';
import { Icon } from '@/components/icon';
import { Sheet, useSheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { useCategories } from '@/data/spending';
import { SUBSCRIPTIONS } from '@/domain/spending';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { accent, border, radius } from '@/theme/tokens';

function Grid({ value, onPick, onClose }: { value: string; onPick: (id: string) => void; onClose: () => void }) {
  const { c } = useTheme();
  const { close: slide } = useSheet();
  // Slide away, then hide the modal and do the thing.
  const close = (then: () => void) => slide(() => {
    onClose();
    then();
  });
  // Subscriptions fill themselves from your plans, so they aren't picked by hand.
  const cats = useCategories().filter((k) => k.id !== SUBSCRIPTIONS);
  const tiles = [...cats.map((k) => ({ ...k, isNew: false })), { id: 'new', label: 'New category', color: c.paper2, ios: 'plus', android: 'add', isNew: true }];
  const rows = Array.from({ length: Math.ceil(tiles.length / 3) }, (_, r) => tiles.slice(r * 3, r * 3 + 3));
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: -6 }}>
        <Pressable accessibilityRole="button" hitSlop={10} onPress={() => close(() => router.push('/spend/categories'))}>
          <Text variant="label" style={{ fontSize: 14, textDecorationLine: 'underline' }}>
            Edit categories
          </Text>
        </Pressable>
      </View>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: 10 }}>
          {row.map((k) => {
            const on = k.id === value;
            return (
              <Pressable
                key={k.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={k.label}
                onPress={() => {
                  haptic.select();
                  if (k.isNew) close(() => router.push({ pathname: '/spend/categories', params: { create: '1' } }));
                  else close(() => onPick(k.id));
                }}
                style={({ pressed }) => ({
                  flex: 1,
                  height: 84,
                  gap: 8,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: radius.md,
                  backgroundColor: on ? c.solid : pressed ? c.paper2 : k.isNew ? 'transparent' : c.surface,
                  borderWidth: on ? border.width : border.soft,
                  borderColor: c.line,
                })}>
                {k.isNew ? (
                  <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: c.paper2, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon ios="plus" android="add" size={18} color={c.ink} />
                  </View>
                ) : (
                  <CategoryIcon category={k} size={34} />
                )}
                <Text variant="label" color={on ? accent.sun : c.ink} numberOfLines={1} style={{ paddingHorizontal: 4 }}>
                  {k.label}
                </Text>
              </Pressable>
            );
          })}
          {row.length < 3 && Array.from({ length: 3 - row.length }, (_, i) => <View key={`f${i}`} style={{ flex: 1 }} />)}
        </View>
      ))}
    </View>
  );
}

/** 31b: every category as a tile; picking one closes the sheet. Edit and New open 35. */
export function CategoryPicker({ open, value, onPick, onClose }: { open: boolean; value: string; onPick: (id: string) => void; onClose: () => void }) {
  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {open && (
        <Sheet title="Category" onDismiss={onClose}>
          <Grid value={value} onPick={onPick} onClose={onClose} />
        </Sheet>
      )}
    </Modal>
  );
}
