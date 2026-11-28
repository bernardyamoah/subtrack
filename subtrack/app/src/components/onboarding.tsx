import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Pressable, Text as Span, ScrollView, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button, type ButtonIcon, type ButtonTone } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { accent, fonts, layout, motion, radius, space } from '@/theme/tokens';

// Onboarding: Stack (BRIEF.md › O). One stack runs from the launcher icon to Results: grey cards behind (what we
// read), the ink card in front (what we keep). The icon's yellow bar is the step progress in the nav.

const out = Easing.bezier(...motion.easing.out);

// ── Re-dealing the stack (BRIEF.md › O, step motion) ─────────────────────────────────────────────
// Each step opens by re-dealing the stack: the ink card holds still (the steps crossfade over one mesh, so it never
// seems to move), the grey cards behind rise out from under it, then the card's contents, the title, what belongs
// to it and the button follow, 40 ms apart. Leaving a step (back) plays it the other way, faster. Transform and
// opacity only, ease-out, each move under 300 ms. Reduced motion: opacity only, no stagger.
// Only steps built on OnboardingStep deal; Welcome, Scanning and Results keep their own motion.
const Deal = createContext(false);

/** When each part of a step arrives, in ms after the step mounts. */
const AT = { far: 0, near: 40, front: 80, title: 120, body: 160, action: 200 } as const;
const RISE = { card: 20, content: 8 } as const;

/** Where a part of the deal comes from: below (`y`), the side (`x`), smaller (`scale`). */
type From = { y?: number; x?: number; scale?: number };

/** One part of the deal: from `from` with opacity at `at` ms; leaves the way it came in 150 ms. */
function dealt(at: number, from: From, reduce: boolean) {
  const x = reduce ? 0 : (from.x ?? 0);
  const y = reduce ? 0 : (from.y ?? 0);
  const s = reduce ? 1 : (from.scale ?? 1);
  const wait = reduce ? 0 : at;
  const entering = () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateX: x }, { translateY: y }, { scale: s }] },
      animations: {
        opacity: withDelay(wait, withTiming(1, { duration: motion.base, easing: out })),
        transform: [
          { translateX: withDelay(wait, withTiming(0, { duration: motion.move, easing: out })) },
          { translateY: withDelay(wait, withTiming(0, { duration: motion.move, easing: out })) },
          { scale: withDelay(wait, withTiming(1, { duration: motion.move, easing: out })) },
        ],
      },
    };
  };
  const exiting = () => {
    'worklet';
    return {
      initialValues: { opacity: 1, transform: [{ translateY: 0 }] },
      animations: {
        opacity: withTiming(0, { duration: motion.fast, easing: out }),
        transform: [{ translateY: withTiming(y, { duration: motion.fast, easing: out }) }],
      },
    };
  };
  return { entering, exiting };
}

/**
 * A part of a dealing step, arriving at `at` ms: up `by` px by default, or from the side (`x`) or smaller (`scale`).
 * Anywhere else, a plain view. The steps' own stack stories (BRIEF.md › O, stack stories) are built from these.
 */
