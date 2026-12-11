import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useReducedMotion, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Mark } from '@/components/mark';
import { Text } from '@/components/text';
import { findSubscription } from '@/data/mock';
import { prepareSetup } from '@/data/onboarding';
import { format } from '@/domain/currency';
import { BandMessage } from '@/screens/onboarding-step';
import { BAND_R } from '@/screens/band-style';
import { useTheme } from '@/theme/theme';
import { fonts, layout, radius, space } from '@/theme/tokens';

// The sample texts are in cedis whatever the home currency: they are Ghanaian texts.
const ghs = (n: number) => format(n, 'GHS');

const out = Easing.bezier(0.23, 1, 0.32, 1);

/** The two texts and the plan card come in 80 ms apart: up 12 with opacity, 300 ms. Reduced motion: opacity only. */
function rise(i: number, reduce: boolean) {
  return () => {
    'worklet';
    const wait = 120 + i * 80;
    return {
      initialValues: { opacity: 0, transform: [{ translateY: reduce ? 0 : 12 }] },
      animations: {
        opacity: withDelay(wait, withTiming(1, { duration: 300, easing: out })),
        transform: [{ translateY: withDelay(wait, withTiming(0, { duration: 300, easing: out })) }],
      },
    };
  };
}

function In({ i, children }: { i: number; children: ReactNode }) {
  const reduce = useReducedMotion();
  return <Animated.View entering={rise(i, reduce)}>{children}</Animated.View>;
}

/** G02 Welcome: on the band, two payment texts and the plan found in them; under it the promise and Get started. */
export default function Welcome() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const netflix = findSubscription('netflix')!;
  const ios = process.env.EXPO_OS === 'ios';

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, backgroundColor: c.aBand, borderBottomLeftRadius: BAND_R, borderBottomRightRadius: BAND_R, borderCurve: 'continuous', paddingTop: insets.top + 16, paddingHorizontal: space.gutter + 4, paddingBottom: 24 }}>
        <View style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Mark size={36} onBand />
            <Text color={c.aBandText} style={{ fontFamily: fonts.body, fontSize: 20, lineHeight: 24, letterSpacing: -0.4 }}>
              subtrack
            </Text>
          </View>
          <View
            style={{ flex: 1, justifyContent: 'center', gap: 16, paddingTop: 24 }}
            accessible
            accessibilityLabel={`Two payment texts, from Ecobank and MTN MoMo. Found in them: ${netflix.name}, ${ghs(netflix.amount)} a month.`}>
            <In i={0}>
              <BandMessage brand="ecobank" from="Ecobank" when="08:17" text="Your card ending 4417 was debited GHS 140.00 at NETFLIX.COM" />
            </In>
            <In i={1}>
              <BandMessage brand="mtnmomo" from="MTN MoMo" when="08:10" text="Payment made for GHS 42.00 to BOLT." />
            </In>
            <View style={{ alignItems: 'center' }}>
              <Icon ios="arrow.down" android="arrow_downward" size={18} color={c.aViolet} />
            </View>
            <In i={2}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: c.aRaised, borderRadius: radius.lg, borderCurve: 'continuous', padding: 16 }}>
                <BrandIcon slug={netflix.brand} label={netflix.name} size={44} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="body" color={c.aText} style={{ fontSize: 17, lineHeight: 22 }} numberOfLines={1}>
                    {netflix.name}
                  </Text>
                  <Text variant="caption" color={c.aText2} numberOfLines={1}>
                    Monthly · next Thu 6 Dec
                  </Text>
                </View>
                <Text variant="body" color={c.aText} style={{ fontSize: 20, lineHeight: 26, letterSpacing: -0.6 }}>
                  {ghs(netflix.amount)}
                </Text>
              </View>
            </In>
          </View>
        </View>
      </View>

      <View style={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: space.gutter, paddingTop: 24, paddingBottom: insets.bottom + 24, gap: 24 }}>
        <View style={{ gap: 8, paddingHorizontal: 4 }}>
          <Text accessibilityRole="header" color={c.aText} style={{ fontFamily: fonts.body, fontSize: 32, lineHeight: 38, letterSpacing: -1 }}>
            {/* I01: on iPhone the texts come by Shortcut, and Gmail does more of the finding. */}
            {ios ? 'Every plan you pay for, from your texts and Gmail.' : 'Every plan you pay for, found in your texts.'}
          </Text>
          <Text variant="bodyRegular" color={c.aText2}>
            No bank login. Your texts stay on your phone.
          </Text>
        </View>
        <Button
          tone="aInk"
          label="Get started"
          onPress={async () => {
            // Steps already done (texts allowed, Gmail connected, AI on) are skipped. Where you are comes first.
            await prepareSetup();
            router.push('/onboarding/country');
          }}
        />
      </View>
    </View>
  );
}
