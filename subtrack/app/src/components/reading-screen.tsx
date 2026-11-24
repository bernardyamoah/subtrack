import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Mascot } from '@/components/mascot';
import { bigFigure, CardStack, Message, useStackColors } from '@/components/onboarding';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { accent, fonts, layout, motion, radius, space } from '@/theme/tokens';

const out = Easing.bezier(...motion.easing.out);
const inOut = Easing.bezier(...motion.easing.inOut);

/** The bar: a share filled, Gmail not answering yet (a chunk travels the track), or stopped where it got to. */
export type ScanBar = { share: number } | { waiting: true } | { stopped: number };
/** One find in the list under the stack. */
export type ScanFind = { id: string; brand: string; name: string; amount: string };
/** What the grey card behind shows: the senders we read, the Gmail account being asked, or the message being read. */
export type ScanNear =
  | { kind: 'senders' }
  | { kind: 'account'; email: string }
  | { kind: 'message'; key: string; brand?: string; from: string; when: string; subject?: string; text: string };

const SENDERS = ['mtnmomo', 'telecelcash', 'ecobank', 'gcb', 'mtn'];

/** The value, changed at most once every `ms`, so a fast stream of emails can still be read (BRIEF.md › S). */
export function useThrottled<T>(value: T, ms: number) {
  const [shown, setShown] = useState(value);
  const last = useRef(0);
  useEffect(() => {
    const wait = Math.max(0, last.current + ms - Date.now());
    const t = setTimeout(() => {
      last.current = Date.now();
      setShown(value);
    }, wait);
    return () => clearTimeout(t);
  }, [value, ms]);
  return shown;
}

/** The big count: each new number rises 14 px into place (180 ms ease-out), like a ticker. */
const tick = () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: 14 }] },
    animations: {
      opacity: withTiming(1, { duration: 180, easing: out }),
      transform: [{ translateY: withTiming(0, { duration: 180, easing: out }) }],
    },
  };
};

/** A find drops onto the top of the list: from 12 px above, fading in (240 ms ease-out). */
const drop = () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: -12 }] },
    animations: {
      opacity: withTiming(1, { duration: motion.base, easing: out }),
      transform: [{ translateY: withTiming(0, { duration: motion.move, easing: out }) }],
    },
  };
};

/** The 12 px bar on the ink card. A fill that slides in from the left (its round end stays round), or the waiting chunk. */
export function ScanBarView({ bar, height = 12 }: { bar: ScanBar; height?: number }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const [trackW, setTrackW] = useState(0);
  const waiting = 'waiting' in bar;
  const share = 'share' in bar ? bar.share : 'stopped' in bar ? bar.stopped : 0;
  // Off to the left until the track is measured; the first measured share is set, later ones move 200 ms.
  const fillX = useSharedValue(-10000);
  const placed = useRef(false);
  useEffect(() => {
    if (!trackW) return;
    const to = -(1 - Math.min(1, share)) * trackW;
    fillX.set(placed.current && !reduce ? withTiming(to, { duration: motion.base, easing: out }) : to);
    placed.current = true;
  }, [share, trackW, reduce, fillX]);
  const fill = useAnimatedStyle(() => ({ transform: [{ translateX: fillX.get() }] }));
  const slide = useSharedValue(0);
  useEffect(() => {
    if (reduce || !waiting) {
      cancelAnimation(slide);
      slide.set(reduce ? 0.5 : 0);
      return;
    }
    slide.set(withRepeat(withTiming(1, { duration: 1200, easing: inOut }), -1, true));
  }, [slide, reduce, waiting]);
  const chunk = useAnimatedStyle(() => ({ width: trackW * 0.3, transform: [{ translateX: slide.get() * trackW * 0.7 }] }));
  const r = height / 2;
  return (
    <View onLayout={(e) => setTrackW(e.nativeEvent.layout.width)} style={{ height, borderRadius: r, backgroundColor: c.heroFill, overflow: 'hidden' }}>
      {/* Both always mounted, shown in turn: one view never carries the other's animated style (the Android bug fixed in 1.0.21). */}
      <Animated.View style={[{ flex: 1, borderRadius: r, backgroundColor: 'stopped' in bar ? '#55555B' : accent.sun, opacity: waiting ? 0 : 1 }, fill]} />
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: r, backgroundColor: accent.sun, opacity: waiting ? 1 : 0 }, chunk]} />
    </View>
  );
}

/** One find: logo, name, amount. A plain row; the count on the ink card is the loud thing. */
function FoundRow({ find, first }: { find: ScanFind; first: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 14, paddingHorizontal: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.hairline }}>
      <BrandIcon slug={find.brand} label={find.name} size={36} />
      <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>
        {find.name}
      </Text>
      <Text variant="body">{find.amount}</Text>
    </View>
  );
}