export function Dealt({ at, by = RISE.content, x, scale, children, style }: { at: number; by?: number; x?: number; scale?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const deal = useContext(Deal);
  const reduce = useReducedMotion();
  if (!deal) return <View style={style}>{children}</View>;
  const { entering, exiting } = dealt(at, { y: by, x, scale }, reduce);
  return (
    <Animated.View entering={entering} exiting={exiting} style={style}>
      {children}
    </Animated.View>
  );
}

/** True from `at` ms after a dealing step mounts (at once elsewhere, or with reduced motion). */
export function useBeat(at: number) {
  const deal = useContext(Deal);
  const reduce = useReducedMotion();
  const [on, setOn] = useState(!deal || reduce);
  useEffect(() => {
    if (on) return;
    const t = setTimeout(() => setOn(true), at);
    return () => clearTimeout(t);
  }, [on, at]);
  return on;
}

/**
 * A run of words inside a message, read at `at` ms: a sun marker behind what we keep, or, with `dim`, faded to 40%
 * for what we leave. It switches in one step: a marker can't sweep through a line of text in React Native.
 */
export function Mark({ at, dim, fg, children }: { at: number; dim?: boolean; fg: string; children: ReactNode }) {
  const on = useBeat(at);
  return <Span style={on ? (dim ? { color: `${fg}66` } : { backgroundColor: `${accent.sun}D9` }) : undefined}>{children}</Span>;
}

/** Onboarding's title: 32 / 36 at -0.9, pushed past the system title (28) for these screens only. */
export const titleStyle = { fontFamily: fonts.display, fontSize: 32, lineHeight: 36, letterSpacing: -0.9 } as const;
/** Scanning and Results figures: 48 (the system display is 40). */
export const bigFigure = { fontFamily: fonts.display, fontSize: 48, lineHeight: 52, letterSpacing: -1.4 } as const;

/**
 * "Step 2 of 4" → 0.5; anything else → null. `within` (0 to 1) places the bar part-way into the step, for a step
 * that runs over several screens (the iOS Shortcut setup): 0.5 on "Step 2 of 4" → 0.375.
 */
const parse = (step?: string, within?: number) => {
  const m = step ? /(\d+)\D+(\d+)/.exec(step) : null;
  if (!m) return null;
  const n = Number(m[1]);
  return (within === undefined ? n : n - 1 + within) / Number(m[2]);
};

// Where the bar stood on the step before, so the next step's bar grows from there.
let lastShare = 0;
const PILL_W = 64;
const TRACK_W = PILL_W - 10;

/**
 * Step progress: a 64 x 16 ink pill (the icon's card) holding the yellow fill (its bar). The fill grows from the
 * last step's share in 200 ms on `out`; under reduced motion it just sits at the new share. Read out as the label.
 */
export function StepPill({ step, within }: { step: string; within?: number }) {
  const { c, mode } = useTheme();
  const reduce = useReducedMotion();
  const share = parse(step, within) ?? 0;
  const x = useSharedValue(-(1 - (reduce ? share : lastShare)) * TRACK_W);
  useEffect(() => {
    x.set(withTiming(-(1 - share) * TRACK_W, { duration: reduce ? 0 : motion.base, easing: out }));
    lastShare = share;
  }, [share, reduce, x]);
  const fill = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <View accessible accessibilityLabel={step} style={{ width: PILL_W, height: 16, borderRadius: 8, backgroundColor: c.hero, borderWidth: mode === 'dark' ? 1 : 0, borderColor: c.heroLine, justifyContent: 'center', alignItems: 'center' }}>
      <View style={{ width: TRACK_W, height: 6, borderRadius: 3, backgroundColor: c.heroFill, overflow: 'hidden' }}>
        <Animated.View style={[{ width: TRACK_W, height: 6, borderRadius: 3, backgroundColor: accent.sun }, fill]} />
      </View>
    </View>
  );
}

