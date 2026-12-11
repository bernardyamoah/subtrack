import { router } from 'expo-router';
import { View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, LayoutAnimationConfig, LinearTransition } from 'react-native-reanimated';

import { AaveScreen, ARoundButton } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { Icon } from '@/components/icon';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { markRead, useNotifications, type Note } from '@/data/notifications';
import { useAmountsHidden } from '@/data/privacy';
import { markTwiceOk, restoreSpending, snapshot } from '@/data/spending';
import { useTheme } from '@/theme/theme';
import { motion, radius } from '@/theme/tokens';

const out = Easing.bezier(...motion.easing.out);

type Kind = 'Trials' | 'Prices' | 'Found';
// A note's kind, from its id: due-… (a trial when it says so), rise-…, review-… and scan-…; it picks the glyph's tint.
const kindOf = (n: Note): Kind | null => (n.id.startsWith('due-') && n.title.includes('trial') ? 'Trials' : n.id.startsWith('rise-') ? 'Prices' : /^(review|scan)-/.test(n.id) ? 'Found' : null);

/** A small pill inside a note card (A03): `aInk` for the main one, `aRaised` for the other. */
function NotePill({ label, main, onPress }: { label: string; main?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <PressCard onPress={onPress} fill={main ? c.aInk : c.aFill} accessibilityLabel={label} hitSlop={6} style={{ height: 36, paddingHorizontal: 14, borderRadius: radius.pill, justifyContent: 'center' }}>
      <Text variant="body" color={main ? c.aOnInk : c.aText} numberOfLines={1} style={{ fontSize: 14, lineHeight: 18 }}>
        {label}
      </Text>
    </PressCard>
  );
}

type Action = { label: string; run: () => void };
/** The card's buttons, each one an action the app already has: a trial's reminder or "I cancelled", a rise's proof, a double charge's "It's fine", the Review queue. */
function actionsFor(n: Note): Action[] {
  const go = (href: Note['href']) => () => router.push(href);
  const sub = n.subId;
  if (kindOf(n) === 'Trials' && sub)
    return [
      { label: 'Remind me', run: go(`/reminder/${sub}`) },
      // Straight to Cancelled: it has Undo, as the plan page's dialog leads to.
      { label: 'I cancelled', run: go(`/cancelled/${sub}`) },
    ];
  if (n.id.startsWith('rise-') && sub) return [{ label: 'Check', run: go(n.chargeId ? { pathname: '/source/[id]', params: { id: n.chargeId, subId: sub } } : `/sub/${sub}`) }];
  if (n.id.startsWith('twice-') && n.chargeId) {
    const id = n.chargeId;
    // As in the design: the look first (ink), then "Both mine", the same as "It's fine" on the twice screen.
    return [
      { label: 'Review', run: go(n.href) },
      {
        label: 'Both mine',
        run: () => {
          const before = snapshot();
          markTwiceOk(id);
          showToast(n.title.includes(' twice ') ? 'Kept both' : 'Kept all', { tone: 'done', undo: () => restoreSpending(before) });
        },
      },
    ];
  }
  if (n.id.startsWith('review-')) return [{ label: 'Review', run: go('/review') }];
  return [];
}

