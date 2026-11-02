import { screenPendingWithAi } from '@/data/ai-sort';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { askForReminders } from '@/data/phone-sync';
import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Mascot } from '@/components/mascot';
import { Text } from '@/components/text';
import { brandBySlug, brandForMerchant } from '@/data/brands';
import { categoryLabels } from '@/data/categories';
import { finishOnboarding, lastScan } from '@/data/onboarding';
import { useExpenses } from '@/data/spending';
import { addScanResults } from '@/data/store';
import { SUBSCRIPTIONS, titleCase, TO_SORT } from '@/domain/spending';
import { cedi, monthlyEquivalent } from '@/domain/money';
import type { Subscription } from '@/domain/types';
import { useTheme } from '@/theme/theme';
import { accent, border, elevation, fonts, radius } from '@/theme/tokens';

// Results group into four stacks; the small categories share the last one.
const stacks: { title: string; cats: Subscription['category'][] }[] = [
  { title: 'Streaming', cats: ['streaming'] },
  { title: 'Internet & data', cats: ['internet'] },
  { title: 'AI & work', cats: ['ai-work'] },
  { title: 'Health, music & more', cats: ['health', 'music', 'cloud', 'other'] },
];

const popular = ['netflix', 'spotify', 'youtube', 'chatgpt', 'icloud', 'dstv'];

