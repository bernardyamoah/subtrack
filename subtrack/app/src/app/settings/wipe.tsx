import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HoldButton } from '@/components/hold-button';
import { Icon } from '@/components/icon';
import { SettingsScreen } from '@/components/settings-screen';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { resetFx } from '@/data/fx';
import { wipeAlerts } from '@/data/notification-feed';
import { resetOnboarding } from '@/data/onboarding';
import { setPrefs } from '@/data/prefs';
import { resetSettings } from '@/data/settings';
import { useSpending, wipeCustomCategories, wipeExpenses } from '@/data/spending';
import { useData, wipeReview, wipeSubscriptions } from '@/data/store';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { motion, radius, space } from '@/theme/tokens';

type Choice = 'subscriptions' | 'review' | 'spending' | 'categories' | 'settings';
const ALL: Choice[] = ['subscriptions', 'review', 'spending', 'categories', 'settings'];
const plural = (n: number, one: string, many = one + 's') => `${n.toLocaleString('en-GH')} ${n === 1 ? one : many}`;

/**
 * 19f Wipe data (K47): pick what to clear, then hold to do it. Each choice is one store, so you can
 * start the spending log over without losing your plans, or the other way round. Everything
 * selected is the old "wipe everything": the app goes back to its first run.
 */
export default function WipeData() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const subs = useData((d) => d.subscriptions.length);
  const pending = useData((d) => d.pending.length);
  const dismissed = useData((d) => d.dismissed.length);
  const expenses = useSpending((s) => s.expenses.length);
  const rules = useSpending((s) => Object.keys(s.rules).length);
  const custom = useSpending((s) => s.categories.filter((k) => k.custom).length);
  const [picked, setPicked] = useState<Set<Choice>>(new Set(['subscriptions', 'review', 'spending']));
  const toggle = (k: Choice) => {
    haptic.select();
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  };
  const everything = picked.size === ALL.length;

  const rows: { id: Choice; label: string; sub: string }[] = [
    { id: 'subscriptions', label: 'Subscriptions', sub: `${plural(subs, 'subscription')} and their charges` },
    { id: 'spending', label: 'Spending', sub: `${plural(expenses, 'payment')}${rules ? ` and ${plural(rules, 'filing rule')}` : ''}` },
    { id: 'review', label: 'Review queue', sub: `${pending.toLocaleString('en-GH')} waiting${dismissed ? `, ${dismissed} turned down` : ''}` },
    { id: 'categories', label: 'Your categories', sub: custom ? `${custom} you made` : 'None made yet' },
    { id: 'settings', label: 'Settings', sub: 'Reminders, theme, dollar rate, onboarding' },
  ];

  const wipe = () => {
    if (picked.has('subscriptions')) wipeSubscriptions();
    if (picked.has('review')) wipeReview();
    if (picked.has('spending')) {
      wipeExpenses();
      wipeAlerts();
    }
    if (picked.has('categories')) wipeCustomCategories();
    if (picked.has('settings')) {
      resetSettings();
      resetFx();
      setPrefs({ theme: 'system', hideAmounts: false, readNotes: [] });
    }
    if (picked.has('settings') || everything) {
      // Back to the first run: the welcome, then the scan.
      resetOnboarding();
      router.replace('/onboarding');
      showToast(everything ? 'Everything on this phone was wiped' : 'Settings wiped', { tone: 'deleted' });
      return;
    }
    router.replace('/settings');
    showToast(`Wiped ${picked.size === 1 ? rows.find((r) => r.id === [...picked][0])!.label.toLowerCase() : `${picked.size} things`}`, { tone: 'deleted' });
  };

  return (
    <View style={{ flex: 1 }}>
      <SettingsScreen title="Wipe data">
        <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
          {rows.map((r, i) => {
            const on = picked.has(r.id);
            return (
              <Pressable
                key={r.id}
                onPress={() => toggle(r.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${r.label}: ${r.sub}`}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline, backgroundColor: pressed ? c.fill : 'transparent' })}>
                <View style={{ width: 22, height: 22, borderRadius: 6, backgroundColor: on ? c.ink : 'transparent', borderWidth: on ? 0 : 1.5, borderColor: c.inkFaint, alignItems: 'center', justifyContent: 'center' }}>
                  {on && <Icon ios="checkmark" android="check" size={14} color={c.canvas} />}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="body">{r.label}</Text>
                  <Text variant="caption" soft>
                    {r.sub}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 }}>
          <Icon ios="exclamationmark.triangle" android="warning" size={16} color={c.danger} />
          <Text variant="caption" color={c.danger}>
            It can’t be undone.
          </Text>
        </View>
      </SettingsScreen>
      {/* The hold sits where a primary button would, at the thumb. */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: insets.bottom + 24, backgroundColor: c.canvas }}>
        <Animated.View key={picked.size ? 'hold' : 'none'} entering={FadeIn.duration(motion.base)} exiting={FadeOut.duration(motion.fast)} style={{ minHeight: 54, justifyContent: 'center' }}>
          {picked.size ? (
            <HoldButton key={picked.size} label={everything ? 'Hold to wipe everything' : `Hold to wipe ${picked.size === 1 ? 'this' : `${picked.size} things`}`} onConfirm={wipe} />
          ) : (
            <Text variant="caption" soft style={{ textAlign: 'center' }}>
              Pick at least one thing to wipe.
            </Text>
          )}
        </Animated.View>
      </View>
    </View>
  );
}
