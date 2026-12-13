import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AHeading, APill, ARoundButton } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Dialog } from '@/components/dialog';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { PressCard } from '@/components/press-card';
import { Menu } from '@/components/menu';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { cancelLink, cancelLinkLabel } from '@/data/cancel-links';
import { categoryLabels } from '@/data/categories';
import { chargeSummary, monthYear } from '@/data/charges';
import { useAmountsHidden } from '@/data/privacy';
import { useSettings } from '@/data/settings';
import { planWasOneTime, useExpenses, useSpending } from '@/data/spending';
import { reminderFor, removeSubscription, restoreSubscription, usePriceChanges, useReminders, useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cedi, cediShort, daysUntil } from '@/domain/money';
import { fitFont, planYear } from '@/domain/rings';
import { remindLabel } from '@/domain/reminder';
import { cutList, overlapTitle, yearlySaving } from '@/domain/cut-list';
import { freeUntil, onTrial } from '@/domain/trials';
import { SegmentRing } from '@/features/rings/segment-ring';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';

// The platform's own subscriptions page: plans billed through the store are cancelled there.
const store = Platform.select({
  android: { label: 'Google Play subscriptions', url: 'https://play.google.com/store/account/subscriptions' },
  ios: { label: 'App Store subscriptions', url: 'https://apps.apple.com/account/subscriptions' },
});
const open = (url: string) => Linking.openURL(url).catch(() => {});

/** A flat fact row (C01c): the label in `aText2`, the value in `aText` (or its own tone), a chevron when it opens something (an arrow when it leaves the app). */
function InfoRow({ label, value, tone, a11y, onPress, first, external }: { label: string; value: string; tone?: string; a11y?: string; onPress?: () => void; first?: boolean; external?: boolean }) {
  const { c } = useTheme();
  const style = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, minHeight: 48, paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.aHairline };
  const body = (
    <>
      <Text variant="bodyRegular" color={c.aText2} numberOfLines={1} style={{ flexShrink: 0 }}>
        {label}
      </Text>
      <Text variant="body" color={tone ?? c.aText} numberOfLines={1} style={{ flex: 1, textAlign: 'right' }}>
        {value}
      </Text>
      {onPress && (external ? <Icon ios="arrow.up.right.square" android="open_in_new" size={16} color={c.aText3} /> : <Icon ios="chevron.right" android="chevron_right" size={16} color={c.aText3} />)}
    </>
  );
  if (!onPress)
    return (
      <View accessible accessibilityLabel={a11y ?? `${label}: ${value}`} style={style}>
        {body}
      </View>
    );
  return (
    <PressCard onPress={onPress} accessibilityRole={external ? 'link' : 'button'} accessibilityLabel={a11y ?? `${label}: ${value}`} fill="transparent" style={[style, { borderRadius: 0 }]}>
      {body}
    </PressCard>
  );
}

/**
 * M04 Subscription (C01c): the plan's name, its year as a ring of twelve months (charged in `aText`, missed in
 * `aFill`, the next in violet) round the price, when it's next, its facts (since, paid, the last rise, reminder,
 * what cancelling saves, overlaps), its charges, then Edit and I cancelled it.
 */