/** A quiet text button under the main action (48 high). */
export function QuietLink({ label, onPress, role = 'button' }: { label: string; onPress: () => void; role?: 'button' | 'link' }) {
  return (
    <Pressable accessibilityRole={role} onPress={onPress} style={({ pressed }) => ({ minHeight: 48, minWidth: 160, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Text variant="body" style={{ fontFamily: fonts.bodySemi }}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * One onboarding step: back and the step pill, the hero (the stack, or the mascot) centred in the room above, then
 * the title under it, anything that belongs to the title (a list, a strip), and the action with an optional quiet
 * link. Transparent: the onboarding layout draws the mesh behind every step, so it holds still between them.
 */
export function OnboardingStep({
  step,
  title,
  hero,
  children,
  action,
  onAction,
  actionTone,
  actionIcon,
  disabled,
  secondary,
  back = true,
  within,
  onBack,
}: {
  step?: string;
  /** How far into a multi-screen step this screen is (0 to 1): the pill fills part-way. */
  within?: number;
  /** Back does something else first (a pager's previous page). */
  onBack?: () => void;
  title: string;
  hero?: ReactNode;
  children?: ReactNode;
  action?: string;
  onAction?: () => void;
  actionTone?: ButtonTone;
  actionIcon?: ButtonIcon;
  disabled?: boolean;
  secondary?: ReactNode;
  back?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Deal.Provider value>
      <View style={{ flex: 1, paddingTop: insets.top + 8 }}>
        <View style={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', flex: 1 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, paddingHorizontal: space.gutter }}>
            {back ? <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={onBack ?? (() => goBack('/onboarding'))} /> : <View />}
            {step ? <StepPill step={step} within={within} /> : null}
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: space.gutter }} showsVerticalScrollIndicator={false}>
            <View style={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 24 }}>{hero}</View>
            <View style={{ gap: 24 }}>
              <Dealt at={AT.title}>
                <Text accessibilityRole="header" style={titleStyle}>
                  {title}
                </Text>
              </Dealt>
              {children ? <Dealt at={AT.body}>{children}</Dealt> : null}
            </View>
          </ScrollView>
          {action || secondary ? (
            <Dealt at={AT.action} style={{ paddingHorizontal: space.gutter, paddingTop: 24, paddingBottom: insets.bottom + (secondary ? 12 : 24), gap: 4, alignItems: 'center' }}>
              {action && onAction ? (
                <View style={{ alignSelf: 'stretch' }}>
                  <Button label={action} onPress={onAction} disabled={disabled} tone={actionTone} icon={actionIcon} />
                </View>
              ) : null}
              {secondary}
            </Dealt>
          ) : null}
        </View>
      </View>
    </Deal.Provider>
  );
}

/** A grey card behind the ink card. `near` is the icon's near grey (k-stack-1), `far` its far grey (k-stack-3). */
export type BackCard = { tone: 'near' | 'far' | 'stack2' | 'stack4'; inset: number; radius: number; content?: ReactNode; tab?: number; /** On a dealing step: when (ms) and how far (px) it rises. */ at?: number; by?: number };

/** How far each card runs on under the one in front of it, so no gap shows while it moves. */
const UNDER = 24;

export function useStackColors() {
  const { c } = useTheme();
  return {
    near: { bg: c.stack1, fg: c.onStackNear },
    stack2: { bg: c.stack2, fg: c.onStackNear },
    far: { bg: c.stack3, fg: c.onStackFar },
    stack4: { bg: c.stack4, fg: c.onStackFar },
  };
}

/**
 * The stack: grey cards behind, farthest first, each running on under the next, then the ink card in front. A card
 * with no content shows a plain tab (`tab` high, 16 by default).
 */
export function CardStack({ back, front, frontStyle, staged }: { back: BackCard[]; front: ReactNode; frontStyle?: StyleProp<ViewStyle>; /** The front stages its own parts (a step's stack story), so it isn't dealt as one. */ staged?: boolean }) {
  const { c, mode } = useTheme();
  const colors = useStackColors();
  const deal = useContext(Deal);
  return (
    <View>
      {back.map((b, i) => (
        <Dealt
          key={i}
          // The farthest card first, each from under the one in front of it.
          at={b.at ?? (i === back.length - 1 ? AT.near : AT.far)}
          by={b.by ?? RISE.card}
          style={{
            marginHorizontal: b.inset,
            backgroundColor: colors[b.tone].bg,
            borderTopLeftRadius: b.radius,
            borderTopRightRadius: b.radius,
            borderCurve: 'continuous',
            paddingBottom: UNDER,
            marginBottom: -UNDER,
            minHeight: b.content ? undefined : (b.tab ?? 16) + UNDER,
          }}>
          {b.content}
        </Dealt>
      ))}
      {/* The ink card holds still; on a dealing step only what it holds rises in. */}
      <View style={[{ backgroundColor: c.hero, borderRadius: radius.xl, borderCurve: 'continuous', padding: 20, gap: 16, borderWidth: mode === 'dark' ? 1 : 0, borderColor: c.heroLine }, frontStyle]}>
        {deal && !staged ? (
          <Dealt at={AT.front} style={{ gap: 16 }}>
            {front}
          </Dealt>
        ) : (
          front
        )}
      </View>
    </View>
  );
}

/**
 * The raw message or email on the near card: the sender's logo and name, the time, then the text as it came.
 * `subject` is an email's subject line.
 */
export function Message({
  brand,
  from,
  when,
  text,
  subject,
  fg,
  lines,
  body,
  whenAt,
}: {
  brand?: string;
  from: string;
  when: string;
  text: string;
  /** The text with its marks (`Mark`), shown in place of `text`; `text` stays what's read out. */
  body?: ReactNode;
  /** Mark the time at this beat (ms), as one of the facts we keep. */
  whenAt?: number;
  subject?: string;
  fg: string;
  /** Clip long texts so the stack keeps its height while messages change. */ lines?: number;
}) {
  return (
    <View style={{ paddingTop: 14, paddingHorizontal: 16, paddingBottom: 18, gap: 8 }} accessible accessibilityLabel={`${from}, ${when}. ${subject ? subject + '. ' : ''}${text}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {brand ? <BrandIcon slug={brand} label={from} size={18} outline="transparent" /> : null}
        <Text variant="body" color={fg} style={{ flex: 1, fontFamily: fonts.bodySemi }} numberOfLines={1}>
          {from}
        </Text>
        <Text variant="body" color={fg}>
          {whenAt === undefined ? (
            when
          ) : (
            <Mark at={whenAt} fg={fg}>
              {when}
            </Mark>
          )}
        </Text>
      </View>
      {subject ? (
        <Text variant="body" color={fg} style={{ fontFamily: fonts.bodySemi }}>
          {subject}
        </Text>
      ) : null}
      <Text variant="bodyRegular" color={fg} style={{ lineHeight: 20, minHeight: lines ? lines * 20 : undefined }} numberOfLines={lines}>
        {body ?? text}
      </Text>
    </View>
  );
}

/** A strip of the senders or receipts we read: one row of real logos under a caption label, sized to fit. */
export function LogoStrip({ label, slugs }: { label: string; slugs: string[] }) {
  const { width } = useWindowDimensions();
  const room = Math.min(width, layout.maxWidth) - space.gutter * 2;
  const gap = 8;
  const size = Math.min(36, Math.floor((room - gap * (slugs.length - 1)) / slugs.length));
  return (
    <View style={{ gap: 12 }}>
      <Text variant="caption" soft>
        {label}
      </Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }} accessible accessibilityLabel={`${label}: ${slugs.length} examples`}>
        {slugs.map((s) => (
          <BrandIcon key={s} slug={s} size={size} />
        ))}
      </View>
    </View>
  );
}

/** The ink card's "what we keep" figure and its chips, shared by the SMS and Gmail steps. */
export function KeepCard({
  figure,
  chips,
  label = 'All we keep',
  a11y,
  at,
}: {
  figure: string;
  chips: string[];
  label?: string;
  a11y: string;
  /** On a dealing step: when the figure and each chip land (ms), each just after its fact is marked. */ at?: { figure: number; chips: number[] };
}) {
  const { c } = useTheme();
  const when = at ?? { figure: AT.front, chips: chips.map(() => AT.front) };
  return (
    <View style={{ gap: 16 }} accessible accessibilityLabel={a11y}>
      <View style={{ gap: 4 }}>
        <Dealt at={Math.max(0, when.figure - 40)}>
          <Text variant="caption" color={c.heroSoft}>
            {label}
          </Text>
        </Dealt>
        <Dealt at={when.figure}>
          <Text variant="display" color={c.heroInk}>
            {figure}
          </Text>
        </Dealt>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {chips.map((l, i) => (
          <Dealt key={l} at={when.chips[i] ?? when.figure} by={0} scale={0.96}>
            <HeroChip label={l} />
          </Dealt>
        ))}
      </View>
    </View>
  );
}

/** A `heroFill` chip on the ink card at onboarding's size (28 high, body text). */
export function HeroChip({ label, tone = 'hero' }: { label: string; tone?: 'hero' | 'sun' }) {
  const { c } = useTheme();
  return (
    <View style={{ height: 28, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: tone === 'sun' ? accent.sun : c.heroFill, justifyContent: 'center' }}>
      <Text variant="body" color={tone === 'sun' ? accent.onSun : c.heroInk} style={{ fontFamily: fonts.bodySemi }}>
        {label}
      </Text>
    </View>
  );
}