function NearCard({ near }: { near: ScanNear }) {
  const colors = useStackColors();
  const fg = colors.near.fg;
  if (near.kind === 'message')
    return (
      <Animated.View key={near.key} entering={FadeIn.duration(motion.fast)}>
        <Message brand={near.brand} from={near.from} when={near.when} subject={near.subject} text={near.text} lines={near.subject ? 2 : 3} fg={fg} />
      </Animated.View>
    );
  if (near.kind === 'account')
    return (
      <Animated.View key="account" entering={FadeIn.duration(motion.fast)} style={{ paddingTop: 14, paddingHorizontal: 16, paddingBottom: 18, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon ios="envelope" android="mail" size={18} color={fg} />
          <Text variant="body" color={fg} style={{ fontFamily: fonts.bodySemi }}>
            Gmail
          </Text>
        </View>
        <Text variant="bodyRegular" color={fg} numberOfLines={1} style={{ lineHeight: 20, minHeight: 60 }}>
          {near.email}
        </Text>
      </Animated.View>
    );
  return (
    <View style={{ paddingTop: 14, paddingHorizontal: 16, paddingBottom: 18, gap: 10 }} accessible accessibilityLabel="Your texts: mobile money and bank alerts">
      <Text variant="body" color={fg} style={{ fontFamily: fonts.bodySemi }}>
        Your texts
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {SENDERS.map((s) => (
          <BrandIcon key={s} slug={s} size={36} outline="transparent" />
        ))}
      </View>
    </View>
  );
}

/**
 * S · Scan (BRIEF.md › S): the onboarding stack keeps reading. Behind, what is being read (the senders, the Gmail
 * account, or the message itself); in front, the ink card with "N found", the sun bar and how far in; under it the
 * finds, newest on top; one quiet button at the foot. Used for the texts, their replay, Gmail, done and stopped.
 */
export function ScanView({
  caption,
  found,
  bar,
  count,
  right,
  near,
  finds,
  foot,
  action,
}: {
  caption: string;
  found: number;
  bar: ScanBar;
  count: string;
  right?: string;
  near: ScanNear;
  finds: ScanFind[];
  /** The button at the foot; none keeps an empty slot so nothing shifts. */
  foot?: { label: string; onPress: () => void };
  /** The card's one sun action (Try again). */
  action?: { label: string; onPress: () => void };
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();

  // The list moves as one: when a row lands on top, the column starts one row higher and eases down into place
  // (220 ms ease-out). One transform on one view, so rows never overlap mid-move. Reduced motion: no slide.
  const lift = useSharedValue(0);
  const slideIn = (h: number) => {
    if (reduce) return;
    lift.set(-h);
    lift.set(withTiming(0, { duration: 220, easing: out }));
  };
  const column = useAnimatedStyle(() => ({ transform: [{ translateY: lift.get() }] }));

  return (
    <View style={{ flex: 1, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, paddingHorizontal: space.gutter }}>
      <View style={{ flex: 1, gap: 20, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        <CardStack
          back={[
            { tone: 'far', inset: 50, radius: 18 },
            { tone: 'near', inset: 20, radius: 22, content: <NearCard near={near} /> },
          ]}
          front={
            <>
              <View style={{ gap: 4 }}>
                <Text variant="caption" color={c.heroSoft}>
                  {caption}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${found} found so far`}>
                  <View style={{ height: bigFigure.lineHeight, overflow: 'hidden' }}>
                    <Animated.View key={found} entering={reduce ? FadeIn.duration(motion.fast) : tick}>
                      <Text color={c.heroInk} style={[bigFigure, { fontVariant: ['tabular-nums'] }]}>
                        {found}
                      </Text>
                    </Animated.View>
                  </View>
                  <Text color={c.heroInk} style={bigFigure}>
                    found
                  </Text>
                </View>
              </View>
              <ScanBarView bar={bar} />
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <Text variant="body" color={c.heroSoft} style={{ flexShrink: 1, fontVariant: ['tabular-nums'] }} numberOfLines={1}>
                  {count}
                </Text>
                {right ? (
                  <Text variant="body" color={c.heroInk} style={{ fontVariant: ['tabular-nums'] }}>
                    {right}
                  </Text>
                ) : null}
              </View>
              {action ? (
                <Animated.View entering={FadeIn.duration(motion.base)}>
                  <Button tone="accent" label={action.label} onPress={action.onPress} />
                </Animated.View>
              ) : null}
            </>
          }
        />

        <View style={{ flex: 1, minHeight: 0, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
            {finds.length ? (
              <Animated.View style={column}>
                {finds.map((f, i) => (
                  <Animated.View key={f.id} entering={reduce ? FadeIn.duration(motion.base) : drop} onLayout={i === 0 ? (e) => slideIn(e.nativeEvent.layout.height) : undefined}>
                    <FoundRow find={f} first={i === 0} />
                  </Animated.View>
                ))}
              </Animated.View>
            ) : (
              // Nothing yet: Stack looks, at sm in the row (still; sm never animates).
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 }}>
                <Mascot state="searching" size="sm" />
                <Text variant="body" soft>
                  None yet
                </Text>
              </View>
            )}
          </View>
        </View>
        {foot ? <Button tone="secondary" label={foot.label} onPress={foot.onPress} /> : <View style={{ height: 52 }} />}
      </View>
    </View>
  );
}
