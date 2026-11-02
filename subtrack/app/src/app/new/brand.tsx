import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { ChipRow } from '@/components/chip-row';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { brands } from '@/data/brands';
import { isTracked } from '@/data/store';
import { useTheme } from '@/theme/theme';
import { accent, border, elevation, fonts, space } from '@/theme/tokens';
import { goBack } from '@/navigation/go-back';
import { haptic } from '@/lib/haptics';

// Browse by kind of service; "Africa & local" holds the regional ones so nothing is Ghana-only.
const filters: { id: string; label: string; match: (b: (typeof brands)[number]) => boolean }[] = [
  { id: 'popular', label: 'Popular', match: (b) => !!b.popular },
  { id: 'streaming', label: 'Streaming', match: (b) => b.category === 'streaming' && b.group !== 'gaming-social' },
  { id: 'music', label: 'Music', match: (b) => b.category === 'music' },
  { id: 'work', label: 'Work & AI', match: (b) => b.category === 'ai-work' },
  { id: 'cloud', label: 'Cloud', match: (b) => b.category === 'cloud' },
  { id: 'health', label: 'Health & life', match: (b) => b.category === 'health' },
  { id: 'bills', label: 'Bills & data', match: (b) => b.category === 'internet' },
  { id: 'social', label: 'Gaming & social', match: (b) => b.group === 'gaming-social' },
  { id: 'local', label: 'Africa & local', match: (b) => !!b.local },
];

/** 16 Manual add · pick a brand (step 1 of 2). Any service works: unlisted ones are typed in by name. */
export default function PickBrand() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState('popular');

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const f = filters.find((x) => x.id === filter)!;
    return q ? brands.filter((b) => b.name.toLowerCase().includes(q)) : brands.filter(f.match);
  }, [query, filter]);

  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: space.gutter, paddingBottom: 140, gap: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <IconButton ios="xmark" android="close" label="Close" onPress={() => goBack()} />
          <Text variant="label" soft>
            Step 1 of 2
          </Text>
        </View>
        <Text variant="title">What do you pay for?</Text>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, height: 52, borderRadius: 999, backgroundColor: c.surface, borderWidth: border.width, borderColor: c.line, boxShadow: `0 3px 0 ${c.shadow}` }}>
          <Icon ios="magnifyingglass" android="search" size={20} color={c.ink} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={`Search ${brands.length} services`}
            placeholderTextColor={c.inkSoft}
            accessibilityLabel="Search services"
            autoCapitalize="none"
            autoCorrect={false}
            enterKeyHint="search"
            style={{ flex: 1, fontFamily: fonts.bodySemi, fontSize: 16, color: c.ink }}
          />
        </View>

        {query ? (
          <Text variant="label">{`${list.length} match${list.length === 1 ? '' : 'es'}`}</Text>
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
                  style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: on ? c.solid : c.surface, borderWidth: on ? border.width : border.soft, borderColor: c.line }}>
                  <Text variant="label" color={on ? accent.sun : c.ink} style={{ fontSize: 14 }}>
                    {f.id === 'popular' ? 'Popular worldwide' : f.label}
                  </Text>
                </Pressable>
              );
            })}
          </ChipRow>
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 }}>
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
                style={{ width: '25%', alignItems: 'center', gap: 6 }}>
                <View style={{ boxShadow: on ? `0 ${elevation.offset}px 0 ${c.shadow}` : undefined, borderRadius: 18 }}>
                  <BrandIcon slug={b.slug} size={64} />
                </View>
                {on && (
                  <View
                    style={{
                      position: 'absolute',
                      top: -4,
                      right: 6,
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      backgroundColor: accent.sun,
                      borderWidth: border.width,
                      borderColor: accent.lineOnAccent,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <Icon ios="checkmark" android="check" size={14} color={accent.onAccent} />
                  </View>
                )}
                <Text variant="label" numberOfLines={1} style={{ textAlign: 'center', paddingHorizontal: 2 }}>
                  {b.name}
                </Text>
                {tracked && (
                  <Text variant="label" soft style={{ fontSize: 10, marginTop: -4 }}>
                    tracked
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 24 }}>
        <Button
          label={selected ? 'Next: price & date' : query ? `Add “${query.trim()}”` : 'Pick a service'}
          onPress={() => (selected || query.trim() ? router.push({ pathname: '/new/details', params: { ...(selected ? { brand: selected } : { name: query.trim() }), ...(next ? { next } : {}) } }) : undefined)}
        />
      </View>
    </View>
  );
}
