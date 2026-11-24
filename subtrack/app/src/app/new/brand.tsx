import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { ChipRow } from '@/components/chip-row';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { brands } from '@/data/brands';
import { isTracked } from '@/data/store';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { fonts, layout, motion, radius, space } from '@/theme/tokens';

// Browse by kind of service; "Africa and local" holds the regional ones so nothing is Ghana-only.
const filters: { id: string; label: string; match: (b: (typeof brands)[number]) => boolean }[] = [
  { id: 'popular', label: 'Popular', match: (b) => !!b.popular },
  { id: 'streaming', label: 'Streaming', match: (b) => b.category === 'streaming' && b.group !== 'gaming-social' },
  { id: 'music', label: 'Music', match: (b) => b.category === 'music' },
  { id: 'work', label: 'Work and AI', match: (b) => b.category === 'ai-work' },
  { id: 'cloud', label: 'Cloud', match: (b) => b.category === 'cloud' },
  { id: 'health', label: 'Health and life', match: (b) => b.category === 'health' },
  { id: 'bills', label: 'Bills and data', match: (b) => b.category === 'internet' },
  { id: 'social', label: 'Gaming and social', match: (b) => b.group === 'gaming-social' },
  { id: 'local', label: 'Africa and local', match: (b) => !!b.local },
];

/** K21 Manual add · pick a service. Any service works: unlisted ones are typed in by name. */
export default function PickBrand() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState('popular');
  const [focused, setFocused] = useState(false);
  // Four tiles a row, 8 apart, inside the 20 gutters (the page stops growing at layout.maxWidth).
  const { width } = useWindowDimensions();
  const tile = Math.floor((Math.min(width, layout.maxWidth) - space.gutter * 2 - 8 * 3) / 4);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const f = filters.find((x) => x.id === filter)!;
    return q ? brands.filter((b) => b.name.toLowerCase().includes(q)) : brands.filter(f.match);
  }, [query, filter]);

  const typed = query.trim();
  const ready = !!selected || !!typed;

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: space.gutter, paddingBottom: 140, gap: 20 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', minHeight: 48 }}>
          <Text variant="heading" accessibilityRole="header">
            Pick a service
          </Text>
          <View style={{ position: 'absolute', right: 0 }}>
            <IconButton ios="xmark" android="close" label="Close" onPress={() => goBack()} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, height: 52, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: c.surface, borderWidth: 1, borderColor: focused ? c.ink : c.hairline }}>
          <Icon ios="magnifyingglass" android="search" size={20} color={c.inkSoft} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Search services"
            placeholderTextColor={c.inkFaint}
            accessibilityLabel="Search services"
            autoCapitalize="none"
            autoCorrect={false}
            enterKeyHint="search"
            style={{ flex: 1, fontFamily: fonts.body, fontSize: 15, color: c.ink }}
          />
        </View>

        {query ? (
          <Text variant="caption" soft style={{ paddingHorizontal: 4 }}>{`${list.length} match${list.length === 1 ? '' : 'es'}`}</Text>
        ) : (
          <ChipRow>
            {filters.map((f) => {
              const on = f.id === filter;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => {
                    haptic.select();
                    setFilter(f.id);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  hitSlop={{ top: 10, bottom: 10 }}
                  style={{ height: 32, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: on ? c.ink : c.fill }}>
                  <Text variant="label" color={on ? c.canvas : c.ink}>
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </ChipRow>
        )}
        {/* A new filter or query swaps the whole grid: a 150ms crossfade instead of a teleport. */}
        <Animated.View key={query || filter} entering={FadeIn.duration(motion.fast)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {list.map((b) => {
            const on = selected === b.slug;
            const tracked = isTracked(b.slug);
            return (
              <Pressable
                key={b.slug}
                onPress={() => {
                  haptic.select();
                  setSelected(b.slug);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${b.name}${tracked ? ', already tracked' : ''}`}
                style={({ pressed }) => ({
                  width: tile,
                  height: tile * 1.1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  paddingHorizontal: 4,
                  borderRadius: radius.lg,
                  borderCurve: 'continuous',
                  backgroundColor: pressed ? c.fill : c.surface,
                  borderWidth: 1.5,
                  borderColor: on ? c.ink : 'transparent',
                })}>
                <BrandIcon slug={b.slug} size={40} />
                <Text variant="caption" numberOfLines={1} style={{ textAlign: 'center' }}>
                  {b.name}
                </Text>
                {tracked && (
                  <Text variant="micro" soft style={{ marginTop: -6 }}>
                    Tracked
                  </Text>
                )}
              </Pressable>
            );
          })}
        </Animated.View>
      </ScrollView>
      <View style={{ position: 'absolute', left: space.gutter, right: space.gutter, bottom: insets.bottom + 24 }}>
        <Button
          label={selected ? 'Next' : typed ? `Add “${typed}”` : 'Next'}
          disabled={!ready}
          onPress={() => (ready ? router.push({ pathname: '/new/details', params: { ...(selected ? { brand: selected } : { name: typed }), ...(next ? { next } : {}) } }) : undefined)}
        />
      </View>
    </View>
  );
}
