import { screenPendingWithAi } from '@/data/ai-sort';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { Easing, FadeIn, useReducedMotion, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { askForReminders } from '@/data/phone-sync';
import { BrandIcon } from '@/components/brand-icon';
import { APill } from '@/components/aave';
import { Button } from '@/components/button';
import { CountUp } from '@/components/count-up';
import { Mascot } from '@/components/mascot';
import { Text } from '@/components/text';
import { brandBySlug, brandForMerchant } from '@/data/brands';
import { finishOnboarding, lastScan } from '@/data/onboarding';
import { useExpenses } from '@/data/spending';
import { addScanResults } from '@/data/store';
import { SUBSCRIPTIONS, titleCase, TO_SORT } from '@/domain/spending';
import { cedi, monthlyEquivalent } from '@/domain/money';
import { LineButton } from '@/screens/onboarding-step';
import { BAND_R, bandTitle } from '@/screens/band-style';
import { useTheme } from '@/theme/theme';
import { fonts, layout, motion, radius, space } from '@/theme/tokens';

const out = Easing.bezier(...motion.easing.out);

const popular = ['netflix', 'spotify', 'youtube', 'chatgpt', 'icloud', 'dstv'];

/** The five still confetti pieces round the band's figure (DESIGN.md › Confetti; O08), in Aave's violet. Decoration only. */
function StillConfetti() {
  const { c } = useTheme();
  const piece = (style: object, key: string) => <View key={key} style={[{ position: 'absolute' }, style]} />;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', right: 0, top: 0, width: 200, height: 120 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {piece({ left: 58, top: 22, width: 5, height: 16, borderRadius: 2.5, backgroundColor: c.aBandText2, transform: [{ rotate: '25deg' }] }, 'a')}
      {piece({ left: 20, top: 56, width: 14, height: 10, borderRadius: 3, backgroundColor: c.aViolet, transform: [{ rotate: '-18deg' }] }, 'b')}
      {piece({ right: 52, top: 30, width: 10, height: 10, borderRadius: 3, backgroundColor: c.aBandFill, transform: [{ rotate: '14deg' }] }, 'c')}
      {piece({ right: 44, top: 58, width: 8, height: 8, borderRadius: 4, backgroundColor: c.aViolet }, 'd')}
      {piece({ right: 6, top: 90, width: 5, height: 16, borderRadius: 2.5, backgroundColor: c.aViolet, transform: [{ rotate: '-35deg' }] }, 'e')}
    </View>
  );
}

