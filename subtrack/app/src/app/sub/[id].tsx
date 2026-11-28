import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Dialog } from '@/components/dialog';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Chip, InkCard } from '@/components/ink';
import { Menu } from '@/components/menu';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { categoryLabels } from '@/data/categories';
import { chargeSummary, monthYear } from '@/data/charges';
import { useSettings } from '@/data/settings';
import { reminderFor, removeSubscription, restoreSubscription, usePriceChanges, useReminders, useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cedi, cediShort, dueLabel } from '@/domain/money';
import { remindLabel } from '@/domain/reminder';
import { freeUntil, onTrial } from '@/domain/trials';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';

const every = { weekly: 'Every week', monthly: 'Every month', yearly: 'Every year' } as const;

/** K04 Subscription: the plan on the ink card, its charges, the reminder, and one quiet way out. */
export default function SubscriptionDetail() {
  const today = useToday();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const sub = useSubscriptions().find((s) => s.id === id);
  const priceChanges = usePriceChanges();
  const [menu, setMenu] = useState(false);
  const [ask, setAsk] = useState<'delete' | 'cancel' | null>(null);
  const r = reminderFor(useReminders(), id);
  const reminder = remindLabel(r);
  const reminderOn = r.on;
  const { trials } = useSettings();

  if (!sub) {
    // Deleted, cancelled, or an old link: say so kindly and offer the way back.
    return (
      <View style={{ flex: 1, backgroundColor: c.canvas, paddingHorizontal: space.gutter, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }}>
        <EmptyState state="sad" title="This subscription is gone" action={{ label: 'Back to Home', onPress: () => router.replace('/') }} />
      </View>
    );
  }

  // Since we started tracking it: every charge, the total, and the month it began.
  const summary = chargeSummary(sub, today);
  const charges = summary.charges.slice(0, 6);
  const change = priceChanges.find((p) => p.id === sub.id);
  const up = change ? Math.round(((change.to - change.from) / change.from) * 100) : 0;
  // On a free trial (K04t): the chip says when it ends, there are no charges yet, and the nudge
  // comes the day before it ends (Settings › Default reminder › Free trials), not the plan's own.
  const trial = onTrial(sub, today);
  const trialNudge = trial && trials;

  return (
    <ScrollView style={{ backgroundColor: c.canvas }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32, paddingHorizontal: space.gutter, gap: 24, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconButton ios="square.and.arrow.up" android="ios_share" label={`Share ${sub.name}`} onPress={() => router.push({ pathname: '/share', params: { kind: 'sub', id: sub.id } })} />
          <IconButton ios="ellipsis" android="more_horiz" label="More options" onPress={() => setMenu(true)} />
        </View>
      </View>

      <InkCard>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BrandIcon slug={sub.brand} label={sub.name} size={48} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="heading" color={c.heroInk} accessibilityRole="header" numberOfLines={1}>
              {sub.name}
            </Text>
            <Text variant="caption" color={c.heroSoft} numberOfLines={1}>
              {trial ? categoryLabels[sub.category].label : `${categoryLabels[sub.category].label} · ${sub.sourceLabel}`}
            </Text>
          </View>
        </View>
        <View style={{ gap: 4 }}>
          <Text variant="caption" color={c.heroSoft}>
            {every[sub.cycle]}
          </Text>
          <Text variant="display" color={c.heroInk} selectable>
            {cedi(sub.amount)}
          </Text>
          {/* A price rise is a fact to know, not a siren: one line of heroDanger under the price. */}
          {change && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 2 }}>
              <Icon ios="arrow.up.right" android="trending_up" size={14} color={c.heroDanger} />
              <Text variant="label" color={c.heroDanger}>
                Up {up}% since {new Date(change.sinceDate + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}
              </Text>
            </View>
          )}
        </View>
        <Chip tone="sun" label={trial ? freeUntil(sub.trialEnds!, today, true) : `Next: ${dueLabel(sub.nextCharge, today)}`} />
      </InkCard>

      {!(trial && !summary.charges.length) && (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingHorizontal: 4 }}>
            <Text variant="caption" soft>
              Charges
            </Text>
            {summary.charges.length > 0 && (
              <Text variant="label" soft>
                {cedi(summary.paid)} since {monthYear(summary.since)}
              </Text>
            )}
          </View>
          {charges.length > 0 ? (
            <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
              {charges.map((h, i) => {
                const before = charges[i + 1];
                const rise = before && h.amount > before.amount ? h.amount - before.amount : 0;
                return (
                  <Fragment key={h.date}>
                    {i > 0 && <View style={{ height: 1, backgroundColor: c.hairline, marginLeft: 16 }} />}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingVertical: 12, paddingHorizontal: 16 }}>
                      <Text variant="body">{new Date(h.date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</Text>
                      {rise > 0 && <Chip tone="danger" label={`+${cediShort(rise)}`} />}
                      <View style={{ flex: 1 }} />
                      <Text variant="body">{cedi(h.amount)}</Text>
                    </View>
                  </Fragment>
                );
              })}
            </View>
          ) : (
            <Text variant="caption" soft style={{ paddingHorizontal: 4 }}>
              None yet
            </Text>
          )}
        </View>
      )}

      <Pressable
        onPress={() => router.push(trialNudge ? '/settings/reminder' : `/reminder/${sub.id}`)}
        accessibilityRole="button"
        accessibilityLabel={`Reminder: ${trialNudge ? 'the day before the trial ends' : reminderOn ? reminder : 'off'}`}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 12, paddingHorizontal: 16, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: pressed ? c.fill : c.surface })}>
        <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
          <Icon ios="bell" android="notifications" size={18} color={c.ink} />
        </View>
        <Text variant="body" style={{ flex: 1 }}>
          {trialNudge ? 'Remind me the day before' : reminderOn ? `Remind me ${reminder.toLowerCase()}` : 'Reminder off'}
        </Text>
        <Icon ios="chevron.right" android="chevron_right" size={18} color={c.inkSoft} />
      </Pressable>

      {/* One quiet action: keeping a plan is what happens on its own, so there's no button for it. */}
      <Pressable
        onPress={() => setAsk('cancel')}
        accessibilityRole="button"
        accessibilityLabel={`I've cancelled ${sub.name}`}
        style={({ pressed }) => ({ height: 52, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.fill : c.surface })}>
        <Text variant="body" color={c.danger}>
          I&apos;ve cancelled this
        </Text>
      </Pressable>

      <Menu
        open={menu}
        onClose={() => setMenu(false)}
        title={sub.name}
        items={[
          { label: 'Edit details', ios: 'pencil', android: 'edit', onPress: () => router.push({ pathname: '/new/details', params: { subId: sub.id } }) },
          { label: 'Reminder', ios: 'bell', android: 'notifications', onPress: () => router.push(`/reminder/${sub.id}`) },
          { label: 'Delete', ios: 'trash', android: 'delete', destructive: true, onPress: () => setAsk('delete') },
        ]}
      />
      <Dialog
        open={ask === 'delete'}
        title={`Delete ${sub.name}?`}
        body="This only removes it from subtrack, not from the service."
        confirmLabel="Delete"
        destructive
        onCancel={() => setAsk(null)}
        onConfirm={() => {
          const prev = sub;
          setAsk(null);
          goBack();
          removeSubscription(prev.id);
          showToast(`${prev.name} deleted`, { tone: 'deleted', undo: () => restoreSubscription(prev) });
        }}
      />
      <Dialog
        open={ask === 'cancel'}
        title={`Cancelled ${sub.name}?`}
        body={`Cancel it with ${sub.name} first.`}
        changes={[{ label: 'Monthly total', to: `−${cedi(sub.cycle === 'yearly' ? sub.amount / 12 : sub.cycle === 'weekly' ? (sub.amount * 52) / 12 : sub.amount)}` }]}
        confirmLabel="Mark cancelled"
        destructive
        onCancel={() => setAsk(null)}
        onConfirm={() => {
          setAsk(null);
          router.replace(`/cancelled/${sub.id}`);
        }}
      />
    </ScrollView>
  );
}