/** 09b Nothing found: one line on why, then the fastest ways forward. Kept sparse on purpose. */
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
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 36, paddingHorizontal: 20, paddingBottom: 170, gap: 28 }}>
        <View style={{ gap: 16 }}>
          <Mascot state="searching" size="lg" />
          <View style={{ gap: 8 }}>
            <Text variant="title" accessibilityRole="header">
              {'No subscriptions\nfound yet'}
            </Text>
            <Text variant="body" soft>
              No subscriptions in your texts yet.
            </Text>
          </View>
        </View>
        <View style={{ gap: 10 }}>
          <Text variant="label" soft style={{ letterSpacing: 0.6 }}>
            ADD ONE IN A TAP
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {popular.map((slug) => {
              const b = brandBySlug(slug);
              const name = b?.name.replace(' Premium', '').replace(' Plus', '') ?? slug;
              return (
                <Pressable
                  key={slug}
                  onPress={() => addBrand(slug)}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${b?.name ?? slug}`}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingVertical: 5,
                    paddingLeft: 5,
                    paddingRight: 12,
                    borderRadius: 999,
                    backgroundColor: pressed ? c.paper2 : c.surface,
                    borderWidth: border.soft,
                    borderColor: c.line,
                    transform: [{ scale: pressed ? 0.96 : 1 }],
                  })}>
                  <BrandIcon slug={slug} size={26} />
                  <Text variant="label" style={{ fontSize: 13 }}>
                    {name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 24, gap: 14, alignItems: 'center' }}>
        <View style={{ alignSelf: 'stretch' }}>
          <Button
            label="Add one yourself"
            onPress={() => {
              leave();
              router.push('/new/brand');
            }}
          />
        </View>
        <Pressable accessibilityRole="button" hitSlop={10} onPress={() => router.replace('/onboarding/permission')}>
          <Text variant="name" style={{ fontSize: 15 }}>
            Allow access to texts
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

/** 09 Scan results, grouped into fanned stacks; 09b when nothing turned up. */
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
  const { others, toSort } = useMemo(() => {
    const plans = new Set([...scan.found.map((f) => f.sub.name), ...scan.review.map((r) => r.name)]);
    const isPlan = (merchant?: string) => !!merchant && (plans.has(brandForMerchant(merchant)?.name ?? '') || plans.has(titleCase(merchant)));
    const rest = expenses.filter((e) => e.origin === 'sms' && e.category !== SUBSCRIPTIONS && e.category !== 'fees' && !isPlan(e.merchant));
    return { others: rest.length, toSort: rest.filter((e) => e.category === TO_SORT).length };
  }, [expenses, scan]);
  if (!found.length && !toCheck) return <Empty />;

  // Save what the scan found, then go home to it.
  const done = () => {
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
    // Anything we couldn't name for sure waits in Review, with the message it came from.
    if (toCheck) router.push('/review');
    // The welcome promised a nudge before each charge: ask now, with their plans just saved.
    askForReminders();
  };

  return (
    <View style={{ flex: 1, backgroundColor: accent.sun }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 28, paddingHorizontal: 20, paddingBottom: 140, gap: 14 }}>
        <Text variant="name" color={accent.onAccent} style={{ fontSize: 18 }}>
          We found
        </Text>
        <Text variant="display" color={accent.onAccent} style={{ fontSize: 44, lineHeight: 46 }}>
          {found.length ? `${subs.length} subscriptions` : `${toCheck} to check`}
        </Text>
        {found.length > 0 && (
          <View style={{ flexDirection: 'row', alignSelf: 'flex-start', gap: 8, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#1E1712' }}>
            <Text variant="name" color={accent.sun}>
              {cedi(total)}
            </Text>
            <Text variant="detail" color="#FFF4E0">
              every month
            </Text>
          </View>
        )}

        {found.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingTop: 6 }}>
            {stacks.map((st) => {
              const items = subs.filter((s) => st.cats.includes(s.category));
              // A stack with nothing in it isn't shown: an empty tile says nothing.
              if (!items.length) return null;
              const sum = items.reduce((n, s) => n + monthlyEquivalent(s), 0);
              return (
                <View
                  key={st.title}
                  style={{
                    width: '47.5%',
                    height: 168,
                    padding: 14,
                    justifyContent: 'flex-end',
                    gap: 2,
                    borderRadius: radius.md,
                    backgroundColor: c.surface,
                    borderWidth: border.width,
                    borderColor: accent.lineOnAccent,
                    boxShadow: `0 ${elevation.offset}px 0 ${c.shadow}`,
                  }}>
                  <View style={{ position: 'absolute', top: 14, left: 14, flexDirection: 'row' }}>
                    {items.slice(0, 3).map((s, i) => (
                      <View key={s.id} style={{ marginLeft: i ? -24 : 0, marginTop: i % 2 ? 8 : 0, transform: [{ rotate: `${(i - 1) * -8}deg` }] }}>
                        <BrandIcon slug={s.brand} size={50} />
                      </View>
                    ))}
                  </View>
                  <View style={{ position: 'absolute', top: 14, right: 14, width: 14, height: 14, borderRadius: 7, backgroundColor: categoryLabels[st.cats[0]].color, borderWidth: border.soft, borderColor: c.line }} />
                  <Text variant="name" style={{ fontSize: 15 }}>
                    {st.title}
                  </Text>
                  <Text variant="detail" soft>
                    {items.length} subs · {cedi(sum)}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
        {found.length > 0 && toCheck > 0 && (
          <Text variant="detail" color={accent.onAccent} style={{ fontFamily: fonts.bodySemi }}>
            {toCheck} more need{toCheck === 1 ? 's' : ''} a quick look
          </Text>
        )}
        {found.length > 0 && others > 0 && (
          // The rest of what the scan read: not the headline here, just where it went.
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: '#FFFFFF', borderWidth: border.soft, borderColor: accent.lineOnAccent }}>
            <View style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: accent.mint, borderWidth: 1, borderColor: accent.lineOnAccent, alignItems: 'center', justifyContent: 'center' }}>
              <Icon ios="wallet.pass" android="account_balance_wallet" size={16} color={accent.onAccent} />
            </View>
            <View style={{ flex: 1, gap: 1 }}>
              <Text variant="label" color={accent.onAccent} style={{ fontSize: 14 }}>
                Plus {others} other payment{others === 1 ? '' : 's'}
              </Text>
              <Text variant="detail" color="#1E1712B3">
                Sorted into your spending{toSort ? `, ${toSort} to check` : ''}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
      <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 24 }}>
        <Button label={toCheck ? 'Review them now' : 'See my subscriptions'} tone="dark" onPress={done} />
      </View>
    </View>
  );
}
