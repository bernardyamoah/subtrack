import { screenPendingWithAi } from '@/data/ai-sort';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { Easing, FadeIn, useReducedMotion, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { askForReminders } from '@/data/phone-sync';
import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { bigFigure, CardStack, HeroChip, QuietLink, titleStyle } from '@/components/onboarding';
import { Mascot } from '@/components/mascot';
import { Text } from '@/components/text';
import { brandBySlug, brandForMerchant } from '@/data/brands';
import { finishOnboarding, lastScan } from '@/data/onboarding';
import { useExpenses } from '@/data/spending';
import { addScanResults } from '@/data/store';
import { SUBSCRIPTIONS, titleCase, TO_SORT } from '@/domain/spending';
import { cedi, monthlyEquivalent } from '@/domain/money';
import type { Subscription } from '@/domain/types';
import { useTheme } from '@/theme/theme';
import { accent, layout, motion, radius, space } from '@/theme/tokens';

// Results group by kind; the small categories share the last group.
const groups: { title: string; cats: Subscription['category'][] }[] = [
  { title: 'Streaming', cats: ['streaming'] },
  { title: 'Internet and data', cats: ['internet'] },
  { title: 'AI and work', cats: ['ai-work'] },
  { title: 'Health, music and more', cats: ['health', 'music', 'cloud', 'other'] },
];

const out = Easing.bezier(...motion.easing.out);

/** The last group names only what it holds: "Health and music" when that's all, else "Health and more" (O08). */
const titleFor = (title: string, items: Subscription[]) =>
  title.startsWith('Health') ? (items.every((s) => s.category === 'health' || s.category === 'music') ? 'Health and music' : 'Health and more') : title;

const popular = ['netflix', 'spotify', 'youtube', 'chatgpt', 'icloud', 'dstv'];

/** Up to three of a group's logos, overlapping left to right (the last on top), each ringed in the row's surface so they separate. */
function Logos({ slugs }: { slugs: { slug: string; label: string }[] }) {
  const { c } = useTheme();
  const top = slugs.slice(0, 3);
  return (
    <View style={{ width: 72, height: 40, flexDirection: 'row' }}>
      {top.map((s, i) => (
        <View key={s.slug + i} style={{ marginLeft: i ? -22 : 0, borderRadius: 12, borderWidth: 2, borderColor: c.surface, borderCurve: 'continuous' }}>
          <BrandIcon slug={s.slug} label={s.label} size={36} />
        </View>
      ))}
    </View>
  );
}

/** The five still confetti pieces round the stack's top (DESIGN.md › Confetti; O08). Decoration only. */
function StillConfetti() {
  const { c } = useTheme();
  const piece = (style: object, key: string) => <View key={key} style={[{ position: 'absolute' }, style]} />;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 120 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {piece({ left: 58, top: 22, width: 5, height: 16, borderRadius: 2.5, backgroundColor: c.ink, transform: [{ rotate: '25deg' }] }, 'a')}
      {piece({ left: 20, top: 56, width: 14, height: 10, borderRadius: 3, backgroundColor: accent.sun, transform: [{ rotate: '-18deg' }] }, 'b')}
      {piece({ right: 52, top: 30, width: 10, height: 10, borderRadius: 3, backgroundColor: c.inkFaint, transform: [{ rotate: '14deg' }] }, 'c')}
      {piece({ right: 44, top: 58, width: 8, height: 8, borderRadius: 4, backgroundColor: accent.sun }, 'd')}
      {piece({ right: 6, top: 90, width: 5, height: 16, borderRadius: 2.5, backgroundColor: accent.sun, transform: [{ rotate: '-35deg' }] }, 'e')}
    </View>
  );
}