export default function SubscriptionDetail() {
  'use no memo'; // cedi() reads the hide-amounts flag at call time
  const today = useToday();
  useAmountsHidden(); // re-render when amounts are hidden or shown
  // `cancel=1` (Home's "How to cancel" after opening the cancel page) asks "Cancelled it?" on arrival.
  const { id, cancel } = useLocalSearchParams<{ id: string; cancel?: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const subs = useSubscriptions();
  const sub = subs.find((s) => s.id === id);
  const priceChanges = usePriceChanges();
  const [menu, setMenu] = useState(false);
  // The ring's picked month (its index, 0 to 11), or null for the plan's price.
  const [picked, setPicked] = useState<string | null>(null);
  // Leaving for Edit, a charge's source or a sheet drops the pick, so the page always comes back on the plan's price.
  useFocusEffect(useCallback(() => () => setPicked(null), []));
  const [ask, setAsk] = useState<'delete' | 'cancel' | null>(cancel ? 'cancel' : null);
  const r = reminderFor(useReminders(), id);
  const reminder = remindLabel(r);
  const reminderOn = r.on;
  const { trials } = useSettings();
  // This plan's charges in the log, newest first: the price and each charge open where the amount came from.
  // The linked view (useExpenses), so a payment read as this plan's shows here too; refunded ones from the log as well.
  const counted = useExpenses();
  const raw = useSpending((s) => s.expenses);
  const logged = [...counted.filter((e) => e.subId === id), ...raw.filter((e) => e.refunded && e.subId === id)].sort((a, b) => (b.at ?? b.date).localeCompare(a.at ?? a.date));
  const latest = logged.find((e) => !e.refunded);
  const openSource = (expenseId?: string) => expenseId && router.push({ pathname: '/source/[id]', params: { id: expenseId, subId: id } });

  if (!sub) {
    // Deleted, cancelled, or an old link: say so kindly and offer the way back.
    return (
      <View style={{ flex: 1, backgroundColor: c.aCanvas, paddingHorizontal: space.gutter, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }}>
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

  const link = cancelLink(sub.brand);

  const per = { weekly: 'a week', monthly: 'a month', yearly: 'a year' } as const;
  const more = overlap?.kind === 'overlap' ? overlapTitle(overlap.category, others.length).replace(/^(\d+) /, '$1 more ') : '';
  // One other plan reads singular: "1 more music plan".
  const otherTitle = others.length === 1 ? more.replace(/s$/, '') : more;

  const year = planYear(
    summary.charges.map((h) => h.date),
    sub.nextCharge,
  );
  // Each month's name, what it charged and how: paid on a day, the next charge, or nothing.
  const months = year.map((_, k) => {
    const d = new Date(Date.UTC(Number(sub.nextCharge.slice(0, 4)), Number(sub.nextCharge.slice(5, 7)) - 12 + k, 1));
    const paid = summary.charges.filter((h) => h.date.startsWith(d.toISOString().slice(0, 7)));
    const day = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    return {
      name: d.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }),
      amount: k === 11 ? sub.amount : paid.reduce((n, h) => n + h.amount, 0),
      detail: k === 11 ? 'Next charge' : paid.length > 1 ? `Paid ${paid.length} times` : paid.length ? `Paid ${day(paid[0].date)}` : 'No charge',
    };
  });
  const arcs = year.map((on, k) => ({ key: String(k), from: k / 12 + 0.008, to: (k + 1) / 12 - 0.008, color: k === 11 ? c.aViolet : on ? c.aText : c.aFill, label: `${months[k].name}, ${cedi(months[k].amount)}, ${months[k].detail}` }));
  const month = picked === null ? null : months[Number(picked)];
  const next = new Date(sub.nextCharge + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const dueIn = daysUntil(sub.nextCharge, today);
  // The middle is 198 wide inside the 242 hole; the figure steps down to stay whole on one line.
  const size = fitFont(cedi(month ? month.amount : sub.amount), 198, 48);
  const logo = (
    <View style={{ position: 'absolute', bottom: '100%', left: 0, right: 0, alignItems: 'center', paddingBottom: 8 }}>
      <BrandIcon slug={sub.brand} label={sub.name} size={52} />
    </View>
  );
  const figure = (amount: number) => (
    <Text variant="body" color={c.aText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ fontSize: size, lineHeight: size + 6, letterSpacing: -size * 0.05 }}>
      {cedi(amount)}
    </Text>
  );
  const below = (line: string) => (
    <Text variant="caption" color={c.aText3} numberOfLines={2} style={{ position: 'absolute', top: '100%', left: 0, right: 0, fontSize: 12, lineHeight: 16, textAlign: 'center' }}>
      {line}
    </Text>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.aCanvas }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 4, paddingBottom: 140, paddingHorizontal: space.gutter, gap: 20, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 52 }}>
          <ARoundButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
          <View style={{ flex: 1 }} />
          <ARoundButton ios="square.and.arrow.up" android="ios_share" label={`Share ${sub.name}`} onPress={() => router.push({ pathname: '/share', params: { kind: 'sub', id: sub.id } })} />
          <ARoundButton ios="ellipsis" android="more_horiz" label="More options" onPress={() => setMenu(true)} />
        </View>

        <View style={{ alignItems: 'center', gap: 4 }}>
          <Text variant="body" color={c.aText} accessibilityRole="header" numberOfLines={1} style={{ fontSize: 28, lineHeight: 34, letterSpacing: -1 }}>
            {sub.name}
          </Text>
          <Text variant="caption" color={c.aText2} numberOfLines={1}>
            {trial ? `${categoryLabels[sub.category].label} · Free trial` : `${categoryLabels[sub.category].label} · ${sub.sourceLabel}`}
          </Text>
        </View>

        <SegmentRing arcs={arcs} size={270} stroke={14} motion="stagger" selected={picked} onSelect={setPicked} label="Last 12 months">
          {/* The figure sits on the ring's centre; the logo hangs above it and the line under it, so neither pushes it off. */}
          {month ? (
            <View accessible accessibilityLabel={`${month.name}: ${cedi(month.amount)}, ${month.detail}`} style={{ alignItems: 'center', width: 198 }}>
              {logo}
              {figure(month.amount)}
              {below(`${month.name} · ${month.detail}`)}
            </View>
          ) : (
            <Pressable onPress={() => openSource(latest?.id)} disabled={!latest} accessibilityRole={latest ? 'button' : undefined} accessible accessibilityLabel={`${cedi(sub.amount)} ${per[sub.cycle]}`} style={{ alignItems: 'center', width: 198 }}>
              {logo}
              {figure(sub.amount)}
              {below(`${per[sub.cycle]}${sub.cycle === 'yearly' ? '' : ` · ${cedi(yearlySaving(sub))} a year`}`)}
            </Pressable>
          )}
        </SegmentRing>

        <View style={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: c.aVioletSoft }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.aViolet }} />
          <Text variant="body" color={c.aVioletText} numberOfLines={1} style={{ fontSize: 14, lineHeight: 18 }}>
            {trial ? freeUntil(sub.trialEnds!, today, true) : `Next charge ${dueIn === 0 ? 'today, ' : dueIn === 1 ? 'tomorrow, ' : ''}${next}${dueIn > 1 && dueIn < 7 ? ` · in ${dueIn} days` : ''}`}
          </Text>
        </View>

        <View>
          <InfoRow first label="Since" value={monthYear(summary.since)} />
          {summary.charges.length > 0 && <InfoRow label="Paid so far" value={`${cedi(summary.paid)} · ${summary.charges.length} ${summary.charges.length === 1 ? 'charge' : 'charges'}`} />}
          {change && (
            <InfoRow
              label="Last price change"
              value={`+${cediShort(change.to - change.from)} in ${new Date(change.sinceDate + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}`}
              a11y={`Up ${up}% since ${new Date(change.sinceDate + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' })}`}
              tone={c.aDanger}
            />
          )}
          <InfoRow
            label="Reminder"
            value={trialNudge ? 'Day before it ends' : reminderOn ? reminder : 'Off'}
            a11y={`Reminder: ${trialNudge ? 'the day before the trial ends' : reminderOn ? reminder : 'off'}`}
            onPress={() => router.push(trialNudge ? '/settings/reminder' : `/reminder/${sub.id}`)}
          />
          <InfoRow label="If you cancel" value={`${cedi(yearlySaving(sub))} a year`} tone={c.aSuccess} a11y={`If you cancel, you save ${cedi(yearlySaving(sub))} a year`} />
          {overlap?.kind === 'overlap' && others.length > 0 && (
            <InfoRow
              label={otherTitle}
              value={others.map((o) => o.name).join(', ')}
              a11y={`${otherTitle}: ${others.map((o) => o.name).join(', ')}`}
              onPress={() => router.push({ pathname: '/overlap/[category]', params: { category: overlap.category } })}
            />
          )}
          {link && <InfoRow label={link.startsWith('sms:') ? 'Cancel' : 'Cancel page'} value={cancelLinkLabel(link)} external onPress={() => open(link)} />}
          {store && <InfoRow label={store.label} value={cancelLinkLabel(store.url)} external onPress={() => open(store.url)} />}
        </View>

        {!(trial && !summary.charges.length) && (
          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <AHeading>Charges</AHeading>
              {summary.charges.length > 0 && (
                <Text variant="caption" color={c.aText3} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {cedi(summary.paid)} since {monthYear(summary.since)}
                </Text>
              )}
            </View>
            {charges.length > 0 ? (
              <View>
                {charges.map((h, i) => {
                  const before = charges[i + 1];
                  const rise = before && h.amount > before.amount ? h.amount - before.amount : 0;
                  const match = logged.find((e) => e.date === h.date);
                  return (
                    <PressCard
                      key={h.date}
                      onPress={match ? () => openSource(match.id) : undefined}
                      fill="transparent"
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingVertical: 12, borderRadius: 0, borderTopWidth: i ? 1 : 0, borderTopColor: c.aHairline }}>
                      <Text variant="bodyRegular" color={c.aText2}>
                        {new Date(h.date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}
                      </Text>
                      {rise > 0 && <APill label={`+${cediShort(rise)}`} bg={c.aDangerSoft} fg={c.aDanger} />}
                      <View style={{ flex: 1 }} />
                      <Text variant="body" color={c.aText}>
                        {cedi(h.amount)}
                      </Text>
                    </PressCard>
                  );
                })}
              </View>
            ) : (
              <Text variant="caption" color={c.aText3}>
                None yet
              </Text>
            )}
          </View>
        )}
      </ScrollView>

      {/* Edit and the one way out, pinned: keeping a plan is what happens on its own, so there's no button for it. */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: insets.bottom + 16, backgroundColor: c.aCanvas }}>
        <View style={{ flexDirection: 'row', gap: 10, width: '100%', maxWidth: layout.maxWidth - space.gutter * 2, alignSelf: 'center' }}>
          {/* Button's style lands inside its Pressable, so each half gets a flex wrapper to share the row 50/50. */}
          <View style={{ flex: 1 }}>
            <Button tone="aFill" label="Edit" onPress={() => router.push({ pathname: '/new/details', params: { subId: sub.id } })} />
          </View>
          <View style={{ flex: 1 }}>
            {/* On a trial (C02) the way out has a deadline. Home's "How to cancel" opens this page, so the guidance is this page's cancel dialog. */}
            <Button
              tone="aInk"
              label={trial ? `Cancel before ${new Date(sub.trialEnds! + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}` : 'I cancelled it'}
              onPress={() => {
                // With a cancel page, a trial's button goes there first; "Cancelled it?" waits for the way back.
                if (trial && link) open(link);
                setAsk('cancel');
              }}
            />
          </View>
        </View>
      </View>

      <Menu
        open={menu}
        onClose={() => setMenu(false)}
        title={sub.name}
        items={[
          { label: 'Edit details', ios: 'pencil', android: 'edit', onPress: () => router.push({ pathname: '/new/details', params: { subId: sub.id } }) },
          { label: 'Reminder', ios: 'bell', android: 'notifications', onPress: () => router.push(`/reminder/${sub.id}`) },
          {
            label: 'It was one-time',
            ios: '1.circle',
            android: 'looks_one',
            onPress: () => {
              // The plan goes and its paid charges stay as payments; Undo brings it all back.
              const id = sub.id;
              goBack();
              const undo = planWasOneTime(id);
              if (undo) showToast('Logged as a payment', { undo });
            },
          },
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
    </View>
  );
}
