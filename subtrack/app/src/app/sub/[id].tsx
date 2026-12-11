import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Dialog } from '@/components/dialog';
import { EmptyState } from '@/components/empty-state';
import { ScreenHeader } from '@/components/header';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Chip, InkCard } from '@/components/ink';
import { Menu } from '@/components/menu';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { categoryLabels } from '@/data/categories';
import { chargeSummary, monthYear } from '@/data/charges';
import { useSettings } from '@/data/settings';
import { useSpending } from '@/data/spending';
import { reminderFor, removeSubscription, restoreSubscription, usePriceChanges, useReminders, useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cedi, cediShort, dueLabel } from '@/domain/money';
import { remindLabel } from '@/domain/reminder';
import { cutList, overlapTitle, yearlySaving } from '@/domain/cut-list';
import { freeUntil, onTrial } from '@/domain/trials';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { fonts, layout, radius, space } from '@/theme/tokens';


/** A row on the plan page (M04): a 40 px glyph tile, the title, a value, and a chevron when it opens something. 64 high. */
function ActionRow({ ios, android, title, value, valueColor, a11y, onPress, first }: { ios: string; android: string; title: string; value?: string; valueColor?: string; a11y: string; onPress?: () => void; first?: boolean }) {
  const { c } = useTheme();
  const body = (
    <>
      <View style={{ width: 40, height: 40, borderRadius: radius.tile, borderCurve: 'continuous', backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
        <Icon ios={ios as never} android={android as never} size={22} color={c.ink} />
      </View>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 64, paddingRight: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.hairline }}>
        <Text variant="body" numberOfLines={1} style={{ flexShrink: 1 }}>
          {title}
        </Text>
        <View style={{ flex: 1 }} />
        {value ? (
          <Text variant="bodyRegular" color={valueColor ?? c.inkSoft} numberOfLines={1} style={valueColor ? { fontFamily: fonts.bodySemi } : undefined}>
            {value}
          </Text>
        ) : null}
        {onPress && <Icon ios="chevron.right" android="chevron_right" size={20} color={c.inkSoft} />}
      </View>
    </>
  );
  const style = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 14, paddingLeft: 16 };
  if (!onPress)
    return (
      <View accessible accessibilityLabel={a11y} style={style}>
        {body}
      </View>
    );
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} style={({ pressed }) => [style, { backgroundColor: pressed ? c.fill : 'transparent' }]}>
      {body}
    </Pressable>
  );
}

