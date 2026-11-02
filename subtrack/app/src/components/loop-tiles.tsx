import { router, type Href } from 'expo-router';
import { useRef } from 'react';
import { FlatList, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { Icon } from '@/components/icon';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { accent, border, radius, space } from '@/theme/tokens';

export type Tile = { label: string; ios: string; android: string; bg: string; href: Href; badge?: number };

const W = 76; // tile width: four and a bit fit a phone, so the next one peeks in and says "there's more"
const GAP = 10;
const STEP = W + GAP;
const LOOPS = 60; // copies of the set; we start in the middle and quietly re-centre near the ends

/**
 * Home quick actions as an endless sideways strip. The set repeats; when a scroll
 * settles near either end it jumps (unanimated) to the same tile in the middle copy,
 * which looks identical, so it never runs out. Bleeds to the screen edges.
 */
export function LoopTiles({ tiles }: { tiles: Tile[] }) {
  const ref = useRef<FlatList<number>>(null);
  const placed = useRef(false);
  const n = tiles.length;
  const data = Array.from({ length: n * LOOPS }, (_, i) => i);
  const middle = n * Math.floor(LOOPS / 2);

  const recentre = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round((e.nativeEvent.contentOffset.x + space.gutter) / STEP);
    if (i > n * 5 && i < n * (LOOPS - 6)) return;
    const same = middle + (((i % n) + n) % n);
    ref.current?.scrollToOffset({ offset: same * STEP - space.gutter + (e.nativeEvent.contentOffset.x + space.gutter - i * STEP), animated: false });
  };

  return (
    <FlatList
      ref={ref}
      horizontal
      data={data}
      keyExtractor={(i) => String(i)}
      showsHorizontalScrollIndicator={false}
      // Start on the middle copy, lined up with the page margin, so the loop's last tile peeks in on the left.
      // (Set after layout: web ignores contentOffset.)
      onLayout={() => {
        if (placed.current) return;
        placed.current = true;
        ref.current?.scrollToOffset({ offset: middle * STEP - space.gutter, animated: false });
      }}
      getItemLayout={(_, i) => ({ length: STEP, offset: STEP * i, index: i })}
      initialNumToRender={12}
      windowSize={5}
      decelerationRate="fast"
      // Snap to the page margin on phones; web's CSS scroll-snap can't offset by the margin, so it scrolls freely.
      snapToOffsets={process.env.EXPO_OS === 'web' ? undefined : data.map((i) => i * STEP - space.gutter)}
      onMomentumScrollEnd={recentre}
      onScrollEndDrag={recentre}
      style={{ marginHorizontal: -space.gutter, flexGrow: 0 }}
      contentContainerStyle={{ paddingVertical: 4 }}
      accessibilityLabel="Quick actions"
      renderItem={({ item }) => {
        const t = tiles[item % n];
        return (
          <View style={{ width: W, marginRight: GAP }}>
            <PressCard
              onPress={() => router.push(t.href)}
              shadow="transparent"
              accessibilityLabel={t.badge ? `${t.label}, ${t.badge} waiting` : t.label}
              style={{ height: 80, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              {/* Quiet tiles, coloured chip: the month total above stays the one loud block. */}
              <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: t.bg, borderWidth: border.width, borderColor: accent.lineOnAccent, alignItems: 'center', justifyContent: 'center' }}>
                <Icon ios={t.ios as never} android={t.android as never} size={18} color={accent.onAccent} />
              </View>
              <Text variant="label" style={{ fontSize: 11 }} numberOfLines={1}>
                {t.label}
              </Text>
              {t.badge ? (
                <View
                  style={{
                    position: 'absolute',
                    top: 6,
                    right: 6,
                    minWidth: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: accent.tomato,
                    borderWidth: border.width,
                    borderColor: accent.lineOnAccent,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Text variant="label" color="#FFFFFF" style={{ fontSize: 11 }}>
                    {t.badge}
                  </Text>
                </View>
              ) : null}
            </PressCard>
          </View>
        );
      }}
    />
  );
}
