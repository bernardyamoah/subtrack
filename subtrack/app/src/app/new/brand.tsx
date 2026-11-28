import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, Text as RNText, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { ChipRow } from '@/components/chip-row';
import { ScreenHeader } from '@/components/header';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { categoryLabels } from '@/data/categories';
import { brandAliases, brands, categoryWords } from '@/data/brands';
import { isTracked } from '@/data/store';
import { asName, searchServices, type Hit } from '@/domain/service-search';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { fonts, layout, motion, radius, space } from '@/theme/tokens';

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
 * M21 Pick a service: a large title, a pill search, category pills, and the services as a grid of app icons (60 px
 * logos, the name under each, no box); the picked one gets an ink ring and a check. "Add your own" for anything
 * not listed. Searching (M21s, M21n) turns the screen into results: Best match, Also, then always "Add “…” as a new
 * service"; nothing found, "Add “…”" comes first with "Did you mean" under it. A result goes straight on to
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
  // Four icons a row inside the gutters (the page stops growing at layout.maxWidth).
  const { width } = useWindowDimensions();
  const cell = Math.floor((Math.min(width, layout.maxWidth) - space.gutter * 2) / 4);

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
      <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingLeft: 16, paddingRight: typed ? 8 : 16, borderRadius: radius.pill, backgroundColor: c.fill }}>
        <Icon ios="magnifyingglass" android="search" size={20} color={c.inkSoft} />
        <TextInput
          ref={input}
          value={query}
          onChangeText={setQuery}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={() => (found.hits[0] ? pick(found.hits[0].item) : typed ? addTyped() : undefined)}
          placeholder="Search services"
          placeholderTextColor={c.inkSoft}
          accessibilityLabel="Search services"
          autoCapitalize="none"
          autoCorrect={false}
          enterKeyHint="search"
          style={{ flex: 1, minWidth: 0, fontFamily: fonts.body, fontSize: 15, color: c.ink, paddingVertical: 0 }}
        />
        {typed ? (
          <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.hairline, alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios="xmark" android="close" size={14} color={c.inkSoft} />
          </Pressable>
        ) : null}
      </View>
      {searching && (
        <Pressable onPress={cancel} accessibilityRole="button" hitSlop={10} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
          <Text variant="body">Cancel</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + (searching ? 12 : 4), paddingHorizontal: space.gutter, paddingBottom: 140, gap: searching ? 12 : 20, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        {!searching && (
          <View style={{ gap: 4 }}>
            <View style={{ height: 44, flexDirection: 'row', justifyContent: 'flex-end', marginHorizontal: -6 }}>
              <CloseButton />
            </View>
            <ScreenHeader title="Pick a service" />
          </View>
        )}
        {search}

        {searching && typed ? (
          <Results hits={found.hits} near={found.near} typed={typed} onPick={pick} onAdd={addTyped} />
        ) : (
          <>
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
                    hitSlop={{ top: 6, bottom: 6 }}
                    style={{ height: 36, justifyContent: 'center', paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: on ? c.ink : c.surface }}>
                    <Text variant="label" color={on ? c.canvas : c.ink}>
                      {f.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ChipRow>
            {/* A new filter swaps the whole grid: a 150ms crossfade instead of a teleport. */}
            <Animated.View key={filter} entering={FadeIn.duration(motion.fast)} style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 20, paddingTop: 4 }}>
              {grid.map((b) => (
                <AppIcon key={b.slug} b={b} width={cell} on={selected === b.slug} onPress={() => setSelected(b.slug === selected ? null : b.slug)} />
              ))}
            </Animated.View>
            <Pressable
              onPress={() => go({})}
              accessibilityRole="button"
              accessibilityLabel="Add your own"
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingHorizontal: 16, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: pressed ? c.fill : c.surface })}>
              <View style={{ width: 40, height: 40, borderRadius: radius.tile, borderCurve: 'continuous', backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
                <Icon ios="plus" android="add" size={20} color={c.ink} />
              </View>
              <Text variant="body" style={{ flex: 1 }}>
                Add your own
              </Text>
              <Icon ios="chevron.right" android="chevron_right" size={20} color={c.inkSoft} />
            </Pressable>
          </>
        )}
      </ScrollView>
      {!searching && (
        <View style={{ position: 'absolute', left: space.gutter, right: space.gutter, bottom: insets.bottom + 24 }}>
          <Button label="Next" disabled={!selected} onPress={() => (selected ? go({ brand: selected }) : undefined)} />
        </View>
      )}
    </View>
  );
}

function CloseButton() {
  const { c } = useTheme();
  return (
    <Pressable onPress={() => goBack()} accessibilityRole="button" accessibilityLabel="Close" hitSlop={2} style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Icon ios="xmark" android="close" size={24} color={c.ink} />
    </Pressable>
  );
}

