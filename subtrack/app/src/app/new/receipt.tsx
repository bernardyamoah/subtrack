import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useAmountsHidden } from '@/data/privacy';
import { ARow, ATile } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Dialog } from '@/components/dialog';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { brands, paymentSources } from '@/data/brands';
import { cardsByLast4, SAMPLE_RECEIPT } from '@/data/sample-receipt';
import { addSubscription, removeSubscription } from '@/data/store';
import { cedi } from '@/domain/money';
import { parseReceipt } from '@/domain/receipt-parser';
import { weekdayDate } from '@/domain/today';
import type { PaymentSource } from '@/domain/types';
import { useTheme } from '@/theme/theme';
import { fonts, layout, radius, space } from '@/theme/tokens';
import { FlowBand, Group, Pill, Pinned } from '@/screens/band';
import { figureAt } from '@/screens/band-style';
import { goBack } from '@/navigation/go-back';

const per = { weekly: 'week', monthly: 'month', yearly: 'year' } as const;

/** Check what we found: the plan and its amount on the dark band, then the rest to check, each opening Details. */
export default function ReceiptCheck() {
  'use no memo'; // cedi() reads the mask, currency and rate at call time
  useAmountsHidden(); // re-render when the mask, currency or rate change
  const { c } = useTheme();
  // The text read off the photo by the scanner; the web preview has no OCR and shows the sample.
  const { text } = useLocalSearchParams<{ text?: string }>();
  const r = useMemo(
    () =>
      parseReceipt(
        text ?? (process.env.EXPO_OS === 'web' ? SAMPLE_RECEIPT.text : ''),
        brands.map((b) => b.name),
      ),
    [text],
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
    { key: 'Next charge', value: r.nextCharge ? weekdayDate(r.nextCharge.value) : undefined, ios: 'calendar', android: 'calendar_month' },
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

  const title = brand ? brand.name : 'Check what we found';

  return (
    <View style={{ flex: 1, backgroundColor: c.aCanvas }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140, gap: 16 }}>
        <FlowBand onBack={() => goBack()}>
          {r.amount && brand ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <BrandIcon slug={brand.slug} label={brand.name} size={56} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="caption" color={c.aBandText2}>
                    From your receipt
                  </Text>
                  <Text accessibilityRole="header" color={c.aBandText} numberOfLines={1} style={{ fontFamily: fonts.body, fontSize: 20, lineHeight: 26 }}>
                    {r.plan?.value ?? title}
                  </Text>
                </View>
              </View>
              <Text color={c.aBandText} numberOfLines={1} adjustsFontSizeToFit style={figureAt(48)} accessibilityLabel={`${cedi(r.amount.value)} a ${per[cycle]}`}>
                {cedi(r.amount.value)}
              </Text>
              {repeats && (
                <View style={{ alignSelf: 'flex-start', height: 36, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: c.aBandText, justifyContent: 'center' }}>
                  <Text variant="body" color={c.aBand}>
                    {repeats}
                  </Text>
                </View>
              )}
            </>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={{ width: 56, height: 56, borderRadius: radius.tile, borderCurve: 'continuous', backgroundColor: c.aBandFill, alignItems: 'center', justifyContent: 'center' }}>
                <Icon ios="doc.text.viewfinder" android="receipt_long" size={24} color={c.aBandText} />
              </View>
              <Text accessibilityRole="header" color={c.aBandText} style={{ flex: 1, fontFamily: fonts.body, fontSize: 20, lineHeight: 26 }}>
                Check what we found
              </Text>
            </View>
          )}
        </FlowBand>

        <View style={{ gap: 8, paddingHorizontal: space.gutter, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
          <Text variant="caption" color={c.aText2} style={{ paddingHorizontal: 4 }}>
            Check what we read
          </Text>
          <Group>
            {rows.map((row, i) => (
              <ARow
                key={row.key}
                first={i === 0}
                lead={<ATile ios={row.ios as never} android={row.android as never} />}
                label={row.key}
                value={row.value ?? 'Not found'}
                danger={!row.value}
                onPress={() => router.push({ pathname: '/new/details', params: editParams })}
              />
            ))}
          </Group>
        </View>
      </ScrollView>
      <Pinned bg={c.aCanvas}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {/* Another receipt: back to the camera. */}
          <View style={{ flex: 1 }}>
            <Pill label="Scan again" fill={c.aCanvas} text={c.aText} outline={c.aBorder} onPress={() => router.replace('/new/scan')} />
          </View>
          <View style={{ flex: 1 }}>
            <Button tone="aInk" label={brand ? `Add ${brand.name}` : 'Fill in details'} onPress={add} />
          </View>
        </View>
      </Pinned>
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