/** One note as a card (A03): a trial ending on `aDangerSoft`, something found on `aVioletSoft`, the rest on `aSurface`. */
function NoteCard({ n, first }: { n: Note & { unread: boolean }; first: boolean }) {
  const { c } = useTheme();
  const kind = kindOf(n);
  // Flat rows: the kind's tint is on the glyph's round, not the row.
  const tint = kind === 'Trials' ? c.aDangerSoft : n.badge?.tone === 'sun' ? c.aVioletSoft : c.aFill;
  const glyph = n.badge?.tone === 'alert' || n.badge?.tone === 'tomato' ? c.aDanger : n.badge?.tone === 'sun' ? c.aVioletText : c.aText;
  const actions = actionsFor(n);
  return (
    <PressCard
      onPress={() => {
        markRead([n.id]);
        router.push(n.href);
      }}
      fill="transparent"
      accessibilityLabel={`${n.unread ? 'Unread. ' : ''}${n.title}. ${n.detail}. ${n.time}`}
      // The pills sit inside this one button for screen readers, so each is offered as an action on it.
      accessibilityActions={actions.map((a) => ({ name: a.label, label: a.label }))}
      onAccessibilityAction={(ev) => {
        const a = actions.find((x) => x.label === ev.nativeEvent.actionName);
        if (!a) return;
        markRead([n.id]);
        a.run();
      }}
      style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 16, paddingHorizontal: 4, borderRadius: 0, borderTopWidth: first ? 0 : 1, borderTopColor: c.aHairline }}>
      {n.brand ? (
        <BrandIcon slug={n.brand} label={n.brandName} size={40} />
      ) : (
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
          <Icon ios={n.badge!.ios as never} android={n.badge!.android as never} size={18} color={glyph} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2, paddingTop: 1 }}>
        <Text variant="body" color={c.aText} numberOfLines={2} style={{ fontSize: 16, lineHeight: 21 }}>
          {n.title}
        </Text>
        <Text variant="caption" color={c.aText2} numberOfLines={2}>
          {n.detail}
        </Text>
        {actions.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            {actions.map((a, i) => (
              <NotePill
                key={a.label}
                label={a.label}
                main={i === 0}
                onPress={() => {
                  markRead([n.id]);
                  a.run();
                }}
              />
            ))}
          </View>
        )}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6, paddingTop: 2 }}>
        <Text variant="caption" color={c.aText3} style={{ fontSize: 12, lineHeight: 16 }}>
          {n.time}
        </Text>
        {n.unread && <Animated.View exiting={FadeOut.duration(motion.fast)} accessibilityElementsHidden style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.aViolet }} />}
      </View>
    </PressCard>
  );
}

/** K27 Notifications (A03): what's due, what to review, what changed, as one list of flat rows. Unread gets a violet dot; tapping opens it and marks it read. */
export default function Notifications() {
  'use no memo'; // the notes' details are built with cedi(), which reads the hide-amounts flag at call time
  const { c } = useTheme();
  useAmountsHidden();
  const { notes, unread } = useNotifications();
  // One list, newest first: today, then earlier; no group labels (the times say when).
  const list = [...notes.filter((n) => n.when === 'today'), ...notes.filter((n) => n.when === 'earlier')];

  return (
    <AaveScreen
      title="Notifications"
      back="/"
      actions={
        notes.length > 0 ? (
          // Dimmed when there's nothing unread.
          <View style={{ opacity: unread ? 1 : 0.35 }} pointerEvents={unread ? 'auto' : 'none'}>
            <ARoundButton ios="checkmark.circle" android="done_all" label="Mark all read" onPress={() => markRead(notes.map((n) => n.id))} />
          </View>
        ) : undefined
      }>
      {list.length > 0 ? (
        // Cards fade in and out and the rest slide; the first show skips the entrance.
        <LayoutAnimationConfig skipEntering>
          <View>
            {list.map((n, i) => (
              <Animated.View key={n.id} entering={FadeIn.duration(motion.base)} exiting={FadeOut.duration(motion.fast)} layout={LinearTransition.duration(motion.base).easing(out)}>
                <NoteCard n={n} first={i === 0} />
              </Animated.View>
            ))}
          </View>
        </LayoutAnimationConfig>
      ) : (
        // K27b: nothing here.
        <View style={{ flex: 1, minHeight: 360, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.aVioletSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios="bell.slash" android="notifications_off" size={26} color={c.aVioletText} />
          </View>
          <Text variant="body" color={c.aText} accessibilityRole="header" style={{ fontSize: 20, lineHeight: 26 }}>
            All quiet
          </Text>
        </View>
      )}
    </AaveScreen>
  );
}
