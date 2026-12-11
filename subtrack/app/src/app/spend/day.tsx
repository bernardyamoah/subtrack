import { useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { AaveScreen, ARoundButton, ARow } from '@/components/aave';
import { DayReceipt } from '@/components/day-receipt';
import type { ReceiptRef } from '@/components/receipt';
import { useReceiptPages } from '@/components/receipt-pages';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { useSafe } from '@/data/safe';
import { useExpenses } from '@/data/spending';
import { usePrefs } from '@/data/prefs';
import { useToday } from '@/data/today';
import { pageFile } from '@/domain/receipt-pages';
import { weekdayDate } from '@/domain/today';
import { shareReceipts } from '@/lib/share-receipt';
import { group } from '@/screens/band-style';
import { useTheme } from '@/theme/theme';

// The page behind the paper slip, fixed so the saved image never follows the app theme.
const PAGE = '#F2F2F0';

/** Its children laid out but moved off-screen and hidden from screen readers while `away`. */
function OffScreen({ away, children }: { away: boolean; children: ReactNode }) {
  if (!away) return <View>{children}</View>;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -10000, top: 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {children}
    </View>
  );
}

/** 33c Day slip (E10): one day's payments as a till roll slip, from Safe to spend or a day on Spending. */
export default function DaySlip() {
  const { date: param } = useLocalSearchParams<{ date?: string }>();
  const today = useToday();
  const date = param ?? today;
  const { c } = useTheme();
  const expenses = useExpenses();
  const { safe } = useSafe();
  const ref = useRef<ReceiptRef>(null);
  const [busy, setBusy] = useState(false);
  // Off: rows print the category instead of the shop's name (E10).
  const [names, setNames] = useState(true);
  const list = expenses.filter((e) => e.date === date);
  const safeLine = date === today && safe ? { perDay: safe.perDay, left: safe.left } : undefined;
  // K64: a long day is measured from its real layout and saved as pages of at most 800 dp (shown stacked).
  const { measure, cuts, onPageHeight } = useReceiptPages([date, list.length, today, names].join('|'));
  // Follows the share sheet's Split / One image choice.
  const split = usePrefs((p) => p.receiptSplit !== false);
  const pages = split && cuts && cuts.length > 1 ? cuts : null;
  const pageRefs = useRef<(ReceiptRef | null)[]>([]);
  const title = date === today ? 'Today' : weekdayDate(date);

  const save = async () => {
    if (!ref.current || busy) return;
    setBusy(true);
    try {
      const file = `subtrack-${date}.png`;
      const items = pages ? pages.map((_, i) => ({ view: pageRefs.current[i], file: pageFile(file, i, pages.length) })) : [{ view: ref.current, file }];
      await shareReceipts(items, 'Your day on subtrack');
      showToast('Slip saved');
    } catch {
      showToast('Couldn’t save the slip', { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const label = pages ? `Save ${pages.length} images` : 'Save image';
  const has = list.length > 0;
  return (
    <AaveScreen title={title} back="/spend" actions={has && <ARoundButton ios="square.and.arrow.up" android="ios_share" label={label} onPress={save} />} primary={has ? { label, onPress: save, disabled: busy } : undefined}>
      {has ? (
        // The slip is always paper here: it's what gets saved (receipts/SPEC.md).
        <View>
          {/* The whole slip: measured for pages, and the image itself when it fits on one. Off-screen when it
              doesn't, so the pages below are what you see and what gets saved. */}
          <OffScreen away={!!pages}>
            <DayReceipt ref={ref} measure={measure} list={list} date={date} bg={PAGE} safe={safeLine} names={names} />
          </OffScreen>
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
              safe={safeLine}
              names={names}
            />
          ))}
          <View style={[group(c), { paddingHorizontal: 16, marginTop: 16 }]}>
            <ARow first label="Show names" right={<Toggle aave value={names} label="Show names" onChange={setNames} />} />
          </View>
        </View>
      ) : (
        <Text variant="body" color={c.aText2} style={{ textAlign: 'center', paddingTop: 40 }}>
          No payments
        </Text>
      )}
    </AaveScreen>
  );
}
