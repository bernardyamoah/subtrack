import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { DayReceipt } from '@/components/day-receipt';
import { IconButton } from '@/components/icon-button';
import type { ReceiptRef } from '@/components/receipt';
import { useReceiptPages } from '@/components/receipt-pages';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { useSafe } from '@/data/safe';
import { useExpenses } from '@/data/spending';
import { usePrefs } from '@/data/prefs';
import { useToday } from '@/data/today';
import { pageFile } from '@/domain/receipt-pages';
import { shareReceipts } from '@/lib/share-receipt';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';

// The page behind the paper slip, fixed so the saved image never follows the app theme.
const PAGE = '#F2F2F0';

/** 33c Day slip (K55): one day's payments as a slip in the chosen receipt style, from Safe to spend or a day on Spending. */
export default function DaySlip() {
  const { date: param } = useLocalSearchParams<{ date?: string }>();
  const today = useToday();
  const date = param ?? today;
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const expenses = useExpenses();
  const { safe } = useSafe();
  const ref = useRef<ReceiptRef>(null);
  const [busy, setBusy] = useState(false);
  const list = expenses.filter((e) => e.date === date);
  const safeLine = date === today && safe ? { perDay: safe.perDay, left: safe.left } : undefined;
  // K64: a long day is measured from its real layout and saved as pages of at most 800 dp (shown stacked).
  const style = usePrefs((p) => p.receiptStyle);
  const { measure, cuts, onPageHeight } = useReceiptPages([date, style ?? '', list.length, today].join('|'));
  // Follows the share sheet's Split / One image choice.
  const split = usePrefs((p) => p.receiptSplit !== false);
  const pages = split && cuts && cuts.length > 1 ? cuts : null;
  const pageRefs = useRef<(ReceiptRef | null)[]>([]);
  const title = date === today ? 'Today' : new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

  const save = async () => {
    if (!ref.current || busy) return;
    setBusy(true);
    try {
      const file = `subtrack-${date}.png`;
      const items = pages ? pages.map((_, i) => ({ view: pageRefs.current[i], file: pageFile(file, i, pages.length) })) : [{ view: ref.current, file }];
      await shareReceipts(items, 'Your day on subtrack');
      showToast('Slip saved');
    } catch {
      showToast('Couldn’t save the slip');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <Screen tabBar={false}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
          <Text variant="heading" accessibilityRole="header">
            {title}
          </Text>
          <View style={{ width: 48 }} />
        </View>
        {list.length ? (
          // The slip is always paper here: it's what gets saved (receipts/SPEC.md).
          <View style={{ paddingBottom: 96 }}>
            {/* The whole slip: measured for pages, and the image itself when it fits on one. Off-screen when it
                doesn't, so the pages below are what you see and what gets saved. */}
            <View pointerEvents={pages ? 'none' : 'auto'} style={pages ? { position: 'absolute', left: -10000, top: 0 } : null} accessibilityElementsHidden={!!pages} importantForAccessibility={pages ? 'no-hide-descendants' : 'auto'}>
              <DayReceipt ref={ref} measure={measure} list={list} date={date} bg={PAGE} paper="paper" safe={safeLine} />
            </View>
            {pages?.map((p, i) => (
              <DayReceipt
                key={`${pages.length}:${i}`}
                ref={(r) => {
                  pageRefs.current[i] = r;
                }}
                page={p}
                onHeight={onPageHeight}
                list={list}
                date={date}
                paper="paper"
                safe={safeLine}
              />
            ))}
          </View>
        ) : (
          <Text variant="body" soft style={{ textAlign: 'center', paddingTop: 40 }}>
            No payments
          </Text>
        )}
      </Screen>
      {list.length > 0 && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: insets.bottom + 24, backgroundColor: c.canvas }}>
          <View style={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
            <Button label={pages ? `Save ${pages.length} images` : 'Save image'} icon={{ ios: 'square.and.arrow.down', android: 'download' }} onPress={save} disabled={busy} />
          </View>
        </View>
      )}
    </View>
  );
}
