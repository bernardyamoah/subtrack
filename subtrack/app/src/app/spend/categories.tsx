import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, TextInput, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, LinearTransition, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { CategoryIcon } from '@/components/category-icon';
import { Icon } from '@/components/icon';
import { PressCard } from '@/components/press-card';
import { Sheet, useSheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';
import { addCategory, categoryColors, categoryIcons, moveCategory, updateCategory, useCategories, useExpenses, type Category } from '@/data/spending';
import { useToday } from '@/data/today';
import { cedi } from '@/domain/money';
import { byCategory, inMonth, monthOf, SUBSCRIPTIONS, total } from '@/domain/spending';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';
import { haptic } from '@/lib/haptics';
import { Band, BandPage } from '@/screens/band';
import { group } from '@/screens/band-style';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

const ROW = 60;
// After a drop the list re-renders in its new order; rows glide to their new slots instead of snapping.
const settle = LinearTransition.duration(200).easing(Easing.bezier(0.23, 1, 0.32, 1));

/**
 * 35 Categories (E07): the month split across categories on the band, then every category with what went there this
 * month. Drag the grip to reorder (Subscriptions stays first: it fills itself), tap a row to rename it or change its
 * icon and colour, and add your own with New category.
 */
export default function Categories() {
  'use no memo';
  const q = useLocalSearchParams<{ create?: string; edit?: string }>();
  const { c } = useTheme();
  const today = useToday();
  useAmountsHidden();
  const categories = useCategories();
  const month = inMonth(useExpenses(), monthOf(today));
  const [editing, setEditing] = useState<Category | 'new' | null>(q.create ? 'new' : q.edit ? (categories.find((k) => k.id === q.edit) ?? null) : null);
  // Drag state, shared by every row so the others make room as one is dragged.
  const from = useSharedValue(-1);
  const dy = useSharedValue(0);
  const monthName = new Date(today + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
  const split = byCategory(month);
  const sum = total(month);
  // The band's bar: the three biggest, then the rest as one.
  const tones = [c.aViolet, c.aBandText, c.aBandText2, c.aBandFill];
  const parts = [...split.slice(0, 3).map((s) => ({ key: s.category, n: s.amount })), { key: 'rest', n: split.slice(3).reduce((n, s) => n + s.amount, 0) }].map((p, i) => ({ ...p, tone: tones[i] })).filter((p) => p.n > 0);

  const band = (
    <Band>
      <Text accessibilityRole="header" color={c.aBandText} style={{ fontFamily: fonts.body, fontSize: 32, lineHeight: 38, letterSpacing: -1 }}>
        Categories
      </Text>
      {sum > 0 && (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 4, height: 12 }}>
            {parts.map((p) => (
              <View key={p.key} style={{ flex: p.n, borderRadius: 4, backgroundColor: p.tone }} />
            ))}
          </View>
          <Text variant="caption" color={c.aBandText2}>
            {cedi(sum)} across {split.length} categor{split.length === 1 ? 'y' : 'ies'}
          </Text>
        </View>
      )}
    </Band>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.aCanvas }}>
      <BandPage band={band} gap={16}>
        <View style={group(c)}>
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
              amount={split.find((s) => s.category === k.id)?.amount ?? 0}
              monthName={monthName}
              onPress={() => setEditing(k)}
            />
          ))}
        </View>
        <PressCard onPress={() => setEditing('new')} accessibilityLabel="New category" fill="transparent" outline={c.aBorder} style={{ height: 52, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Icon ios="plus" android="add" size={18} color={c.aText} />
          <Text variant="body" color={c.aText}>
            New category
          </Text>
        </PressCard>
      </BandPage>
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

function Row({ k, index, count, from, dy, locked, n, amount, monthName, onPress }: { k: Category; index: number; count: number; from: SharedValue<number>; dy: SharedValue<number>; locked: boolean; n: number; amount: number; monthName: string; onPress: () => void }) {
  'use no memo';
  const { c } = useTheme();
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
    // Lifted: a step up to `aRaised` with a hairline edge (no shadows on Aave).
    if (f === index) return { transform: [{ translateY: dy.get() }, { scale: 1.02 }], zIndex: 10, borderRadius: radius.md, backgroundColor: c.aRaised, borderWidth: 1, borderColor: c.aHairline };
    // Rows between where it was and where it is now slide one slot to make room.
    const to = Math.max(1, Math.min(count - 1, Math.round(f + dy.get() / ROW)));
    const shift = f < index && to >= index ? -ROW : f > index && to <= index ? ROW : 0;
    return { transform: [{ translateY: withSpring(shift, { duration: 240, dampingRatio: 1 }) }], zIndex: 0 };
  });

  return (
    <Animated.View layout={settle} style={[{ height: ROW, backgroundColor: c.aSurface, borderTopWidth: index ? 1 : 0, borderTopColor: c.aHairline }, style]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${k.label}${n ? `, ${cedi(amount)}, ${n} in ${monthName}` : ''}. Edit`}
        style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, backgroundColor: pressed ? c.aFill : 'transparent' })}>
        <CategoryIcon category={k} size={36} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" color={c.aText} numberOfLines={1}>
            {k.label}
          </Text>
          {n > 0 && (
            <Text variant="caption" color={c.aText3} style={{ fontSize: 12, lineHeight: 16 }}>
              {n} in {monthName}
            </Text>
          )}
        </View>
        {amount > 0 && (
          <Text variant="body" color={c.aText}>
            {cedi(amount)}
          </Text>
        )}
        <GestureDetector gesture={grip}>
          <View accessibilityLabel={locked ? 'Always first' : `Drag to reorder ${k.label}`} style={{ width: 48, height: ROW, alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios={locked ? 'lock' : 'line.3.horizontal'} android={locked ? 'lock' : 'drag_indicator'} size={18} color={c.aText3} />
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
          placeholderTextColor={c.aText3}
          cursorColor={c.aViolet}
          selectionColor={c.aViolet}
          maxLength={24}
          enterKeyHint="done"
          onSubmitEditing={save}
          accessibilityLabel="Category name"
          style={{ flex: 1, height: 52, paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: c.aSurface, borderWidth: 1, borderColor: c.aHairline, fontFamily: fonts.body, fontSize: 17, color: c.aText }}
        />
      </View>
      <View style={{ gap: 8 }}>
        <Text variant="caption" color={c.aText2}>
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
                  style={{ flex: 1, height: 48, borderRadius: radius.tile, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.aInk : c.aFill }}>
                  <Icon ios={i.ios as never} android={i.android as never} size={20} color={on ? c.aOnInk : c.aText} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <View style={{ gap: 8 }}>
        <Text variant="caption" color={c.aText2}>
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
                style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: on ? c.aText : 'transparent' }}>
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: k, borderWidth: 1, borderColor: c.aHairline }} />
              </Pressable>
            );
          })}
        </View>
      </View>
      <Button tone="aInk" label={category ? 'Save' : 'Add category'} onPress={save} disabled={!ok} />
    </View>
  );
}
