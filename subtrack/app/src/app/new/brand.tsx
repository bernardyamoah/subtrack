import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, Text as RNText, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { ARow, AHeading } from '@/components/aave';
import { Button } from '@/components/button';
import { ChipRow } from '@/components/chip-row';
import { Icon } from '@/components/icon';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { categoryLabels } from '@/data/categories';
import { brandAliases, brands, categoryWords } from '@/data/brands';
import { isTracked } from '@/data/store';
import { asName, searchServices, type Hit } from '@/domain/service-search';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { fonts, layout, motion, radius, space } from '@/theme/tokens';
import { BarIcon, Group, Pill, Pinned } from '@/screens/band';

type Brand = (typeof brands)[number];

// Browse by kind of service; "Africa and local" holds the regional ones so nothing is Ghana-only.
const filters: { id: string; label: string; match: (b: Brand) => boolean }[] = [
  { id: 'popular', label: 'Popular', match: (b) => !!b.popular },
  { id: 'streaming', label: 'Streaming', match: (b) => b.category === 'streaming' && b.group !== 'gaming-social' },
  { id: 'music', label: 'Music', match: (b) => b.category === 'music' },
  { id: 'work', label: 'AI and work', match: (b) => b.category === 'ai-work' },
  { id: 'cloud', label: 'Cloud', match: (b) => b.category === 'cloud' },
  { id: 'health', label: 'Health and life', match: (b) => b.category === 'health' },
  { id: 'bills', label: 'Bills and data', match: (b) => b.category === 'internet' },
  { id: 'social', label: 'Gaming and social', match: (b) => b.group === 'gaming-social' },
  { id: 'local', label: 'Africa and local', match: (b) => !!b.local },
];

/**
 * Pick a service (Aave): the question as the title, a pill search, category tabs on a hairline, and the services as
 * a three-up grid of tiles (logo, name, category); the picked one turns violet. "Add your own" sits beside Next.
 * Searching turns the screen into results: the count, then one group (best match first) with "Add “…” as a new
 * service" last; nothing found, a card to add it yourself with "Did you mean" under it. A result goes straight on to
 * Details; the search key takes the best match.
 */
