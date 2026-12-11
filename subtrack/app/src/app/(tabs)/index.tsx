import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import { BackHandler, Linking, Pressable, ScrollView, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, FadeInDown, FadeOutDown, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { CountUp } from '@/components/count-up';
import { Icon } from '@/components/icon';
import { MonthRing } from '@/components/month-ring';
import { NumberRoll } from '@/components/number-roll';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { TAB_H } from '@/components/tab-bar';
import { TextSwap } from '@/components/text-swap';
import { showToast } from '@/components/toast';
import { cancelLink } from '@/data/cancel-links';
import { markRead, pruneKeptNeeds, useNotifications } from '@/data/notifications';
import { usePrefs } from '@/data/prefs';
import { setAmountsHidden, useAmountsHidden } from '@/data/privacy';
import { useSafe } from '@/data/safe';
import { timesOf, useExpenses, useRecentTwice } from '@/data/spending';
import { usePending, useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { yearlySaving } from '@/domain/cut-list';
import { recentRise } from '@/domain/history';
import { cedi, daysUntil, leftAfter, monthRing, ringDayLabel, withoutPlan } from '@/domain/money';
import { centreSlots, fitFont } from '@/domain/rings';
import { nextPayday } from '@/domain/safe';
import { twiceLabel } from '@/domain/spending';
import { weekdayDate } from '@/domain/today';
import { onTrial } from '@/domain/trials';
import type { Subscription } from '@/domain/types';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { fonts, layout, motion, radius } from '@/theme/tokens';

// Home on Aave (DESIGN.md top block; Pencil "App · Aave", Home light/dark). A light canvas with the month ring as its
// one loud element: what's left to pay in the middle, every charge on its day round the edge. Under it one stacked
// card for what needs a look and the next three charges. Drag along the ring to see what's left after a day; long-press
// a logo or an Up next row to preview cancelling that plan. Empty: the same header over three ways to start.

const per = { weekly: 'a week', monthly: 'a month', yearly: 'a year' } as const;
const inDays = (d: number) => (d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`);
type Glyph = Pick<ComponentProps<typeof Icon>, 'ios' | 'android'>;
const page = { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' } as const;
const out = Easing.bezier(...motion.easing.out);

/** A 40 round button in the header. */
function HeaderButton({ ios, android, label, dot, onPress }: Glyph & { label: string; dot?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <PressCard onPress={onPress} accessibilityLabel={label} hitSlop={4} fill={c.aFill} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}>
      <Icon ios={ios} android={android} size={20} color={c.aText} />
      {dot && <View style={{ position: 'absolute', top: 8, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: c.aViolet }} />}
    </PressCard>
  );
}

/** The month as a plain label (not a picker, so no chevron), with the eye and the bell on the right. */
function Header({ month }: { month: string }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const hidden = useAmountsHidden();
  const { unread } = useNotifications();
  return (
    <View style={[page, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20, paddingTop: insets.top + 20 }]}>
      <Text variant="body" color={c.aText} accessibilityRole="header" style={{ fontSize: 28, lineHeight: 34, letterSpacing: -1 }}>
        {month}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <HeaderButton
          ios={hidden ? 'eye.slash' : 'eye'}
          android={hidden ? 'visibility_off' : 'visibility'}
          label={hidden ? 'Show amounts' : 'Hide amounts'}
          onPress={() => {
            setAmountsHidden(!hidden);
            showToast(hidden ? 'Amounts showing' : 'Amounts hidden');
          }}
        />
        <HeaderButton ios="bell" android="notifications" dot={unread > 0} label={unread ? `Notifications, ${unread} unread` : 'Notifications'} onPress={() => router.push('/notifications')} />
      </View>
    </View>
  );
}

/** Safe to spend today as a pill under the figure; nothing without a balance to work it from. */
/** `payday`: the next payday's date, when one is set; it goes on its own line under the pill, so the pill never wraps. */
function SafePill({ payday }: { payday: string | null }) {
  const { c } = useTheme();
  const { ready, safe } = useSafe();
  if (!ready) return null;
  const over = !!safe && safe.left < 0;
  const label = !safe ? 'Set payday' : over ? 'Over today' : `Safe today ${cedi(safe.left)}`;
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <Pressable
        onPress={() => router.push(safe ? '/safe' : '/safe/payday')}
        accessibilityRole="button"
        accessibilityLabel={over ? `Over today by ${cedi(-safe.left)}` : label}
        hitSlop={8}
        style={({ pressed }) => ({ height: 32, paddingHorizontal: 14, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: over ? c.aDangerSoft : c.aVioletSoft, opacity: pressed ? 0.7 : 1 })}>
        <Text variant="body" color={over ? c.aDanger : c.aVioletText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ fontSize: 13, lineHeight: 18 }}>
          {label}
        </Text>
      </Pressable>
      {safe && payday && (
        <Text variant="caption" color={c.aText3} numberOfLines={1} style={{ fontSize: 12, lineHeight: 16 }}>
          Payday {weekdayDate(payday)}
        </Text>
      )}
    </View>
  );
}

type Centre = { mode: 'month' | 'scrub' | 'day' | 'preview'; label: string; figure: number | null; sub: string };

/**
 * The dial's middle as fixed slots (see centreSlots), so nothing ever moves or overlaps: the label and sub line
 * crossfade in place (TextSwap); the figure slot crossfades between three centred layers (the month's count-up, a
 * rolling figure for a day, a scrub or a preview, and "Nothing due"); the Safe pill's slot is always kept and fades
 * out (and stops taking taps) away from the month. All motion is on the UI thread, no layout animation.
 */
function DialCentre({ centre, figureText, kind, left, month, size, pay }: { centre: Centre; figureText: string; kind: 'count' | 'roll' | 'none'; left: number; month: string; size: number; pay: string | null }) {
  const { c } = useTheme();
  const slots = centreSlots(size);
  const figureStyle = { fontFamily: fonts.body, fontSize: size, lineHeight: size + 4, letterSpacing: -size * 0.04 };
  // The rolling layer keeps its last figure while it fades out, and rolls from it next time.
  const [rolled, setRolled] = useState(() => cedi(left));
  if (kind === 'roll' && figureText !== rolled) setRolled(figureText);
  const fade = { duration: 150, easing: Easing.bezier(...motion.easing.out) };
  const count = useDerivedValue(() => withTiming(kind === 'count' ? 1 : 0, fade), [kind]);
  const roll = useDerivedValue(() => withTiming(kind === 'roll' ? 1 : 0, fade), [kind]);
  const none = useDerivedValue(() => withTiming(kind === 'none' ? 1 : 0, fade), [kind]);
  const pill = useDerivedValue(() => withTiming(centre.mode === 'month' ? 1 : 0, fade), [centre.mode]);
  const countStyle = useAnimatedStyle(() => ({ opacity: count.get() }));
  const rollStyle = useAnimatedStyle(() => ({ opacity: roll.get() }));
  const noneStyle = useAnimatedStyle(() => ({ opacity: none.get() }));
  const pillStyle = useAnimatedStyle(() => ({ opacity: pill.get() }));
  const layer = { position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' } as const;
  const shownPill = centre.mode === 'month';
  return (
    <View style={{ width: 220, alignItems: 'center', gap: slots.gap }}>
      <TextSwap value={centre.label} color={c.aText3} style={{ fontSize: 13, lineHeight: slots.label }} />
      <View style={{ height: slots.figure, alignSelf: 'stretch' }}>
        <Animated.View pointerEvents="none" importantForAccessibility={kind === 'count' ? 'auto' : 'no-hide-descendants'} accessibilityElementsHidden={kind !== 'count'} style={[layer, countStyle]}>
          <CountUp value={left} color={c.aText} style={figureStyle} replay={month} />
        </Animated.View>
        <Animated.View pointerEvents="none" importantForAccessibility={kind === 'roll' ? 'auto' : 'no-hide-descendants'} accessibilityElementsHidden={kind !== 'roll'} style={[layer, rollStyle]}>
          <NumberRoll text={rolled} color={c.aText} style={figureStyle} />
        </Animated.View>
        <Animated.View pointerEvents="none" importantForAccessibility={kind === 'none' ? 'auto' : 'no-hide-descendants'} accessibilityElementsHidden={kind !== 'none'} style={[layer, noneStyle]}>
          <Text variant="body" color={c.aText} style={{ fontSize: 20, lineHeight: 26 }}>
            Nothing due
          </Text>
        </Animated.View>
      </View>
      <TextSwap value={centre.sub} color={c.aText3} style={{ fontSize: 12, lineHeight: slots.sub }} />
      <Animated.View
        pointerEvents={shownPill ? 'box-none' : 'none'}
        importantForAccessibility={shownPill ? 'auto' : 'no-hide-descendants'}
        accessibilityElementsHidden={!shownPill}
        style={[{ height: slots.pill, paddingTop: 10, alignItems: 'center' }, pillStyle]}>
        <SafePill payday={pay} />
      </Animated.View>
    </View>
  );
}

type Need = { key: string; title: string; detail: string; href: Href; /** The swipe-left word: what opening it does. */ act: string; sub?: Subscription };

const clamp = (n: number, lo: number, hi: number) => {
  'worklet';
  return Math.min(hi, Math.max(lo, n));
};

/**
 * What needs you, one ink card at a time on a stacked deck. Swipe right to keep it for now (it stays away until
 * the situation changes), left to act on it; a tap opens it too. The card tilts up to 8deg with the drag (none
 * under reduced motion) and a Keep or act pill shows under the deck once the drag passes 30%.
 */
function NeedsDeck({ needs }: { needs: Need[] }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  const w = useSharedValue(320);
  const pressed = useSharedValue(0);
  const n = needs[0];
  const open = () => {
    haptic.press();
    router.push(n.href);
  };
  // Kept needs go in the same seen list as read notifications, so they stay away across launches.
  const keep = () => {
    haptic.select();
    markRead([`need:${n.key}`]);
  };
  // A kept card stays off to the side until the next one replaces it; an opened one slides back for when you return.
  useEffect(() => x.set(0), [n.key, x]);
  const decide = (dir: number) => {
    if (dir > 0) return keep();
    x.set(0);
    open();
  };

  const pan = Gesture.Pan()
    .runOnJS(GESTURE_JS)
    .activeOffsetX([-10, 10])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      'worklet';
      x.set(e.translationX);
    })
    .onEnd((e) => {
      'worklet';
      const far = Math.abs(e.translationX) > w.get() * 0.3;
      const commit = far || (Math.abs(e.velocityX) > 800 && Math.abs(e.translationX) > 20);
      // A flick goes the way it was thrown, even if the finger drifted back first.
      const dir = far ? Math.sign(e.translationX) : Math.sign(e.velocityX);
      if (!commit) x.set(withTiming(0, { duration: 180 }));
      else if (reduce) toJS(decide, dir);
      else x.set(withTiming(dir * w.get() * 1.2, { duration: 180 }, (done) => done && toJS(decide, dir)));
    });
  // Press feedback as PressCard's: 0.97 in 120ms, back in 160ms; the tap and the swipe both start from it.
  const tap = Gesture.Tap()
    .runOnJS(GESTURE_JS)
    .onBegin(() => {
      'worklet';
      pressed.set(withTiming(1, { duration: motion.press, easing: out }));
    })
    .onFinalize(() => {
      'worklet';
      pressed.set(withTiming(0, { duration: motion.release, easing: out }));
    })
    .onEnd(() => {
      'worklet';
      toJS(open);
    });

  const card = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { rotate: `${reduce ? 0 : clamp((x.get() / w.get()) * 16, -8, 8)}deg` }, { scale: reduce ? 1 : 1 - pressed.get() * (1 - motion.pressScale) }],
  }));
  const keepHint = useAnimatedStyle(() => ({ opacity: clamp((x.get() / w.get() - 0.3) / 0.1, 0, 1) }));
  const actHint = useAnimatedStyle(() => ({ opacity: clamp((-x.get() / w.get() - 0.3) / 0.1, 0, 1) }));
  const hint = { height: 24, paddingHorizontal: 10, borderRadius: radius.pill, justifyContent: 'center' } as const;

  return (
    <View style={{ marginHorizontal: 16, paddingBottom: 16 }}>
      {needs.length > 2 && <View style={{ position: 'absolute', left: 24, right: 24, top: 16, bottom: 0, borderRadius: 20, backgroundColor: c.aFill, opacity: 0.5 }} />}
      {needs.length > 1 && <View style={{ position: 'absolute', left: 12, right: 12, top: 8, bottom: 8, borderRadius: 20, backgroundColor: c.aFill }} />}
      <GestureDetector gesture={Gesture.Race(pan, tap)}>
        <Animated.View
          onLayout={(e) => w.set(e.nativeEvent.layout.width)}
          accessible
          accessibilityRole="button"
          accessibilityLabel={`${n.title}. ${n.detail}. 1 of ${needs.length}`}
          accessibilityActions={[{ name: 'activate' }, { name: 'keep', label: 'Keep' }, { name: 'open', label: 'Open' }]}
          onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'keep' ? keep() : open())}
          style={[{ backgroundColor: c.aInk, borderRadius: 20, borderCurve: 'continuous', paddingVertical: 14, paddingHorizontal: 16, minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12 }, card]}>
          {n.sub ? (
            <BrandIcon slug={n.sub.brand} label={n.sub.name} size={36} outline="transparent" />
          ) : (
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.aViolet, alignItems: 'center', justifyContent: 'center' }}>
              <Icon ios="tray" android="inbox" size={18} color={c.aOnViolet} />
            </View>
          )}
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="body" color={c.aOnInk} numberOfLines={1}>
              {n.title}
            </Text>
            <Text variant="caption" color={c.aOnInk} numberOfLines={1} style={{ fontSize: 12, lineHeight: 16, opacity: 0.7 }}>
              {n.detail}
            </Text>
          </View>
          <Text variant="caption" color={c.aOnInk} style={{ fontSize: 12, lineHeight: 16, opacity: 0.7 }}>
            1 of {needs.length}
          </Text>
        </Animated.View>
      </GestureDetector>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: -24, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Animated.View style={[hint, { backgroundColor: c.aDangerSoft }, actHint]}>
          <Text variant="body" color={c.aDanger} style={{ fontSize: 12, lineHeight: 16 }}>
            {n.act}
          </Text>
        </Animated.View>
        {/* No soft success token on Aave yet: the success colour at 12%. */}
        <Animated.View style={[hint, { backgroundColor: `${c.aSuccess}1F` }, keepHint]}>
          <Text variant="body" color={c.aSuccess} style={{ fontSize: 12, lineHeight: 16 }}>
            Keep
          </Text>
        </Animated.View>
      </View>
    </View>
  );
}

/** One upcoming charge as a flat row: logo, name, when, amount. A long press previews cancelling it. */
function UpNextRow({ sub, today, first, onLongPress }: { sub: Subscription; today: string; first: boolean; onLongPress: () => void }) {
  const { c } = useTheme();
  const d = daysUntil(sub.nextCharge, today);
  const date = new Date(sub.nextCharge + 'T00:00:00Z');
  const when = d <= 1 ? (d === 0 ? 'Today' : 'Tomorrow') : `${date.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })} ${date.getUTCDate()}`;
  return (
    <PressCard
      onPress={() => router.push(`/sub/${sub.id}`)}
      onLongPress={onLongPress}
      delayLongPress={400}
      accessibilityLabel={`${sub.name}, ${cedi(sub.amount)}, ${when}`}
      accessibilityActions={[{ name: 'longpress', label: 'Preview cancelling' }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'longpress' && onLongPress()}
      fill="transparent"
      style={{ height: 52, borderRadius: 0, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.aHairline }}>
      <BrandIcon slug={sub.brand} label={sub.name} size={32} />
      <Text variant="body" color={c.aText} numberOfLines={1} style={{ flex: 1 }}>
        {sub.name}
      </Text>
      {d <= 1 ? (
        <View style={{ height: 24, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: c.aVioletSoft, justifyContent: 'center' }}>
          <Text variant="body" color={c.aVioletText} style={{ fontSize: 12, lineHeight: 16 }}>
            {when}
          </Text>
        </View>
      ) : (
        <Text variant="caption" color={c.aText3} style={{ fontSize: 12, lineHeight: 16 }}>
          {when}
        </Text>
      )}
      <Text variant="body" color={c.aText}>
        {cedi(sub.amount)}
      </Text>
    </PressCard>
  );
}

/** Empty Home: three ways to start, scanning texts first. */
function StartCard({ ios, android, title, sub, loud, onPress }: Glyph & { title: string; sub: string; loud?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <PressCard accessibilityLabel={`${title}. ${sub}`} onPress={onPress} fill={loud ? c.aVioletSoft : c.aSurface} style={{ marginHorizontal: 16, borderRadius: 24, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View style={{ width: 48, height: 48, borderRadius: 14, borderCurve: 'continuous', backgroundColor: loud ? c.aViolet : c.aRaised, alignItems: 'center', justifyContent: 'center' }}>
        <Icon ios={ios} android={android} size={22} color={loud ? c.aOnViolet : c.aText} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" color={c.aText} style={{ fontSize: 17, lineHeight: 22 }}>
          {title}
        </Text>
        <Text variant="caption" color={c.aText2}>
          {sub}
        </Text>
      </View>
      <Icon ios="chevron.right" android="chevron_right" size={18} color={c.aText3} />
    </PressCard>
  );
}

/** Cancel preview: what a plan costs a year and when it renews, over the lower Home and above the tab bar. Not a route. */
function CancelSheet({ sub, onClose }: { sub: Subscription; onClose: () => void }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  // Android back closes the preview rather than leaving Home.
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => back.remove();
  }, [onClose]);
  const renews = new Date(sub.nextCharge + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' });
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', inset: 0 }}>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close preview" style={{ position: 'absolute', inset: 0 }} />
      <Animated.View
        entering={FadeInDown.duration(180)}
        exiting={FadeOutDown.duration(150)}
        style={[page, { position: 'absolute', bottom: insets.bottom + TAB_H, backgroundColor: c.aSurface, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderCurve: 'continuous', padding: 20, gap: 8 }]}>
        <Text variant="body" color={c.aText} accessibilityRole="header" style={{ fontSize: 22, lineHeight: 28 }}>
          {cedi(yearlySaving(sub))} a year back
        </Text>
        <Text variant="bodyRegular" color={c.aText2} style={{ fontSize: 14, lineHeight: 20 }}>
          {sub.name} renews {renews} on {sub.sourceLabel}. {"You'd keep it until then."}
        </Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Keep it"
            style={({ pressed }) => ({ flex: 1, height: 48, borderRadius: radius.pill, backgroundColor: c.aFill, opacity: pressed ? 0.7 : 1, alignItems: 'center', justifyContent: 'center' })}>
            <Text variant="body" color={c.aText}>
              Keep it
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              onClose();
              // With a cancel page: open it, and the plan page asks "Cancelled it?" for the way back.
              const link = cancelLink(sub.brand);
              if (link) Linking.openURL(link).catch(() => {});
              router.push({ pathname: '/sub/[id]', params: link ? { id: sub.id, cancel: '1' } : { id: sub.id } });
            }}
            accessibilityRole="button"
            accessibilityLabel="How to cancel"
            style={({ pressed }) => ({ flex: 1, height: 48, borderRadius: radius.pill, backgroundColor: c.aInk, opacity: pressed ? 0.7 : 1, alignItems: 'center', justifyContent: 'center' })}>
            <Text variant="body" color={c.aOnInk}>
              How to cancel
            </Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

export default function Home() {
  // cedi() reads the hide-amounts flag at call time, which the React Compiler can't see; without its memo every
  // figure and caption here is rebuilt on each render, so flipping the eye masks them all.
  'use no memo';
  const todayIso = useToday();
  const today = new Date(todayIso + 'T00:00:00Z');
  const monthName = today.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const subscriptions = useSubscriptions();
  // Child components still memoize on their props, so the amounts under the ring remount when the eye flips.
  const hidden = useAmountsHidden();
  // The eye flip remounts the figures below; they fade in (150ms), but not on Home's first mount.
  const [shownHidden, setShownHidden] = useState(hidden);
  const [flipped, setFlipped] = useState(false);
  if (hidden !== shownHidden) {
    setShownHidden(hidden);
    setFlipped(true);
  }
  const pending = usePending();
  const seen = usePrefs((p) => p.readNotes);
  const expenses = useExpenses();
  const twice = useRecentTwice(todayIso);

  const { payday } = useSafe();
  const [scrub, setScrub] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const empty = subscriptions.length === 0 && expenses.length === 0;
  const ring = monthRing(subscriptions, todayIso);
  const pay = payday ? nextPayday(payday, todayIso) : null;
  const paydayDay = pay && pay.slice(0, 7) === ring.month ? Number(pay.slice(8, 10)) : null;
  const previewed = preview ? subscriptions.find((s) => s.id === preview) : undefined;
  // Leaving Home (a tab switch, a pushed screen) drops the preview.
  useFocusEffect(
    useCallback(
      () => () => {
        setPreview(null);
        setPicked(null);
      },
      [],
    ),
  );
  const openPreview = (id: string) => {
    haptic.buzz();
    setScrub(null);
    setPicked(null);
    setPreview(id);
  };

  // The centre: what's left to pay, or what's left after the scrubbed day, or a tapped day's charges, or what's left
  // without the previewed plan. `figure` null: nothing due that day.
  const after = scrub !== null ? leftAfter(ring, scrub) : null;
  const onDay = picked === null ? [] : ring.items.filter((i) => i.day === picked);
  const centre: Centre = after
    ? { mode: 'scrub', label: `Left after ${ringDayLabel(ring, scrub!)}`, figure: after.left, sub: `${after.n} ${after.n === 1 ? 'charge' : 'charges'} until then · ${cedi(after.sum)}` }
    : picked !== null
      ? { mode: 'day', label: ringDayLabel(ring, picked), figure: onDay.length ? onDay.reduce((n, i) => n + i.amount, 0) : null, sub: onDay.length ? `${onDay[0].sub.name}${onDay.length > 1 ? ` + ${onDay.length - 1} more` : ''}` : '' }
      : previewed
        ? { mode: 'preview', label: `If you cancel ${previewed.name}`, figure: withoutPlan(ring, previewed.id), sub: `left this month, was ${cedi(ring.left)}` }
        : { mode: 'month', label: 'Left to pay', figure: ring.left, sub: `of ${cedi(ring.total)} · ${ring.count} ${ring.count === 1 ? 'plan' : 'plans'}` };
  const figureText = centre.figure === null ? 'Nothing due' : cedi(centre.figure);
  // The month's figure counts up on Home's entrance; any other rolls its digits; a day with nothing due says so.
  const figureKind = centre.mode === 'month' ? 'count' : centre.figure === null ? 'none' : 'roll';
  // The figure fits 200 wide (inside the dial's charge ticks). Sized from the month's total, which no centre figure
  // exceeds, so the size holds still while scrubbing and every figure stays whole on one line.
  const size = fitFont(cedi(ring.total), 200, 40);

  const upcoming = [...subscriptions].filter((s) => s.nextCharge >= todayIso).sort((a, b) => a.nextCharge.localeCompare(b.nextCharge));

  // Keys name the situation (which items, which end date, which price), so a kept need comes back when it changes.
  const all: Need[] = [];
  if (pending.length) all.push({ key: `review-${pending.map((p) => p.id).join('-')}`, title: `${pending.length} new to review`, detail: 'From texts and Gmail', href: '/review', act: 'Review' });
  // Same rule as the trial notification: two days or fewer left.
  for (const s of upcoming) {
    const d = daysUntil(s.nextCharge, todayIso);
    if (!onTrial(s, todayIso) || d > 2) continue;
    all.push({ key: `trial-${s.id}-${s.trialEnds}`, title: `${s.name} trial ends ${inDays(d)}`, detail: s.amount > 0 ? `Then ${cedi(s.amount)} ${per[s.cycle]}` : 'Free until then', href: `/sub/${s.id}`, act: 'Cancel', sub: s });
  }
  for (const { e, group } of twice)
    all.push({ key: `twice-${e.id}-${group.length}`, title: `Charged ${group.length === 2 ? 'twice' : `${group.length} times`} at ${e.name}?`, detail: `${twiceLabel(group)}, ${timesOf(group)}`, href: `/twice/${e.id}`, act: 'Check' });
  for (const s of subscriptions) {
    const rise = recentRise(s, todayIso);
    if (rise === null || all.some((x) => x.sub?.id === s.id)) continue;
    all.push({ key: `rise-${s.id}-${s.amount}`, title: `${s.name} went up ${cedi(rise)}`, detail: `Now ${cedi(s.amount)} ${per[s.cycle]}`, href: `/sub/${s.id}`, act: 'Cancel', sub: s });
  }
  const needs = all.filter((x) => !seen.includes(`need:${x.key}`));
  const allKeys = all.map((x) => `need:${x.key}`).join('|');
  useEffect(() => pruneKeptNeeds(allKeys.split('|').filter(Boolean)), [allKeys]);

  return (
    <View style={{ flex: 1, backgroundColor: c.aCanvas }}>
      <ScrollView style={{ flex: 1 }} importantForAccessibility={previewed ? 'no-hide-descendants' : 'auto'} contentContainerStyle={{ paddingBottom: insets.bottom + 120, flexGrow: 1 }}>
        <Header month={monthName} />
        {empty ? (
          <View style={[page, { paddingTop: 4, gap: 12 }]}>
            <View style={{ gap: 8, paddingHorizontal: 20, paddingBottom: 12 }}>
              <Text variant="body" color={c.aText} accessibilityRole="header" style={{ fontSize: 32, lineHeight: 38, letterSpacing: -0.96 }}>
                {"Let's find what repeats."}
              </Text>
              <Text variant="bodyRegular" color={c.aText2}>
                Pick a way to start. You can add the others later.
              </Text>
            </View>
            {/* The swipe hints hang 24 under the deck, so it keeps 28 clear above the first card. */}
            {needs.length > 0 && (
              <View style={{ marginBottom: 16 }}>
                <NeedsDeck needs={needs} />
              </View>
            )}
            <StartCard loud ios="message" android="sms" title="Scan my texts" sub="MoMo and bank alerts" onPress={() => router.push('/new/rescan')} />
            <StartCard ios="envelope" android="mail" title="Connect Gmail" sub="Receipts from Netflix, Spotify, Apple" onPress={() => router.push('/settings/gmail')} />
            <StartCard ios="plus" android="add" title="Add one myself" sub="Pick from 200+ services" onPress={() => router.push('/new/brand')} />
          </View>
        ) : (
          <Animated.View key={hidden ? 'hidden' : 'shown'} entering={flipped ? FadeIn.duration(motion.fast) : undefined} style={[page, { paddingTop: 8, gap: 28 }]}>
            <MonthRing
              ring={ring}
              label={`${monthName}: ${cedi(ring.left)} left to pay of ${cedi(ring.total)}${paydayDay ? `. Payday ${ringDayLabel(ring, paydayDay)}` : ''}`}
              value={`${centre.label}: ${figureText}`}
              picked={picked}
              onPick={setPicked}
              scrub={scrub}
              onScrub={setScrub}
              lifted={preview}
              onLongPressPlan={openPreview}
              payday={paydayDay}>
              <DialCentre centre={centre} figureText={figureText} kind={figureKind} left={ring.left} month={ring.month} size={size} pay={pay} />
            </MonthRing>

            {needs.length > 0 && <NeedsDeck needs={needs} />}

            {upcoming.length > 0 && (
              <View style={{ paddingHorizontal: 20, gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text variant="body" color={c.aText} accessibilityRole="header" style={{ fontSize: 17, lineHeight: 22 }}>
                    Up next
                  </Text>
                  <Pressable onPress={() => router.navigate('/(tabs)/calendar')} accessibilityRole="button" accessibilityLabel="See month" hitSlop={14} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                    <Text variant="body" color={c.aVioletText} style={{ fontSize: 14, lineHeight: 18 }}>
                      See month
                    </Text>
                  </Pressable>
                </View>
                <View>
                  {upcoming.slice(0, 3).map((s, i) => (
                    <UpNextRow key={s.id} sub={s} today={todayIso} first={i === 0} onLongPress={() => openPreview(s.id)} />
                  ))}
                </View>
              </View>
            )}
          </Animated.View>
        )}
      </ScrollView>
      {previewed && <CancelSheet sub={previewed} onClose={() => setPreview(null)} />}
    </View>
  );
}
