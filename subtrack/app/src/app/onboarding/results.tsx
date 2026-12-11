import { useAmountsHidden } from '@/data/privacy';
import { screenPendingWithAi } from '@/data/ai-sort';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { askForReminders } from '@/data/phone-sync';
import { BrandIcon } from '@/components/brand-icon';
import { Mascot } from '@/components/mascot';
import { Text } from '@/components/text';
import { brandBySlug } from '@/data/brands';
import { finishOnboarding, lastScan } from '@/data/onboarding';
import { addScanResults } from '@/data/store';
import { cedi, monthlyEquivalent } from '@/domain/money';
import { Pop } from '@/features/onboarding/motion';
import { OnbScreen } from '@/features/onboarding/screen';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

const popular = ['netflix', 'spotify', 'youtube', 'chatgpt', 'icloud', 'dstv'];

// Each tile settles on its own slight turn, as if dropped on a table.
const TURNS = [-3, 2, -2, 2, -2, 1, 1, -3, 2];
const TILE = 72;
const GAP = 24;

/** Up to nine logos, three to a row, dropping in 60 ms apart and settling on a slight turn. */
function Grid({ logos, onPress }: { logos: { id: string; slug: string; name: string }[]; onPress?: (slug: string) => void }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 3 * TILE + 2 * GAP, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: GAP }}>
        {logos.slice(0, 9).map((l, i) => (
          <Pop key={l.id} delay={150 + i * 60} from={{ y: -60, rotate: TURNS[i] * 4, scale: 0.9 }} turn={TURNS[i]}>
            <Pressable disabled={!onPress} onPress={() => onPress?.(l.slug)} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={onPress ? `Add ${l.name}` : l.name}>
              <View style={{ width: TILE, height: TILE, borderRadius: 22, borderCurve: 'continuous', overflow: 'hidden' }}>
                <BrandIcon slug={l.slug} label={l.name} size={TILE} outline="transparent" />
              </View>
            </Pressable>
          </Pop>
        ))}
      </View>
    </View>
  );
}

/** Nothing found: popular plans to add with a tap, or add one yourself. */
function Empty() {
  const leave = () => {
    finishOnboarding();
    router.replace('/(tabs)');
  };
  const addBrand = (slug: string) => {
    leave();
    router.push({ pathname: '/new/details', params: { brand: slug } });
  };

  return (
    <OnbScreen
      tone="band"
      stage={<Grid logos={popular.map((slug) => ({ id: slug, slug, name: brandBySlug(slug)?.name ?? slug }))} onPress={addBrand} />}
      title="Nothing found yet"
      primary={{
        label: 'Add one yourself',
        onPress: () => {
          leave();
          router.push('/new/brand');
        },
      }}
      secondary={{ label: process.env.EXPO_OS === 'ios' ? 'Set up Shortcut' : 'Allow texts', onPress: () => router.replace('/onboarding/permission') }}
    />
  );
}

/** K18 Scan results: the plans found as a pile of logos, how many and what they cost a month. Empty when nothing turned up. */
export default function Results() {
  'use no memo'; // cedi() reads the mask, currency and rate at call time
  useAmountsHidden(); // re-render when the mask, currency or rate change
  const { c } = useTheme();
  // ?empty=1 previews the empty state in development.
  const { empty } = useLocalSearchParams<{ empty?: string }>();
  const scan = useMemo(() => (__DEV__ && empty ? { ...lastScan(), found: [], review: [] } : lastScan()), [empty]);
  const found = scan.found;
  const subs = found.map((f) => f.sub);
  const total = subs.reduce((n, s) => n + monthlyEquivalent(s), 0);
  const toCheck = scan.review.length;
  const any = found.length > 0 || toCheck > 0;
  useEffect(() => {
    if (any) haptic.success();
  }, [any]);
  if (!any) return <Empty />;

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
  const stage = found.length ? (
    <Grid logos={subs.map((s) => ({ id: s.id, slug: s.brand, name: s.name }))} />
  ) : (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Mascot state="searching" size="lg" />
    </View>
  );
  return (
    <OnbScreen
      tone="band"
      stage={stage}
      stageLabel={found.length ? subs.map((s) => s.name).join(', ') : undefined}
      title={found.length ? undefined : `${toCheck} to check`}
      primary={{ label: found.length ? 'See my plans' : 'Review them now', onPress: () => done(!found.length) }}
      secondary={found.length > 0 && toCheck > 0 ? { label: `Review ${toCheck} to check`, onPress: () => done(true) } : undefined}>
      {found.length > 0 && (
        <View accessible accessibilityLabel={`${n} plan${n === 1 ? '' : 's'}, ${cedi(total)} a month`} style={{ gap: 4 }}>
          <Text accessibilityRole="header" color={c.aText} style={{ fontFamily: fonts.bodySemi, fontSize: 44, lineHeight: 48, letterSpacing: -1.8 }}>
            {`${n} plan${n === 1 ? '' : 's'}`}
          </Text>
          <Text color={c.aVioletText} style={{ fontFamily: fonts.regular, fontSize: 20, lineHeight: 26, letterSpacing: -0.4 }}>
            {`${cedi(total)} a month`}
          </Text>
        </View>
      )}
    </OnbScreen>
  );
}
