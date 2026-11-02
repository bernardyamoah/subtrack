import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { HoldButton } from '@/components/hold-button';
import { Icon } from '@/components/icon';
import { SettingsScreen } from '@/components/settings-screen';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { resetFx } from '@/data/fx';
import { resetOnboarding } from '@/data/onboarding';
import { setPrefs } from '@/data/prefs';
import { resetSettings } from '@/data/settings';
import { useSpending, wipeCustomCategories, wipeExpenses } from '@/data/spending';
import { useData, wipeReview, wipeSubscriptions } from '@/data/store';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { accent, border, radius } from '@/theme/tokens';

type Choice = 'subscriptions' | 'review' | 'spending' | 'categories' | 'settings';
const ALL: Choice[] = ['subscriptions', 'review', 'spending', 'categories', 'settings'];
const plural = (n: number, one: string, many = one + 's') => `${n.toLocaleString('en-GH')} ${n === 1 ? one : many}`;

/**
 * 19f Wipe data: pick what to clear, then hold to do it. Each choice is one store, so you can
 * start the spending log over without losing your plans, or the other way round. Everything
 * selected is the old "wipe everything": the app goes back to its first run.
 */
export default function WipeData() {
  const { c } = useTheme();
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

  const rows: { id: Choice; label: string; sub: string; ios: string; android: string }[] = [
    { id: 'subscriptions', label: 'Subscriptions', sub: `${plural(subs, 'plan')}, their charges and reminders`, ios: 'arrow.triangle.2.circlepath', android: 'autorenew' },
    { id: 'review', label: 'Review queue', sub: `${plural(pending, 'card')} waiting${dismissed ? `, and the ${dismissed} you turned down` : ''}`, ios: 'tray', android: 'inbox' },
    { id: 'spending', label: 'Spending', sub: `${plural(expenses, 'payment')} and your ${plural(rules, '"always file here" rule')}`, ios: 'wallet.pass', android: 'account_balance_wallet' },
    { id: 'categories', label: 'Your categories', sub: custom ? `${custom} you made (the standard ones stay)` : "You haven't made any", ios: 'square.grid.2x2', android: 'category' },
    { id: 'settings', label: 'Settings', sub: 'Reminders, theme, dollar rate, onboarding', ios: 'gearshape', android: 'settings' },
  ];

  const wipe = () => {
    if (picked.has('subscriptions')) wipeSubscriptions();
    if (picked.has('review')) wipeReview();
    if (picked.has('spending')) wipeExpenses();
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
    <SettingsScreen title="Wipe data">
      <Text variant="detail" soft>
        Only removes it from subtrack. Nothing is cancelled.
      </Text>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: border.soft, borderColor: c.line, overflow: 'hidden' }}>
        {rows.map((r, i) => {
          const on = picked.has(r.id);
          return (
            <Pressable
              key={r.id}
              onPress={() => toggle(r.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${r.label}: ${r.sub}`}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.inkFaint, backgroundColor: pressed ? c.paper2 : 'transparent' })}>
              <Icon ios={r.ios as never} android={r.android as never} size={20} color={c.ink} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="body" style={{ fontFamily: 'DMSans_600SemiBold' }}>
                  {r.label}
                </Text>
                <Text variant="detail" soft>
                  {r.sub}
                </Text>
              </View>
              <View style={{ width: 24, height: 24, borderRadius: 7, backgroundColor: on ? c.solid : 'transparent', borderWidth: on ? 0 : border.width, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
                {on && <Icon ios="checkmark" android="check" size={14} color={accent.sun} />}
              </View>
            </Pressable>
          );
        })}
      </View>
      <Pressable
        accessibilityRole="button"
        hitSlop={10}
        onPress={() => {
          haptic.select();
          setPicked(new Set(everything ? [] : ALL));
        }}
        style={{ alignSelf: 'flex-start', paddingHorizontal: 4 }}>
        <Text variant="name" style={{ fontSize: 14 }}>
          {everything ? 'Select none' : 'Select everything'}
        </Text>
      </Pressable>

      <View style={{ paddingTop: 24 }}>
        {picked.size ? (
          <HoldButton key={picked.size} label={everything ? 'Hold to wipe everything' : `Hold to wipe ${picked.size === 1 ? 'this' : `${picked.size} things`}`} onConfirm={wipe} />
        ) : (
          <Text variant="detail" soft style={{ textAlign: 'center' }}>
            Pick at least one thing to wipe.
          </Text>
        )}
      </View>
    </SettingsScreen>
  );
}
