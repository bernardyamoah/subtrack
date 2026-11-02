import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Mascot } from '@/components/mascot';
import { Icon } from '@/components/icon';
import { Dialog } from '@/components/dialog';
import { Menu } from '@/components/menu';
import { showToast } from '@/components/toast';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { chargeSummary, monthYear } from '@/data/charges';
import { brandColors } from '@/data/brands';
import { useToday } from '@/data/today';
import { reminderFor, removeSubscription, restoreSubscription, usePriceChanges, useReminders, useSubscriptions } from '@/data/store';
import { cedi, cediShort, dueLabel } from '@/domain/money';
import { remindLabel } from '@/domain/reminder';
import { useTheme } from '@/theme/theme';
import { accent, border, radius, space } from '@/theme/tokens';
import { goBack } from '@/navigation/go-back';

const per = { weekly: '/ week', monthly: '/ month', yearly: '/ year' } as const;

function RoundOnBrand({ ios, android, label, onPress }: { ios: 'chevron.left' | 'ellipsis'; android: 'arrow_back' | 'more_horiz'; label: string; onPress?: () => void }) {
  return (
    <PressCard onPress={onPress ?? (() => {})} accessibilityLabel={label} fill="#FFFFFF" outline={accent.lineOnAccent} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', boxShadow: 'none' }}>
      <Icon ios={ios} android={android} size={20} color={accent.onAccent} />
    </PressCard>
  );
}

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

  if (!sub) {
    // Deleted, cancelled, or an old link: say so kindly and offer the way back.
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.paper, gap: 14, padding: 32 }}>
        <Mascot state="sad" size="lg" />
        <Text variant="title" style={{ textAlign: 'center' }} accessibilityRole="header">
          This subscription is gone
        </Text>
        <View style={{ alignSelf: 'stretch', paddingTop: 8 }}>
          <Button label="Back to Home" onPress={() => router.replace('/')} />
        </View>
      </View>
    );
  }

  const band = brandColors[sub.brand] ?? c.solid;
  // Since we started tracking it: every charge, the total, and the month it began.
  const summary = chargeSummary(sub, today);
  const charges = summary.charges.slice(0, 6);
  const paid = summary.paid;
  const change = priceChanges.find((p) => p.id === sub.id);

  return (
    <ScrollView style={{ backgroundColor: band }} contentContainerStyle={{ flexGrow: 1 }} bounces={false}>
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: space.gutter, paddingBottom: 26, gap: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <RoundOnBrand ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
          <RoundOnBrand ios="ellipsis" android="more_horiz" label="More options" onPress={() => setMenu(true)} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BrandIcon slug={sub.brand} label={sub.name} size={52} outline="#FFFFFF" />
          <Text variant="title" color="#FFFFFF">
            {sub.name}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <Text variant="display" color="#FFFFFF" style={{ fontSize: 48, lineHeight: 50 }} selectable>
            {cedi(sub.amount)}
          </Text>
          <Text variant="body" color="#FFFFFFB3" style={{ paddingBottom: 6 }}>
            {per[sub.cycle]}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, backgroundColor: accent.sun, borderWidth: border.width, borderColor: accent.lineOnAccent }}>
            <Icon ios="calendar.badge.clock" android="event_upcoming" size={15} color={accent.onAccent} />
            <Text variant="label" color={accent.onAccent}>
              Next: {dueLabel(sub.nextCharge, today)}
            </Text>
          </View>
          {/* A price rise is a fact to know, not a siren: a quiet chip beside the next date. */}
          {change && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: border.width, borderColor: accent.lineOnAccent }}>
              <Icon ios="arrow.up.right" android="trending_up" size={14} color={accent.tomato} />
              <Text variant="label" color={accent.tomato}>
                Up {Math.round(((change.to - change.from) / change.from) * 100)}% since {new Date(change.sinceDate + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}
              </Text>
            </View>
          )}
        </View>
      </View>

      <View
        style={{
          flex: 1,
          backgroundColor: c.paper,
          borderTopLeftRadius: 30,
          borderTopRightRadius: 30,
          borderWidth: border.width,
          borderBottomWidth: 0,
          borderColor: accent.lineOnAccent,
          padding: space.gutter,
          gap: 16,
          paddingBottom: insets.bottom + 32,
        }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {[
            [cediShort(paid), 'paid so far'],
            [`${summary.charges.length}×`, 'charges'],
            [monthYear(summary.since).replace(/ (\d\d)(\d\d)$/, " '$2"), 'since'],
          ].map(([v, l]) => (
            <View key={l} style={{ flex: 1, padding: 12, borderRadius: radius.sm, backgroundColor: c.surface, borderWidth: border.soft, borderColor: c.line, gap: 2 }}>
              <Text variant="name">{v}</Text>
              <Text variant="label" soft>
                {l}
              </Text>
            </View>
          ))}
        </View>

        <Text variant="heading">Charges</Text>
        {!charges.length && (
          <Text variant="detail" soft>
            No charges yet. The first one is due {dueLabel(sub.nextCharge, today).toLowerCase()}.
          </Text>
        )}
        {charges.length > 0 && (
          <View style={{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: border.soft, borderColor: c.line, overflow: 'hidden' }}>
            {charges.map((h, i) => {
              const before = charges[i + 1];
              const rise = before && h.amount > before.amount ? h.amount - before.amount : 0;
              return (
                <View key={h.date} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.inkFaint }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text variant="name" style={{ fontSize: 15 }}>
                        {new Date(h.date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}
                      </Text>
                      {rise > 0 && (
                        <View style={{ paddingVertical: 2, paddingHorizontal: 7, borderRadius: 999, backgroundColor: c.tomatoSoft }}>
                          <Text variant="label" color={accent.tomato} style={{ fontSize: 11 }}>
                            +{cediShort(rise)}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text variant="detail" soft>
                      {sub.sourceLabel}
                    </Text>
                  </View>
                  <Text variant="name" style={{ fontSize: 15 }}>
                    {cedi(h.amount)}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        <PressCard
          onPress={() => router.push(`/reminder/${sub.id}`)}
          accessibilityLabel={`Reminder: ${reminder}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14, boxShadow: 'none', borderWidth: border.soft }}>
          <Icon ios="bell.badge" android="notifications_active" size={20} color={c.ink} />
          <Text variant="body" style={{ flex: 1, fontFamily: 'DMSans_600SemiBold' }}>
            {reminderOn ? `Remind me ${reminder.toLowerCase()}` : 'Reminder off'}
          </Text>
          <Icon ios="chevron.right" android="chevron_right" size={18} color={c.ink} />
        </PressCard>

        {/* One quiet action: keeping a plan is what happens on its own, so there's no button for it. */}
        <PressCard onPress={() => setAsk('cancel')} accessibilityLabel={`I've cancelled ${sub.name}`} style={{ height: 56, borderRadius: 999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: 'none' }}>
          <Icon ios="scissors" android="content_cut" size={18} color={accent.tomato} />
          <Text variant="name" color={accent.tomato} style={{ fontSize: 16 }}>
            I&apos;ve cancelled this
          </Text>
        </PressCard>
      </View>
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