export default function PickBrand() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState('popular');
  const [focused, setFocused] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  // Three tiles a row inside the gutters (the page stops growing at layout.maxWidth).
  const { width } = useWindowDimensions();
  const cell = Math.floor((Math.min(width, layout.maxWidth) - space.gutter * 2 - 16) / 3);

  const typed = query.trim();
  const searching = focused || !!typed;
  const grid = useMemo(() => brands.filter(filters.find((x) => x.id === filter)!.match), [filter]);
  const found = useMemo(() => searchServices(brands, typed, { aliases: brandAliases, categoryWords }), [typed]);

  const go = (params: { brand?: string; name?: string }) => router.push({ pathname: '/new/details', params: { ...params, ...(next ? { next } : {}) } });
  const pick = (b: Brand) => {
    haptic.press();
    go({ brand: b.slug });
  };
  const addTyped = () => go(typed ? { name: asName(typed) } : {});
  const cancel = () => {
    setQuery('');
    setFocused(false);
    input.current?.blur();
  };

  const search = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View
        style={{
          flex: 1,
          minWidth: 0,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          height: 52,
          paddingLeft: 18,
          paddingRight: typed ? 8 : 18,
          borderRadius: radius.pill,
          backgroundColor: c.aSurface,
          borderWidth: 1.5,
          borderColor: focused ? c.aViolet : c.aSurface,
        }}>
        <Icon ios="magnifyingglass" android="search" size={20} color={c.aText2} />
        <TextInput
          ref={input}
          value={query}
          onChangeText={setQuery}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={() => (found.hits[0] ? pick(found.hits[0].item) : typed ? addTyped() : undefined)}
          placeholder="Netflix, gym, data…"
          placeholderTextColor={c.aText3}
          selectionColor={c.aViolet}
          cursorColor={c.aViolet}
          accessibilityLabel="Search services"
          autoCapitalize="none"
          autoCorrect={false}
          enterKeyHint="search"
          style={{ flex: 1, minWidth: 0, fontFamily: fonts.regular, fontSize: 16, color: c.aText, paddingVertical: 0 }}
        />
        {typed ? (
          <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.aFill, alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios="xmark" android="close" size={14} color={c.aText2} />
          </Pressable>
        ) : null}
      </View>
      {searching && (
        <PressCard onPress={cancel} accessibilityLabel="Cancel" hitSlop={10} fill="transparent" style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text variant="body" color={c.aText}>
            Cancel
          </Text>
        </PressCard>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.aCanvas }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + (searching ? 12 : 4), paddingHorizontal: space.gutter, paddingBottom: 140, gap: searching ? 16 : 20, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        {!searching && (
          <View style={{ gap: 8 }}>
            <View style={{ height: 44, flexDirection: 'row', marginLeft: -10 }}>
              <BarIcon ios="xmark" android="close" label="Close" color={c.aText} onPress={() => goBack()} />
            </View>
            <Text accessibilityRole="header" color={c.aText} style={{ fontFamily: fonts.body, fontSize: 32, lineHeight: 38, letterSpacing: -1.2, paddingHorizontal: 4 }}>
              What are you paying for?
            </Text>
          </View>
        )}
        {search}

        {searching && typed ? (
          <Results hits={found.hits} near={found.near} typed={typed} onPick={pick} onAdd={addTyped} />
        ) : (
          <>
            <View style={{ borderBottomWidth: 1, borderBottomColor: c.aHairline }}>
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
                      style={{ height: 40, justifyContent: 'center', paddingHorizontal: 4, marginRight: 8, borderBottomWidth: 2, borderBottomColor: on ? c.aViolet : 'transparent' }}>
                      <Text variant="body" color={on ? c.aText : c.aText2}>
                        {f.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ChipRow>
            </View>
            {/* A new filter swaps the whole grid: a 150ms crossfade instead of a teleport. */}
            <Animated.View key={filter} entering={FadeIn.duration(motion.fast)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {grid.map((b) => (
                <Tile key={b.slug} b={b} width={cell} on={selected === b.slug} onPress={() => setSelected(b.slug === selected ? null : b.slug)} />
              ))}
            </Animated.View>
          </>
        )}
      </ScrollView>
      {!searching && (
        <Pinned bg={c.aCanvas}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Pill label="Add your own" fill={c.aCanvas} text={c.aText} outline={c.aBorder} onPress={() => go({})} />
            </View>
            <View style={{ flex: 1 }}>
              <Button tone="aInk" label="Next" disabled={!selected} onPress={() => (selected ? go({ brand: selected }) : undefined)} />
            </View>
          </View>
        </Pinned>
      )}
    </View>
  );
}

/** One service in the grid: an `aSurface` tile (radius 20) with a 40 px logo, the name and its category; picked, violet. */
function Tile({ b, width, on, onPress }: { b: Brand; width: number; on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const tracked = isTracked(b.slug);
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${b.name}${tracked ? ', already tracked' : ''}`}
      style={({ pressed }) => ({
        width,
        gap: 10,
        padding: 14,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        borderWidth: 1,
        borderColor: on ? c.aViolet : c.aSurface,
        backgroundColor: on ? c.aVioletSoft : c.aSurface,
        transform: [{ scale: pressed ? motion.pressScale : 1 }],
      })}>
      <BrandIcon slug={b.slug} label={b.name} size={40} />
      <View style={{ gap: 2 }}>
        <Text variant="body" color={c.aText} numberOfLines={1}>
          {b.name}
        </Text>
        <Text variant="caption" color={on ? c.aVioletText : c.aText2} numberOfLines={1} style={{ fontSize: 12, lineHeight: 16 }}>
          {tracked ? 'Tracked' : categoryLabels[b.category].label}
        </Text>
      </View>
    </Pressable>
  );
}

/** Results: the count, then one group (best match first, "Add “…”" last); nothing found, the add card and "Did you mean". */
function Results({ hits, near, typed, onPick, onAdd }: { hits: Hit<Brand>[]; near: Brand[]; typed: string; onPick: (b: Brand) => void; onAdd: () => void }) {
  const { c } = useTheme();
  const name = asName(typed);
  if (!hits.length)
    return (
      <View style={{ gap: 20 }}>
        <View style={{ alignItems: 'center', gap: 6, padding: 24, backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous' }}>
          <View style={{ width: 64, height: 64, marginBottom: 10, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.aVioletSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Text color={c.aVioletText} style={{ fontFamily: fonts.body, fontSize: 24, lineHeight: 30 }}>
              {name[0]?.toUpperCase()}
            </Text>
          </View>
          <Text color={c.aText} style={{ fontFamily: fonts.body, fontSize: 17, lineHeight: 22, textAlign: 'center' }}>
            Add “{name}” yourself
          </Text>
          <Text variant="caption" color={c.aText2} style={{ textAlign: 'center', marginBottom: 14 }}>
            Name, price and day. Logo from the first letter.
          </Text>
          <View style={{ alignSelf: 'stretch' }}>
            <Button tone="aInk" label={`Add ${name}`} onPress={onAdd} />
          </View>
        </View>
        {near.length > 0 && (
          <View style={{ gap: 8 }}>
            <View style={{ paddingHorizontal: 4 }}>
              <AHeading>Did you mean</AHeading>
            </View>
            <Group>
              {near.map((b, i) => (
                <BrandRow key={b.slug} b={b} first={i === 0} onPress={() => onPick(b)} />
              ))}
            </Group>
          </View>
        )}
      </View>
    );
  const shown = hits.slice(0, 9);
  return (
    <View style={{ gap: 8 }}>
      <Text variant="caption" color={c.aText3} style={{ paddingHorizontal: 4 }}>
        {hits.length === 1 ? '1 match' : `${hits.length} matches`}
      </Text>
      <Group>
        {shown.map((h, i) => (
          <BrandRow key={h.item.slug} b={h.item} mark={h.mark} first={i === 0} onPress={() => onPick(h.item)} />
        ))}
        <ARow
          lead={
            <View style={{ width: 40, height: 40, borderRadius: radius.tile, borderCurve: 'continuous', backgroundColor: c.aFill, alignItems: 'center', justifyContent: 'center' }}>
              <Icon ios="plus" android="add" size={20} color={c.aText} />
            </View>
          }
          label={`Add “${name}” as a new service`}
          onPress={onAdd}
        />
      </Group>
    </View>
  );
}

/** A result: 40 px logo, the name with the matched letters in `aText` and the rest in `aText2`, its category; "Tracked" if you have it. */
function BrandRow({ b, mark, first, onPress }: { b: Brand; mark?: [number, number]; first?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const tracked = isTracked(b.slug);
  const category = categoryLabels[b.category].label;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${b.name}, ${category}${tracked ? ', already tracked' : ''}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.aHairline, backgroundColor: pressed ? c.aFill : 'transparent' })}>
      <BrandIcon slug={b.slug} label={b.name} size={40} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" color={c.aText} numberOfLines={1}>
          {mark ? (
            <>
              <RNText style={{ color: c.aText2 }}>{b.name.slice(0, mark[0])}</RNText>
              {b.name.slice(mark[0], mark[1])}
              <RNText style={{ color: c.aText2 }}>{b.name.slice(mark[1])}</RNText>
            </>
          ) : (
            b.name
          )}
        </Text>
        <Text variant="caption" color={c.aText2} numberOfLines={1}>
          {tracked ? `${category} · Tracked` : category}
        </Text>
      </View>
      <Icon ios="chevron.right" android="chevron_right" size={18} color={c.aText3} />
    </Pressable>
  );
}