/** Nothing found: the searching mascot, then the fastest ways forward. Kept sparse on purpose. */
function Empty() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const leave = () => {
    finishOnboarding();
    router.replace('/(tabs)');
  };
  const addBrand = (slug: string) => {
    leave();
    router.push({ pathname: '/new/details', params: { brand: slug } });
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingTop: insets.top + 24, paddingHorizontal: space.gutter, paddingBottom: 170, gap: 24 }}>
        <Animated.View entering={FadeIn.duration(motion.base)} style={{ alignItems: 'center', gap: 20 }}>
          <Mascot state="searching" size="lg" />
          <Text accessibilityRole="header" style={[titleStyle, { textAlign: 'center' }]}>
            No subscriptions found yet
          </Text>
        </Animated.View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
          {popular.map((slug) => {
            const b = brandBySlug(slug);
            const name = b?.name.replace(' Premium', '').replace(' Plus', '') ?? slug;
            return (
              <Pressable
                key={slug}
                onPress={() => addBrand(slug)}
                accessibilityRole="button"
                accessibilityLabel={`Add ${b?.name ?? slug}`}
                hitSlop={{ top: 4, bottom: 4 }}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingLeft: 6, paddingRight: 14, borderRadius: radius.pill, backgroundColor: pressed ? c.fill : c.surface })}>
                <BrandIcon slug={slug} size={28} />
                <Text variant="body">{name}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', left: space.gutter, right: space.gutter, bottom: insets.bottom + 24, gap: 4, alignItems: 'center' }}>
        <View style={{ alignSelf: 'stretch' }}>
          <Button
            label="Add one yourself"
            onPress={() => {
              leave();
              router.push('/new/brand');
            }}
          />
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.replace('/onboarding/permission')} style={{ minHeight: 48, minWidth: 160, alignItems: 'center', justifyContent: 'center' }}>
          <Text variant="body">{process.env.EXPO_OS === 'ios' ? 'Set up Shortcut' : 'Allow access to texts'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** K18 Scan results: the monthly total on the ink card, then what was found, grouped by kind. Empty when nothing turned up. */
export default function Results() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  // ?empty=1 previews the empty state in development.
  const { empty } = useLocalSearchParams<{ empty?: string }>();
  const scan = useMemo(() => (__DEV__ && empty ? { ...lastScan(), found: [], review: [] } : lastScan()), [empty]);
  const found = scan.found;
  const subs = found.map((f) => f.sub);
  const total = subs.reduce((n, s) => n + monthlyEquivalent(s), 0);

  const toCheck = scan.review.length;
  // Everything else the scan read went into the spending log. The plans found here (and the
  // repeats waiting for Review) aren't "other": their charges join them once you've decided.
  const expenses = useExpenses();
  const reduce = useReducedMotion();
  const { others, toSort } = useMemo(() => {
    const plans = new Set([...scan.found.map((f) => f.sub.name), ...scan.review.map((r) => r.name)]);
    const isPlan = (merchant?: string) => !!merchant && (plans.has(brandForMerchant(merchant)?.name ?? '') || plans.has(titleCase(merchant)));
    const rest = expenses.filter((e) => e.origin === 'sms' && e.category !== SUBSCRIPTIONS && e.category !== 'fees' && !isPlan(e.merchant));
    return { others: rest.length, toSort: rest.filter((e) => e.category === TO_SORT).length };
  }, [expenses, scan]);
  if (!found.length && !toCheck) return <Empty />;

  // The first-run payoff: the card fades in, then the groups land one after another (60ms apart),
  // rising 8px from 0.96 with opacity, 240ms ease-out. Reduced motion: opacity only.
  const shown = groups.map((g) => ({ g, items: subs.filter((s) => g.cats.includes(s.category)) })).filter((x) => x.items.length);
  const groupIn = (i: number) => () => {
    'worklet';
    const wait = 160 + i * 60;
    return {
      initialValues: { opacity: 0, transform: [{ translateY: reduce ? 0 : 8 }, { scale: reduce ? 1 : 0.96 }] },
      animations: {
        opacity: withDelay(wait, withTiming(1, { duration: motion.base, easing: out })),
        transform: [{ translateY: withDelay(wait, withTiming(0, { duration: motion.move, easing: out })) }, { scale: withDelay(wait, withTiming(1, { duration: motion.move, easing: out })) }],
      },
    };
  };

  // Save what the scan found, then go home to it. Anything we couldn't name for sure waits in Review,
  // with the message it came from; `review` opens it straight away.
  const done = (review: boolean) => {
    addScanResults(
      found.map(({ sub }) => {
        const { id: _id, ...rest } = sub;
        return rest;
      }),
      scan.review,
      scan.payments,
    );
    // With "Use AI" on, cards for unknown names are checked before they wait in Review.
    screenPendingWithAi();
    finishOnboarding();
    router.replace('/(tabs)');
    if (review) router.push('/review');
    // The welcome promised a nudge before each charge: ask now, with their plans just saved.
    askForReminders();
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 24, paddingHorizontal: space.gutter, paddingBottom: 24, gap: space.section, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        {/* O08: the stack holds the total; five still confetti pieces round its top. */}
        <Animated.View entering={FadeIn.duration(motion.base)} style={{ paddingTop: 72 }}>
          <StillConfetti />
          <CardStack
            back={[
              { tone: 'far', inset: 60, radius: 18 },
              { tone: 'near', inset: 33, radius: 22, tab: 22 },
            ]}
            front={
              <>
                <View style={{ gap: 4 }} accessible accessibilityLabel={found.length ? `Found ${subs.length} subscription${subs.length === 1 ? '' : 's'}, ${cedi(total)} a month` : `${toCheck} to check`}>
                  {found.length ? (
                    <Text variant="caption" color={c.heroSoft}>
                      {/* iOS reads only Gmail here (BRIEF.md › I05); plans paid by MoMo arrive later as texts come in. */}
                      {process.env.EXPO_OS === 'ios' ? `Found ${subs.length} in Gmail` : `Found ${subs.length} subscription${subs.length === 1 ? '' : 's'}`}
                    </Text>
                  ) : null}
                  <Text color={c.heroInk} style={bigFigure}>
                    {found.length ? cedi(total) : `${toCheck} to check`}
                  </Text>
                </View>
                {found.length > 0 && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 }}>
                    <Text variant="body" color={c.heroSoft}>
                      a month
                    </Text>
                    {toCheck > 0 && <HeroChip tone="sun" label={`${toCheck} to check`} />}
                  </View>
                )}
              </>
            }
          />
        </Animated.View>

        {shown.length > 0 && (
          <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
            {shown.map(({ g, items }, i) => {
              const sum = items.reduce((n, s) => n + monthlyEquivalent(s), 0);
              const names = items.map((s) => s.name).join(', ');
              return (
                <Animated.View key={g.title} entering={groupIn(i)}>
                  <View
                    accessible
                    accessibilityLabel={`${titleFor(g.title, items)}: ${names}. ${cedi(sum)} a month`}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, paddingVertical: 14, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
                    <Logos slugs={items.map((s) => ({ slug: s.brand, label: s.name }))} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="body" numberOfLines={1}>
                        {titleFor(g.title, items)}
                      </Text>
                      <Text variant="caption" soft numberOfLines={1}>
                        {names}
                      </Text>
                    </View>
                    <Text variant="body">{cedi(sum)}</Text>
                  </View>
                </Animated.View>
              );
            })}
          </View>
        )}

        {found.length > 0 && others > 0 && (
          // The rest of what the scan read: not the headline here, just where it went.
          <Text variant="caption" soft style={{ paddingHorizontal: 4 }}>
            Plus {others} other payment{others === 1 ? '' : 's'} in your spending{toSort ? `, ${toSort} to sort` : ''}
          </Text>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: insets.bottom + (found.length > 0 && toCheck > 0 ? 12 : 24), gap: 4, alignItems: 'center', width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        <View style={{ alignSelf: 'stretch' }}>
          <Button label={found.length ? 'See my subscriptions' : 'Review them now'} onPress={() => done(!found.length)} />
        </View>
        {found.length > 0 && toCheck > 0 && <QuietLink label={`Review the ${toCheck} now`} onPress={() => done(true)} />}
      </View>
    </View>
  );
}
