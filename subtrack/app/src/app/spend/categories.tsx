import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, LinearTransition, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { CategoryIcon } from '@/components/category-icon';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Sheet, useSheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { addCategory, categoryColors, categoryIcons, moveCategory, updateCategory, useCategories, useExpenses, type Category } from '@/data/spending';
import { useToday } from '@/data/today';
import { inMonth, monthOf, SUBSCRIPTIONS } from '@/domain/spending';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { fonts, layout, radius, space } from '@/theme/tokens';

const ROW = 52;
// After a drop the list re-renders in its new order; rows glide to their new slots instead of snapping.
const settle = LinearTransition.duration(200).easing(Easing.bezier(0.23, 1, 0.32, 1));

/**
 * 35 Categories (K52): drag the grip to reorder (Subscriptions stays first: it fills itself), tap
 * a row to rename it or change its icon and colour, and add your own with the + in the header.
 */
export default function Categories() {
  const q = useLocalSearchParams<{ create?: string; edit?: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const today = useToday();
  const categories = useCategories();
  const month = inMonth(useExpenses(), monthOf(today));
  const [editing, setEditing] = useState<Category | 'new' | null>(q.create ? 'new' : q.edit ? (categories.find((k) => k.id === q.edit) ?? null) : null);
  // Drag state, shared by every row so the others make room as one is dragged.
  const from = useSharedValue(-1);
  const dy = useSharedValue(0);
  const monthName = new Date(today + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView contentContainerStyle={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 12, paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 40, gap: space.section }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
          <Text variant="heading" accessibilityRole="header">
            Categories
          </Text>
          <IconButton ios="plus" android="add" label="New category" onPress={() => setEditing('new')} />
        </View>
        <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
          {categories.map((k, i) => (
            <Row
              key={k.id}
              k={k}
              index={i}
              count={categories.length}
              from={from}
              dy={dy}
              locked={k.id === SUBSCRIPTIONS}
              n={month.filter((e) => e.category === k.id).length}
              monthName={monthName}
              onPress={() => setEditing(k)}
            />
          ))}
        </View>
      </ScrollView>
      <Modal visible={editing !== null} transparent animationType="none" onRequestClose={() => setEditing(null)} statusBarTranslucent>
        {editing !== null && (
          <Sheet onDismiss={() => setEditing(null)}>
            <Editor category={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />
          </Sheet>
        )}
      </Modal>
    </View>
  );
}

function Row({ k, index, count, from, dy, locked, n, monthName, onPress }: { k: Category; index: number; count: number; from: SharedValue<number>; dy: SharedValue<number>; locked: boolean; n: number; monthName: string; onPress: () => void }) {
  const { c, mode } = useTheme();
  const drop = (a: number, b: number) => {
    haptic.press();
    moveCategory(a, b);
  };
  const grip = Gesture.Pan()
    .runOnJS(GESTURE_JS)
    .enabled(!locked)
    .onStart(() => {
      'worklet';
      from.set(index);
      dy.set(0);
      toJS(haptic.select);
    })
    .onUpdate((e) => {
      'worklet';
      dy.set(e.translationY);
    })
    .onEnd(() => {
      'worklet';
      const to = Math.max(1, Math.min(count - 1, Math.round(index + dy.get() / ROW)));
      // The list re-renders in the new order, so the row is already in its slot.
      from.set(-1);
      dy.set(0);
      if (to !== index) toJS(drop, index, to);
    });

  const style = useAnimatedStyle(() => {
    const f = from.get();
    if (f < 0) return { transform: [{ translateY: 0 }], zIndex: 0 };
    if (f === index) return { transform: [{ translateY: dy.get() }, { scale: 1.02 }], zIndex: 10, borderRadius: radius.md, boxShadow: c.floatShadow === 'none' ? undefined : c.floatShadow, borderWidth: mode === 'dark' ? 1 : 0, borderColor: c.hairline };
    // Rows between where it was and where it is now slide one slot to make room.
    const to = Math.max(1, Math.min(count - 1, Math.round(f + dy.get() / ROW)));
    const shift = f < index && to >= index ? -ROW : f > index && to <= index ? ROW : 0;
    return { transform: [{ translateY: withSpring(shift, { duration: 240, dampingRatio: 1 }) }], zIndex: 0 };
  });

  return (
    <Animated.View layout={settle} style={[{ height: ROW, backgroundColor: c.surface, borderTopWidth: index ? 1 : 0, borderTopColor: c.hairline }, style]}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${k.label}, ${n} in ${monthName}. Edit`} style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, backgroundColor: pressed ? c.fill : 'transparent' })}>
        <CategoryIcon category={k} size={36} />
        <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>
          {k.label}
        </Text>
        {n > 0 && (
          <Text variant="caption" soft>
            {n} in {monthName}
          </Text>
        )}
        <GestureDetector gesture={grip}>
          <View accessibilityLabel={locked ? 'Always first' : `Drag to reorder ${k.label}`} style={{ width: 48, height: ROW, alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios={locked ? 'lock' : 'line.3.horizontal'} android={locked ? 'lock' : 'drag_indicator'} size={18} color={c.inkSoft} />
          </View>
        </GestureDetector>
      </Pressable>
    </Animated.View>
  );
}

/** 35b New or edit: a name, one of twelve icons, one of eight colours. */
function Editor({ category, onDone }: { category?: Category; onDone: () => void }) {
  const { c } = useTheme();
  const { close } = useSheet();
  const [label, setLabel] = useState(category?.label ?? '');
  const [icon, setIcon] = useState(category ? { ios: category.ios, android: category.android } : categoryIcons[0]);
  const [color, setColor] = useState(category?.color ?? categoryColors[2]);
  const icons = category && !categoryIcons.some((i) => i.android === category.android) ? [{ ios: category.ios, android: category.android }, ...categoryIcons.slice(0, 11)] : categoryIcons;
  const ok = label.trim().length > 0;

  const save = () => {
    if (!ok) return;
    if (category) updateCategory(category.id, { label: label.trim(), ...icon, color });
    else addCategory({ label: label.trim(), ...icon, color });
    close(onDone);
  };

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <CategoryIcon category={{ color, ...icon }} size={56} />
        <TextInput
          autoFocus={!category}
          value={label}
          onChangeText={setLabel}
          placeholder="School fees"
          placeholderTextColor={c.inkSoft}
          maxLength={24}
          enterKeyHint="done"
          onSubmitEditing={save}
          accessibilityLabel="Category name"
          style={{ flex: 1, height: 52, paddingHorizontal: 16, borderRadius: radius.md, backgroundColor: c.surface, borderWidth: 1, borderColor: c.hairline, fontFamily: fonts.body, fontSize: 17, color: c.ink }}
        />
      </View>
      <View style={{ gap: 8 }}>
        <Text variant="caption" soft>
          Icon
        </Text>
        {[0, 1].map((r) => (
          <View key={r} style={{ flexDirection: 'row', gap: 8 }}>
            {icons.slice(r * 6, r * 6 + 6).map((i) => {
              const on = i.android === icon.android;
              return (
                <Pressable
                  key={i.android}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={i.android.replace(/_/g, ' ')}
                  onPress={() => {
                    haptic.select();
                    setIcon(i);
                  }}
                  style={{ flex: 1, height: 48, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.ink : c.fill }}>
                  <Icon ios={i.ios as never} android={i.android as never} size={20} color={on ? c.canvas : c.ink} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <View style={{ gap: 8 }}>
        <Text variant="caption" soft>
          Colour
        </Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {categoryColors.map((k) => {
            const on = k === color;
            return (
              <Pressable
                key={k}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`Colour ${k}`}
                onPress={() => {
                  haptic.select();
                  setColor(k);
                }}
                hitSlop={4}
                style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: on ? c.ink : 'transparent' }}>
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: k, borderWidth: 1, borderColor: c.logoLine }} />
              </Pressable>
            );
          })}
        </View>
      </View>
      <Button label={category ? 'Save' : 'Add category'} onPress={save} disabled={!ok} />
    </View>
  );
}
