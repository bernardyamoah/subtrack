import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Dialog } from '@/components/dialog';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { brands, paymentSources } from '@/data/brands';
import { cardsByLast4, SAMPLE_RECEIPT } from '@/data/sample-receipt';
import { addSubscription, removeSubscription } from '@/data/store';
import { cedi } from '@/domain/money';
import { parseReceipt } from '@/domain/receipt-parser';
import type { PaymentSource } from '@/domain/types';
import { useTheme } from '@/theme/theme';
import { accent, border, elevation, radius, space } from '@/theme/tokens';
import { goBack } from '@/navigation/go-back';

const BRAND_BAND = '#58CC02'; // Duolingo green
const per = { weekly: 'week', monthly: 'month', yearly: 'year' } as const;
const pretty = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/** 17 Check what we found: result first, every field shows the receipt line it came from. */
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

  const rows = [
    { key: 'Service', value: r.service?.value, from: r.plan?.from ?? r.service?.from, sure: !!r.service },
    { key: 'Amount', value: r.amount ? cedi(r.amount.value) : undefined, from: r.amount?.from, sure: !!r.amount },
    { key: 'Repeats', value: r.cycle ? cycle[0].toUpperCase() + cycle.slice(1) : undefined, from: r.cycle?.from, sure: !!r.cycle },
    // A card number is matched to one of your cards, so it's an inference worth confirming.
    { key: 'Paid from', value: source ? `${sourceLabel.replace(' card', '')} •• ${r.card?.value}` : undefined, from: r.card?.from, sure: false, slug: source },
  ];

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

  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: space.gutter, paddingBottom: 140, gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
          <Text variant="name">Check what we found</Text>
          <View style={{ width: 48 }} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radius.sm + 4, backgroundColor: c.surface, borderWidth: border.soft, borderColor: c.line }}>
          <View style={{ width: 46, height: 60, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: border.soft, borderColor: c.line, padding: 6, gap: 4 }}>
            <BrandIcon slug="duolingo" size={12} outline="transparent" />
            {[30, 22, 30, 16].map((w, i) => (
              <View key={i} style={{ width: w, height: 3, borderRadius: 2, backgroundColor: i === 1 ? accent.sun : '#D9D4CC' }} />
            ))}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="name" style={{ fontSize: 14 }}>
              {SAMPLE_RECEIPT.title}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Icon ios="checkmark.shield" android="verified_user" size={13} color={c.inkSoft} />
              <Text variant="label" soft>
                Read on device
              </Text>
            </View>
          </View>
          <Pressable accessibilityRole="button" hitSlop={10} onPress={() => router.replace('/new/scan')}>
            <Text variant="label" style={{ textDecorationLine: 'underline' }}>
              Change
            </Text>
          </Pressable>
        </View>

        {r.amount && brand && (
          <View style={{ padding: 16, gap: 12, borderRadius: radius.lg - 2, backgroundColor: BRAND_BAND, borderWidth: border.width, borderColor: accent.lineOnAccent, boxShadow: `0 ${elevation.offset + 2}px 0 ${c.shadow}` }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <BrandIcon slug={brand.slug} size={52} outline={accent.lineOnAccent} />
              <View>
                <Text variant="heading" color="#1E1712" style={{ fontSize: 22 }}>
                  {brand.name}
                </Text>
                <Text variant="detail" color="#1E1712B3">
                  {r.plan?.value ?? 'Plan'}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
              <Text variant="display" color="#1E1712" style={{ fontSize: 34, lineHeight: 36 }}>
                {cedi(r.amount.value)}
              </Text>
              <Text variant="body" color="#1E1712B3" style={{ paddingBottom: 3 }}>
                / {per[cycle]}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {[r.nextCharge && `Next: ${pretty(r.nextCharge.value)}`, 'Remind 2 days before'].filter(Boolean).map((t) => (
                <View key={t as string} style={{ paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: border.width, borderColor: '#1E1712' }}>
                  <Text variant="label" color="#1E1712">
                    {t}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={{ borderRadius: radius.md, backgroundColor: c.surface, borderWidth: border.width, borderColor: c.line, overflow: 'hidden' }}>
          {rows.map((row, i) => (
            <Pressable
              key={row.key}
              accessibilityRole="button"
              accessibilityLabel={`${row.key}: ${row.value ?? 'not found'}. Edit`}
              onPress={() => router.push({ pathname: '/new/details', params: editParams })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.inkFaint }}>
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: row.value ? (row.sure ? accent.mint : accent.sun) : accent.tomato,
                  borderWidth: border.soft,
                  borderColor: accent.lineOnAccent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Icon ios={row.sure ? 'checkmark' : 'questionmark'} android={row.sure ? 'check' : 'question_mark'} size={14} color={accent.onAccent} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text variant="label" soft>
                    {row.key}
                  </Text>
                  {!row.sure && row.value && (
                    <View style={{ paddingHorizontal: 6, borderRadius: 999, backgroundColor: accent.sun }}>
                      <Text variant="label" color={accent.onAccent} style={{ fontSize: 11 }}>
                        Check this
                      </Text>
                    </View>
                  )}
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {row.slug && <BrandIcon slug={row.slug} size={18} />}
                  {/* Evidence, not the headline: the result card above leads. */}
                  <Text variant="body" style={{ fontSize: 14, fontFamily: 'DMSans_600SemiBold' }}>
                    {row.value ?? 'Not found, tap to add'}
                  </Text>
                </View>
                {row.from && (
                  <Text variant="label" soft style={{ fontSize: 11, fontFamily: 'DMSans_500Medium' }} numberOfLines={1}>
                    from “{row.from}”
                  </Text>
                )}
              </View>
              <Icon ios="pencil" android="edit" size={16} color={c.inkSoft} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 24 }}>
        <Button label={brand ? `Add ${brand.name}` : 'Fill in the details'} onPress={add} />
      </View>
      <Dialog
        open={confirming}
        title={`Add ${brand?.name ?? 'this'}?`}
        changes={rows.filter((x) => x.value).map((x) => ({ label: x.key, to: x.value as string }))}
        confirmLabel="Add"
        onConfirm={commit}
        onCancel={() => setConfirming(false)}
      />
    </View>
  );
}
