import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/icon-button';
import { SummaryReceipt, type ReceiptStyle } from '@/components/receipt';
import { Scaled } from '@/components/scaled';
import { Segmented } from '@/components/segmented';
import { Text } from '@/components/text';
import { setPrefs, usePrefs } from '@/data/prefs';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { monthlyEquivalent } from '@/domain/money';
import type { Subscription } from '@/domain/types';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { layout, motion, space } from '@/theme/tokens';

const OPTIONS = ['Till roll', 'Statement'] as const;
const styleOf = (o: (typeof OPTIONS)[number]): ReceiptStyle => (o === 'Statement' ? 'statement' : 'tillroll');
const at = (s: ReceiptStyle) => (s === 'statement' ? 1 : 0);
const ease = Easing.bezierFn(...motion.easing.out);
const RECEIPT_W = 360;

// The plans in the K63 frame, for someone with no subscriptions yet.
const sample: Subscription[] = [
  { id: 's-dstv', brand: 'dstv', name: 'DStv', amount: 420, cycle: 'monthly', nextCharge: '2026-12-01', source: 'mtnmomo', sourceLabel: 'MTN MoMo', category: 'streaming' },
  { id: 's-gym', brand: 'gym', name: 'Bodyworx Gym', amount: 150, cycle: 'monthly', nextCharge: '2026-11-28', source: 'atmoney', sourceLabel: 'AT Money', category: 'health' },
  { id: 's-mtn', brand: 'mtn', name: 'MTN Data', amount: 150, cycle: 'monthly', nextCharge: '2026-12-01', source: 'mtnmomo', sourceLabel: 'MTN MoMo', category: 'internet' },
  { id: 's-netflix', brand: 'netflix', name: 'Netflix', amount: 140, cycle: 'monthly', nextCharge: '2026-12-12', source: 'ecobank', sourceLabel: 'Ecobank card', category: 'streaming' },
  { id: 's-canva', brand: 'canva', name: 'Canva Pro', amount: 660, cycle: 'yearly', nextCharge: '2027-03-14', source: 'stanbic', sourceLabel: 'Stanbic card', category: 'ai-work' },
];

/**
 * One receipt's fade, from the shared progress `p` (0 Till roll, 1 Statement) toward `to`. The incoming one fades in
 * and scales 0.96 to 1 over the whole 200 ms; the outgoing one is gone by 150 ms. Reduced motion: a plain fade.
 */
function useFade(p: SharedValue<number>, to: SharedValue<number>, x: number, reduce: boolean) {
  return useAnimatedStyle(() => {
    const near = 1 - Math.abs(p.get() - x);
    if (reduce) return { opacity: near, transform: [{ scale: 1 }] };
    if (to.get() === x) {
      const e = ease(near);
      return { opacity: e, transform: [{ scale: 0.96 + 0.04 * e }] };
    }
    const t = Math.min(1, (1 - near) / 0.75);
    return { opacity: 1 - ease(t), transform: [{ scale: 1 }] };
  });
}

/**
 * K63 Receipt style: the real receipt at the size it is saved, on the canvas, and the switch pinned at the bottom.
 * Picking applies and saves at once; the preview changing is the confirmation (no toast, no Done).
 */
export default function ReceiptStylePage() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const today = useToday();
  const reduce = useReducedMotion();
  const saved = usePrefs((s) => s.receiptStyle) ?? 'tillroll';
  const subs = useSubscriptions();
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [statementH, setStatementH] = useState(0);
  const p = useSharedValue(at(saved));
  const to = useSharedValue(at(saved));
  const tillStyle = useFade(p, to, 0, reduce);
  const statementStyle = useFade(p, to, 1, reduce);

  // The five biggest plans, with the subtotals and the total worked from those rows so the sums hold.
  const plans = useMemo(() => {
    const top = [...subs].sort((a, b) => monthlyEquivalent(b) - monthlyEquivalent(a)).slice(0, 5);
    return top.length ? top : sample;
  }, [subs]);
  const month = new Date(today + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  // Full size when it fits; otherwise both scale so 24 stays clear above and below the taller Statement.
  const scale = stage.h && statementH ? Math.min(1, (stage.h - 48) / statementH, stage.w / RECEIPT_W) : 1;

  const pick = (o: (typeof OPTIONS)[number]) => {
    const next = styleOf(o);
    setPrefs({ receiptStyle: next });
    to.set(at(next));
    // One shared value: a second tap part-way turns it around from where it is.
    p.set(withTiming(at(next), { duration: reduce ? motion.fast : motion.base, easing: Easing.linear }));
  };

  const layer = { position: 'absolute' as const, top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center' as const, justifyContent: 'center' as const };

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: space.gutter, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack('/settings')} />
          <Text variant="heading" accessibilityRole="header" numberOfLines={1}>
            Receipt style
          </Text>
          <View style={{ width: 40 }} />
        </View>
      </View>

      {/* Both receipts stay mounted and centred; only their opacity and scale change. Always Paper here. */}
      <View style={{ flex: 1 }} onLayout={(e) => setStage({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} accessible accessibilityRole="image" accessibilityLabel={`${saved === 'statement' ? 'Statement' : 'Till roll'} receipt preview`}>
        <Animated.View pointerEvents="none" style={[layer, tillStyle]}>
          <Scaled width={RECEIPT_W} scale={scale}>
            <SummaryReceipt subs={plans} month={month} paper="paper" style="tillroll" onCanvas={{ page: c.canvas }} />
          </Scaled>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[layer, statementStyle]}>
          <Scaled width={RECEIPT_W} scale={scale} onHeight={setStatementH}>
            {/* On a dark canvas the ink stub takes the heroLine edge so it holds; never in a saved image. */}
            <SummaryReceipt subs={plans} month={month} paper="paper" style="statement" onCanvas={{ page: c.canvas, edge: c.heroLine }} />
          </Scaled>
        </Animated.View>
      </View>

      <View style={{ paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 28, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        <Segmented options={OPTIONS} value={saved === 'statement' ? 'Statement' : 'Till roll'} fill onChange={pick} />
      </View>
    </View>
  );
}