/** One service in the grid: a 60 px logo (radius 17) and its name; picked, a 2.5 px ink ring and a check badge. */
function AppIcon({ b, width, on, onPress }: { b: Brand; width: number; on: boolean; onPress: () => void }) {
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
      style={({ pressed }) => ({ width, alignItems: 'center', gap: 8, transform: [{ scale: pressed ? motion.pressScale : 1 }] })}>
      <View style={{ width: 72, height: 72, alignItems: 'center', justifyContent: 'center' }}>
        {on && <View style={{ position: 'absolute', inset: 0, borderRadius: 22, borderCurve: 'continuous', borderWidth: 2.5, borderColor: c.ink }} />}
        <BrandIcon slug={b.slug} label={b.name} size={60} />
        {on && (
          <View style={{ position: 'absolute', top: -2, right: -2, width: 22, height: 22, borderRadius: 11, backgroundColor: c.ink, borderWidth: 2, borderColor: c.canvas, alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios="checkmark" android="check" size={12} color={c.canvas} />
          </View>
        )}
      </View>
      <View style={{ alignSelf: 'stretch', alignItems: 'center', paddingHorizontal: 4 }}>
        <Text variant="micro" color={c.ink} numberOfLines={1} style={{ alignSelf: 'stretch', fontFamily: on ? fonts.bodySemi : fonts.body, textAlign: 'center' }}>
          {b.name}
        </Text>
        {tracked && (
          <Text variant="micro" soft style={{ fontSize: 10, lineHeight: 13 }}>
            Tracked
          </Text>
        )}
      </View>
    </Pressable>
  );
}

/** M21s / M21n: Best match, Also, "Add “…”" last; nothing found, "Add “…”" first and "Did you mean" under it. */
function Results({ hits, near, typed, onPick, onAdd }: { hits: Hit<Brand>[]; near: Brand[]; typed: string; onPick: (b: Brand) => void; onAdd: () => void }) {
  const { c } = useTheme();
  const add = (
    <Group>
      <ResultRow
        first
        lead={
          <View style={{ width: 44, height: 44, borderRadius: radius.tile, borderCurve: 'continuous', backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios="plus" android="add" size={22} color={c.ink} />
          </View>
        }
        title={hits.length ? `Add “${asName(typed)}” as a new service` : `Add “${asName(typed)}”`}
        sub={hits.length ? undefined : 'Name it, set the price'}
        strong={!hits.length}
        onPress={onAdd}
      />
    </Group>
  );
  if (!hits.length)
    return (
      <Animated.View entering={FadeIn.duration(motion.fast)} style={{ gap: 12 }}>
        {add}
        {near.length > 0 && (
          <Section label="Did you mean">
            {near.map((b, i) => (
              <BrandRow key={b.slug} b={b} first={i === 0} onPress={() => onPick(b)} />
            ))}
          </Section>
        )}
      </Animated.View>
    );
  const [best, ...also] = hits;
  return (
    <View style={{ gap: 12 }}>
      <Section label="Best match">
        <BrandRow b={best.item} mark={best.mark} first onPress={() => onPick(best.item)} />
      </Section>
      {also.length > 0 && (
        <Section label="Also">
          {also.slice(0, 8).map((h, i) => (
            <BrandRow key={h.item.slug} b={h.item} mark={h.mark} first={i === 0} onPress={() => onPick(h.item)} />
          ))}
        </Section>
      )}
      {add}
    </View>
  );
}

function Group({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>{children}</View>;
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text variant="caption" soft style={{ paddingHorizontal: 4, paddingTop: 4 }}>
        {label}
      </Text>
      <Group>{children}</Group>
    </View>
  );
}

/** A result: 44 px logo, the name with the matched letters bold and the rest soft, its category; "Tracked" if you have it. */
function BrandRow({ b, mark, first, onPress }: { b: Brand; mark?: [number, number]; first?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const tracked = isTracked(b.slug);
  const name = mark ? (
    <>
      <RNText style={{ fontFamily: fonts.regular, color: c.inkSoft }}>{b.name.slice(0, mark[0])}</RNText>
      <RNText style={{ fontFamily: fonts.bodySemi, color: c.ink }}>{b.name.slice(mark[0], mark[1])}</RNText>
      <RNText style={{ fontFamily: fonts.regular, color: c.inkSoft }}>{b.name.slice(mark[1])}</RNText>
    </>
  ) : (
    b.name
  );
  return (
    <ResultRow
      first={first}
      lead={<BrandIcon slug={b.slug} label={b.name} size={44} />}
      title={name}
      a11y={`${b.name}, ${categoryLabels[b.category].label}${tracked ? ', already tracked' : ''}`}
      sub={categoryLabels[b.category].label}
      right={
        tracked ? (
          <View style={{ height: 28, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: c.fill, justifyContent: 'center' }}>
            <Text variant="micro" soft style={{ fontFamily: fonts.bodySemi }}>
              Tracked
            </Text>
          </View>
        ) : null
      }
      onPress={onPress}
    />
  );
}

function ResultRow({ lead, title, sub, right, first, strong, a11y, onPress }: { lead: ReactNode; title: ReactNode; sub?: string; right?: ReactNode; first?: boolean; strong?: boolean; a11y?: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? (typeof title === 'string' ? title : undefined)}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16, backgroundColor: pressed ? c.fill : 'transparent' })}>
      {lead}
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 68, paddingVertical: 12, paddingRight: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.hairline }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" numberOfLines={1} style={strong ? { fontFamily: fonts.bodySemi } : undefined}>
            {title}
          </Text>
          {sub ? (
            <Text variant="caption" soft numberOfLines={1}>
              {sub}
            </Text>
          ) : null}
        </View>
        {right}
      </View>
    </Pressable>
  );
}