/** M04 Subscription: the plan centred on the ink card, its actions (reminder, what cancelling saves, overlaps), its charges, and one quiet way out. */
export default function SubscriptionDetail() {
  const today = useToday();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const subs = useSubscriptions();
  const sub = subs.find((s) => s.id === id);
  const priceChanges = usePriceChanges();
  const [menu, setMenu] = useState(false);
  const [ask, setAsk] = useState<'delete' | 'cancel' | null>(null);
  const r = reminderFor(useReminders(), id);
  const reminder = remindLabel(r);
  const reminderOn = r.on;
  const { trials } = useSettings();
  // This plan's charges in the log, newest first: the price and each charge open where the amount came from.
  const logged = useSpending((s) => s.expenses).filter((e) => e.subId === id).sort((a, b) => (b.at ?? b.date).localeCompare(a.at ?? a.date));
  const latest = logged.find((e) => !e.refunded);
  const openSource = (expenseId?: string) => expenseId && router.push({ pathname: '/source/[id]', params: { id: expenseId, subId: id } });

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
  // K04c: what cancelling saves a year, and the other plans that do the same job (opens the overlap sheet).
  const overlap = cutList(subs, today).find((x) => x.kind === 'overlap' && x.subs.some((o) => o.id === sub.id));
  const others = overlap?.kind === 'overlap' ? overlap.subs.filter((o) => o.id !== sub.id) : [];

  const per = { weekly: 'a week', monthly: 'a month', yearly: 'a year' } as const;
  const otherTitle = overlap?.kind === 'overlap' ? overlapTitle(overlap.category, others.length).replace(/^(\d+) /, '$1 more ') : '';

  return (
    <ScrollView style={{ backgroundColor: c.canvas }} contentContainerStyle={{ paddingTop: insets.top + 4, paddingBottom: insets.bottom + 32, paddingHorizontal: space.gutter, gap: 20, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
      <ScreenHeader
        onBack={() => goBack()}
        actions={
          <>
            <IconButton ios="square.and.arrow.up" android="ios_share" label={`Share ${sub.name}`} onPress={() => router.push({ pathname: '/share', params: { kind: 'sub', id: sub.id } })} />
            <IconButton ios="ellipsis" android="more_horiz" label="More options" onPress={() => setMenu(true)} />
          </>
        }
      />

      {/* M04: the plan centred on the ink card: logo, name, the price and what it's per, then when it's next. */}
      <InkCard style={{ alignItems: 'center', paddingVertical: 28, gap: 16 }}>
        <BrandIcon slug={sub.brand} label={sub.name} size={72} outline={c.heroLine} />
        <View style={{ alignItems: 'center', gap: 4 }}>
          <Text variant="section" color={c.heroInk} accessibilityRole="header" numberOfLines={1} style={{ fontSize: 20, lineHeight: 26 }}>
            {sub.name}
          </Text>
          <Text variant="caption" color={c.heroSoft} numberOfLines={1}>
            {trial ? categoryLabels[sub.category].label : `${categoryLabels[sub.category].label} · ${sub.sourceLabel}`}
          </Text>
        </View>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Pressable
            onPress={() => openSource(latest?.id)}
            disabled={!latest}
            accessibilityRole={latest ? 'button' : undefined}
            style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}
            accessible
            accessibilityLabel={`${cedi(sub.amount)} ${per[sub.cycle]}`}>
            <Text variant="display" color={c.heroInk}>
              {cedi(sub.amount)}
            </Text>
            <Text variant="body" color={c.heroSoft} style={{ fontFamily: fonts.regular }}>
              {per[sub.cycle]}
            </Text>
          </Pressable>
          {/* A price rise is a fact to know, not a siren: one line of heroDanger under the price. */}
          {change && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon ios="arrow.up.right" android="trending_up" size={16} color={c.heroDanger} />
              <Text variant="caption" color={c.heroDanger} style={{ fontFamily: fonts.body }}>
                Up {up}% since {new Date(change.sinceDate + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}
              </Text>
            </View>
          )}
        </View>
        <View style={{ alignSelf: 'center' }}>
          <Chip tone="sun" label={trial ? freeUntil(sub.trialEnds!, today, true) : `Next: ${dueLabel(sub.nextCharge, today)}`} />
        </View>
      </InkCard>

      <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
        <ActionRow
          first
          ios="bell"
          android="notifications"
          title="Reminder"
          value={trialNudge ? 'Day before it ends' : reminderOn ? reminder : 'Off'}
          a11y={`Reminder: ${trialNudge ? 'the day before the trial ends' : reminderOn ? reminder : 'off'}`}
          onPress={() => router.push(trialNudge ? '/settings/reminder' : `/reminder/${sub.id}`)}
        />
        <ActionRow ios="banknote" android="savings" title="If you cancel" value={`${cedi(yearlySaving(sub))} a year`} valueColor={c.success} a11y={`If you cancel, you save ${cedi(yearlySaving(sub))} a year`} />
        {overlap?.kind === 'overlap' && others.length > 0 && (
          <ActionRow
            ios="square.stack"
            android="layers"
            title={otherTitle}
            a11y={`${otherTitle}: ${others.map((o) => o.name).join(', ')}`}
            onPress={() => router.push({ pathname: '/overlap/[category]', params: { category: overlap.category } })}
          />
        )}
      </View>

      {!(trial && !summary.charges.length) && (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, paddingHorizontal: 4 }}>
            <Text variant="section" accessibilityRole="header">
              Charges
            </Text>
            {summary.charges.length > 0 && (
              <Text variant="caption" soft numberOfLines={1} style={{ flexShrink: 1 }}>
                {cedi(summary.paid)} since {monthYear(summary.since)}
              </Text>
            )}
          </View>
          {charges.length > 0 ? (
            <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
              {charges.map((h, i) => {
                const before = charges[i + 1];
                const rise = before && h.amount > before.amount ? h.amount - before.amount : 0;
                const match = logged.find((e) => e.date === h.date);
                return (
                  <Fragment key={h.date}>
                    {i > 0 && <View style={{ height: 1, backgroundColor: c.hairline, marginLeft: 16 }} />}
                    <Pressable
                      onPress={() => openSource(match?.id)}
                      disabled={!match}
                      accessibilityRole={match ? 'button' : undefined}
                      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56, paddingVertical: 12, paddingHorizontal: 16, backgroundColor: pressed ? c.fill : 'transparent' })}>
                      <Text variant="bodyRegular">{new Date(h.date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</Text>
                      {rise > 0 && <Chip tone="danger" label={`+${cediShort(rise)}`} />}
                      <View style={{ flex: 1 }} />
                      <Text variant="body" style={{ fontFamily: fonts.bodySemi }}>
                        {cedi(h.amount)}
                      </Text>
                    </Pressable>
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

      {/* One quiet action: keeping a plan is what happens on its own, so there's no button for it. */}
      <Button tone="danger" label="I've cancelled this" onPress={() => setAsk('cancel')} />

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
