import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Dialog } from '@/components/dialog';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { InkCard } from '@/components/ink';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { brands, paymentSources } from '@/data/brands';
import { cardsByLast4, SAMPLE_RECEIPT } from '@/data/sample-receipt';
import { addSubscription, removeSubscription } from '@/data/store';
import { cedi } from '@/domain/money';
import { parseReceipt } from '@/domain/receipt-parser';
import type { PaymentSource } from '@/domain/types';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';

const per = { weekly: 'week', monthly: 'month', yearly: 'year' } as const;
const pretty = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/** K23 Check what we found: the plan and its amount on the ink card, then the rest to check, each opening Details. */
export default function ReceiptCheck() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const r = useMemo(
    () =>
      parseReceipt(
        SAMPLE_RECEIPT.text,
        brands.map((b) => b.name),
      ),
    [],
  );
  const brand = brands.find((b) => b.name === r.service?.value);
  const source: PaymentSource | undefined = r.card ? cardsByLast4[r.card.value] : undefined;
  const sourceLabel = paymentSources.find((s) => s.id === source)?.full ?? 'Unknown card';
  const cycle = r.cycle?.value ?? 'monthly';

  const repeats = r.cycle ? cycle[0].toUpperCase() + cycle.slice(1) : undefined;
  const card = source ? `${sourceLabel.replace(' card', '')} •• ${r.card?.value}` : undefined;
  // Service and amount are on the card; these rows are what's left to check. Each opens Details, filled in.
  const rows = [
    { key: 'Repeats', value: repeats, ios: 'arrow.2.squarepath', android: 'sync_alt' },
    // A card number is matched to one of your cards, so it's an inference worth confirming.
    { key: 'Paid from', value: card, ios: 'creditcard', android: 'credit_card' },
    { key: 'Next charge', value: r.nextCharge ? pretty(r.nextCharge.value) : undefined, ios: 'calendar', android: 'calendar_month' },
  ];
  // The confirm dialog lists everything that was found.
  const summary = [
    { key: 'Service', value: r.service?.value },
    { key: 'Amount', value: r.amount ? cedi(r.amount.value) : undefined },
    ...rows,
  ]
    .filter((x) => x.value)
    .map((x) => ({ label: x.key, to: x.value as string }));

  const editParams = {
    brand: brand?.slug ?? '',
    amount: r.amount ? String(r.amount.value) : '',
    cycle,
    next: r.nextCharge?.value ?? '',
    source: source ?? 'mtnmomo',
  };

  const [confirming, setConfirming] = useState(false);
  const add = () => {
    if (!r.amount || !brand) return router.push({ pathname: '/new/details', params: editParams });
    setConfirming(true);
  };
  const commit = () => {
    if (!r.amount || !brand) return;
    setConfirming(false);
    const id = addSubscription({ brand: brand.slug, name: brand.name, amount: r.amount.value, cycle, nextCharge: r.nextCharge?.value ?? '2026-12-01', source: source ?? 'mtnmomo', sourceLabel, category: brand.category });
    showToast(`${brand.name} added`, { undo: () => removeSubscription(id) });
    router.dismissAll();
    router.push(`/sub/${id}`);
  };

  // The card's figure: the mark small, the number big ("GH₵" "85").
  const [mark, ...figure] = r.amount ? cedi(r.amount.value).split(' ') : [];
  const title = brand ? brand.name : 'Check what we found';

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: space.gutter, paddingBottom: 180, gap: 20 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', minHeight: 48 }}>
          <Text variant="heading" accessibilityRole="header">
            Check what we found
          </Text>
          <View style={{ position: 'absolute', right: 0 }}>
            <IconButton ios="xmark" android="close" label="Close" onPress={() => goBack()} />
          </View>
        </View>

        {r.amount && brand && (
          <InkCard style={{ alignItems: 'center', gap: 12, paddingVertical: 20 }}>
            <BrandIcon slug={brand.slug} label={brand.name} size={48} />
            <Text variant="caption" color={c.heroSoft}>
              {r.plan?.value ?? title}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }} accessible accessibilityLabel={`${cedi(r.amount.value)} a ${per[cycle]}`}>
              {figure.length > 0 && (
                <Text variant="heading" color={c.heroSoft}>
                  {mark}
                </Text>
              )}
              <Text variant="display" color={c.heroInk}>
                {figure.length ? figure.join(' ') : mark}
              </Text>
            </View>
          </InkCard>
        )}

        <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
          {rows.map((row, i) => (
            <Pressable
              key={row.key}
              accessibilityRole="button"
              accessibilityLabel={`${row.key}: ${row.value ?? 'not found'}. Edit`}
              onPress={() => {
                haptic.press();
                router.push({ pathname: '/new/details', params: editParams });
              }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline, backgroundColor: pressed ? c.fill : 'transparent' })}>
              <View style={{ width: 32, height: 32, borderRadius: radius.sm - 2, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
                <Icon ios={row.ios as never} android={row.android as never} size={18} color={c.ink} />
              </View>
              <Text variant="body" style={{ flex: 1 }}>
                {row.key}
              </Text>
              <Text variant="label" color={row.value ? c.ink : c.danger} style={{ fontSize: 15 }} numberOfLines={1}>
                {row.value ?? 'Not found'}
              </Text>
              <Icon ios="chevron.right" android="chevron_right" size={18} color={c.inkSoft} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', left: space.gutter, right: space.gutter, bottom: insets.bottom + 24, gap: 4, alignItems: 'center' }}>
        <View style={{ alignSelf: 'stretch' }}>
          <Button label={brand ? `Add ${brand.name}` : 'Fill in the details'} onPress={add} />
        </View>
        {/* Another receipt: back to the camera. */}
        <Pressable accessibilityRole="button" onPress={() => router.replace('/new/scan')} style={{ minHeight: 48, minWidth: 160, alignItems: 'center', justifyContent: 'center' }}>
          <Text variant="body">Scan again</Text>
        </Pressable>
      </View>
      <Dialog
        open={confirming}
        title={`Add ${brand?.name ?? 'this'}?`}
        changes={summary}
        confirmLabel="Add"
        onConfirm={commit}
        onCancel={() => setConfirming(false)}
      />
    </View>
  );
}