/** Nothing found: the searching mascot, then the fastest ways forward. Kept sparse on purpose. */
function Empty() {
  const { c, mode } = useTheme();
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
      {/* No band here: the status bar follows the canvas. */}
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingTop: insets.top + 24, paddingHorizontal: space.gutter, paddingBottom: 170, gap: 24 }}>
        <Animated.View entering={FadeIn.duration(motion.base)} style={{ alignItems: 'center', gap: 20 }}>
          <Mascot state="searching" size="lg" />
          <Text accessibilityRole="header" color={c.aText} style={[bandTitle, { textAlign: 'center' }]}>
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
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingLeft: 6, paddingRight: 14, borderRadius: radius.pill, backgroundColor: c.aSurface, opacity: pressed ? 0.7 : 1 })}>
                <BrandIcon slug={slug} size={28} />
                <Text variant="body" color={c.aText}>
                  {name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', left: space.gutter, right: space.gutter, bottom: insets.bottom + 24, gap: 10 }}>
        <Button
          tone="aInk"
          label="Add one yourself"
          onPress={() => {
            leave();
            router.push('/new/brand');
          }}
        />
        <LineButton label={process.env.EXPO_OS === 'ios' ? 'Set up Shortcut' : 'Allow access to texts'} onPress={() => router.replace('/onboarding/permission')} />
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
  const [all, setAll] = useState(false);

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

  // The first-run payoff: the band's figure fades in, then the rows land one after another (60ms apart), rising
  // 8px from 0.96 with opacity, 240ms ease-out. Reduced motion: opacity only.
  const listed = all ? subs : subs.slice(0, 4);
  const rowIn = (i: number) => () => {
    'worklet';
    const wait = 160 + Math.min(i, 6) * 60;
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

  const n = subs.length;
  const small = { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, letterSpacing: 0 } as const;
  return (
    <View style={{ flex: 1 }}>
      <ScrollView bounces={false} contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}>
        {/* G10: the band holds the count and what it costs; five still confetti pieces round it. */}
        <View style={{ backgroundColor: c.aBand, borderBottomLeftRadius: BAND_R, borderBottomRightRadius: BAND_R, borderCurve: 'continuous', paddingTop: insets.top + 32, paddingBottom: 28, paddingHorizontal: space.gutter + 4 }}>
          <StillConfetti />
          <Animated.View entering={FadeIn.duration(motion.base)} style={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', gap: 6 }}>
            <View accessible accessibilityLabel={found.length ? `Found ${n} plan${n === 1 ? '' : 's'}, ${cedi(total)} a month, ${cedi(total * 12)} a year` : `${toCheck} to check`} style={{ gap: 2 }}>
              <Text variant="bodyRegular" color={c.aBandText2}>
                {/* iOS reads only Gmail here (BRIEF.md › I05); plans paid by MoMo arrive later as texts come in. */}
                {found.length ? (process.env.EXPO_OS === 'ios' ? 'We found in Gmail' : 'We found') : 'Waiting for you'}
              </Text>
              <Text color={c.aBandText} style={{ fontFamily: fonts.body, fontSize: 56, lineHeight: 62, letterSpacing: -2.8 }}>
                {found.length ? `${n} plan${n === 1 ? '' : 's'}` : `${toCheck} to check`}
              </Text>
            </View>
            {found.length > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <CountUp value={total} color={c.aViolet} style={small} />
                <Text color={c.aViolet} style={small}>
                  {' a month · '}
                </Text>
                <CountUp value={total * 12} color={c.aViolet} style={small} />
                <Text color={c.aViolet} style={small}>
                  {' a year'}
                </Text>
              </View>
            )}
            {found.length > 0 && toCheck > 0 && (
              <View style={{ flexDirection: 'row', paddingTop: 8 }}>
                <APill label={`${toCheck} to check`} bg={c.aViolet} fg={c.aOnViolet} />
              </View>
            )}
          </Animated.View>
        </View>

        <View style={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: space.gutter, paddingTop: 24, gap: 12 }}>
          {listed.length > 0 && (
            <View style={{ backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
              {listed.map((s, i) => (
                <Animated.View key={s.id} entering={rowIn(i)}>
                  <View
                    accessible
                    accessibilityLabel={`${s.name}, ${s.sourceLabel}. ${cedi(s.amount)} ${s.cycle}`}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 16, minHeight: 72, paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.aHairline }}>
                    <BrandIcon slug={s.brand} label={s.name} size={44} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="body" color={c.aText} style={{ fontSize: 16, lineHeight: 22 }} numberOfLines={1}>
                        {s.name}
                      </Text>
                      <Text variant="caption" color={c.aText2} numberOfLines={1}>
                        {s.sourceLabel}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 2 }}>
                      <Text variant="body" color={c.aText} style={{ fontSize: 16, lineHeight: 22 }}>
                        {cedi(s.amount)}
                      </Text>
                      <Text variant="caption" color={c.aText2}>
                        {s.cycle[0].toUpperCase() + s.cycle.slice(1)}
                      </Text>
                    </View>
                  </View>
                </Animated.View>
              ))}
            </View>
          )}
          {!all && subs.length > listed.length && (
            <Pressable accessibilityRole="button" accessibilityLabel={`Show ${subs.length - listed.length} more`} onPress={() => setAll(true)} style={({ pressed }) => ({ minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
              <Text variant="bodyRegular" color={c.aText2} style={{ fontSize: 14 }}>
                + {subs.length - listed.length} more
              </Text>
            </Pressable>
          )}
          {found.length > 0 && others > 0 && (
            // The rest of what the scan read: not the headline here, just where it went.
            <Text variant="caption" color={c.aText3} style={{ paddingHorizontal: 4, textAlign: 'center' }}>
              Plus {others} other payment{others === 1 ? '' : 's'} in your spending{toSort ? `, ${toSort} to sort` : ''}
            </Text>
          )}
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: insets.bottom + 24, gap: 10, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        <Button tone="aInk" label={found.length ? 'See my subscriptions' : 'Review them now'} onPress={() => done(!found.length)} />
        {found.length > 0 && toCheck > 0 && <LineButton label={`Review the ${toCheck} now`} onPress={() => done(true)} />}
      </View>
    </View>
  );
}
