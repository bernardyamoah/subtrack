import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { paidFrom, timeOf } from '@/components/expense-row';
import { Sheet, useSheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { Toggle } from '@/components/toggle';
import { setBalance, setLeftOut, useBalances, useLeftOut } from '@/data/spending';
import { shownAs } from '@/domain/money';
import type { PaymentSource } from '@/domain/types';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

/** "08:10" today, "Yesterday", or "Mon 23 Nov": when the balance was read or typed. */
const whenOf = (at: string) => {
  const day = at.slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  if (day === today) return timeOf(at);
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  return day === yesterday ? 'Yesterday' : new Date(at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
};

/** The figure typed, in the shown currency, as a number ("1,240.50" → 1240.5); NaN when it isn't one. */
const read = (typed: string) => Number(typed.replace(/,/g, ''));

function Save({ source, typed, start, counted }: { source: PaymentSource; typed: string; start: string; counted: boolean }) {
  const { close } = useSheet();
  const value = read(typed);
  const ok = typed.trim() !== '' && Number.isFinite(value) && value >= 0;
  return (
    <View style={{ alignSelf: 'stretch' }}>
      <Button
        tone="aInk"
        label="Save"
        disabled={!ok}
        onPress={() => {
          if (!ok) return;
          // Typed in the currency amounts are shown in; kept in the home currency like every balance.
          if (typed !== start) setBalance(source, value / shownAs().factor);
          setLeftOut(source, !counted);
          haptic.success();
          close();
        }}
      />
    </View>
  );
}

/**
 * M30a Account (from Safe to spend): the account's balance, which you can type over when the last text is out of
 * date, and whether it counts in Safe to spend. A typed balance stands until a newer text from the account. The
 * last account still counted can't be left out: Safe to spend needs one to start from.
 */
export default function AccountSheet() {
  const { c } = useTheme();
  const { source } = useLocalSearchParams<{ source: PaymentSource }>();
  const balances = useBalances();
  const leftOut = useLeftOut();
  const b = balances.find((x) => x.source === source);
  const as = shownAs();
  const start = b ? (b.amount * as.factor).toFixed(as.whole ? 0 : 2) : '';
  const [typed, setTyped] = useState(start);
  const [counted, setCounted] = useState(!leftOut.includes(source));
  const [lastOne, setLastOne] = useState(false);
  const others = balances.filter((x) => x.source !== source && !leftOut.includes(x.source)).length;
  const name = paidFrom(source);

  return (
    <Sheet footer={<Save source={source} typed={typed} start={start} counted={counted} />}>
      <View style={{ gap: 20 }}>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <BrandIcon slug={source} label={name} size={64} />
          <Text variant="bodyRegular" color={c.aText2} accessibilityRole="header" style={{ marginTop: 6 }}>
            {name}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, alignSelf: 'stretch' }}>
            {as.prefix ? (
              <Text color={c.aText} style={{ fontFamily: fonts.body, fontSize: 44, lineHeight: 52, letterSpacing: -2.2 }}>
                {as.prefix.trim()}
              </Text>
            ) : null}
            <TextInput
              value={typed}
              onChangeText={(t) => setTyped(t.replace(/[^\d.,]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={c.aText3}
              selectionColor={c.aViolet}
              cursorColor={c.aViolet}
              accessibilityLabel={`${name} balance`}
              selectTextOnFocus
              style={{ minWidth: 80, maxWidth: '80%', fontFamily: fonts.body, fontSize: 44, lineHeight: 52, letterSpacing: -2.2, color: c.aText, fontVariant: ['tabular-nums'], paddingVertical: 0 }}
            />
            {as.suffix ? (
              <Text color={c.aText} style={{ fontFamily: fonts.body, fontSize: 44, lineHeight: 52, letterSpacing: -2.2 }}>
                {as.suffix.trim()}
              </Text>
            ) : null}
          </View>
          <View style={{ height: 24, paddingHorizontal: 10, borderRadius: radius.sm, backgroundColor: c.aFill, justifyContent: 'center' }}>
            <Text variant="caption" color={c.aText2} style={{ fontSize: 12, lineHeight: 16 }}>
              {b ? `${b.manual ? 'Set by you' : 'From the last alert'} · ${whenOf(b.at)}` : 'No balance yet'}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 20, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.aSurface }}>
          <View style={{ flex: 1, gap: 2, paddingVertical: 12 }}>
            <Text variant="body" color={c.aText}>
              Count in Safe to spend
            </Text>
            {lastOne ? (
              <Text variant="caption" color={c.aText2} accessibilityLiveRegion="polite">
                One account has to count
              </Text>
            ) : null}
          </View>
          <Toggle
            aave
            value={counted}
            label="Count in Safe to spend"
            onChange={(v) => {
              // Safe to spend works from what's in your accounts: one has to count. Said in place, not in a toast.
              if (!v && !others) {
                haptic.warn();
                return setLastOne(true);
              }
              setCounted(v);
            }}
          />
        </View>
      </View>
    </Sheet>
  );
}
