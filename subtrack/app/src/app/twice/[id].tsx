/**
 * Charged twice: the same amount at the same place and account minutes apart. Each charge with the
 * text it came from, then "It's fine" (they were all meant) or "Ask for a refund" (a prepared message
 * to share with the place or the bank). `id` is the group's latest charge.
 */
import { useLocalSearchParams } from 'expo-router';
import { ScrollView, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { logoFor, paidFrom } from '@/components/expense-row';
import { ARoundButton } from '@/components/aave';
import { Icon } from '@/components/icon';
import { MessageText } from '@/components/message-text';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { useAmountsHidden } from '@/data/privacy';
import { categoryOf, chargedAs, markTwiceOk, restoreSpending, snapshot, timeOf, timesOf, useChargeGroups, useSources, type Expense } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { cedi, cediRaw } from '@/domain/money';
import type { Source } from '@/domain/sources';
import { weekdayDate } from '@/domain/today';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { fonts, layout, space } from '@/theme/tokens';

const none: Expense[] = [];
const per = { weekly: 'week', monthly: 'month', yearly: 'year' } as const;

/** A 56 px logo (radius 17), or the category's glyph when the place has none. */
function Logo({ e, brand }: { e: Expense; brand?: string }) {
  const { c } = useTheme();
  const slug = logoFor(e, brand);
  const cat = categoryOf(e.category);
  return (
    <View style={{ width: 56, height: 56, borderRadius: 17, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: c.aFill, alignItems: 'center', justifyContent: 'center' }}>
      {slug ? <BrandIcon slug={slug} label={e.name} size={56} outline="transparent" /> : <Icon ios={cat.ios as never} android={cat.android as never} size={26} color={c.aText} />}
    </View>
  );
}

/** One charge: its time, then the text it came from. */
function Charge({ e, source }: { e: Expense; source?: Source }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Text color={c.aText2} style={{ fontFamily: fonts.body, fontSize: 13, lineHeight: 18 }}>
        {e.at ? timeOf(e.at) : weekdayDate(e.date)}
      </Text>
      {source ? (
        <View style={{ alignSelf: 'flex-start', maxWidth: '100%', padding: 14, backgroundColor: c.aFill, borderTopLeftRadius: 18, borderTopRightRadius: 18, borderBottomRightRadius: 18, borderBottomLeftRadius: 6 }}>
          <MessageText color={c.aText} style={{ fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 }}>
            {source.text}
          </MessageText>
        </View>
      ) : (
        <Text color={c.aText3} style={{ fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 }}>
          Not on this phone any more
        </Text>
      )}
    </View>
  );
}

export default function ChargedTwice() {
  'use no memo';
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const hidden = useAmountsHidden();
  const group = useChargeGroups().get(id);
  const sources = useSources(group ?? none);
  const subs = useSubscriptions();
  const page = { flexGrow: 1, width: '100%' as const, maxWidth: layout.maxWidth, alignSelf: 'center' as const, paddingTop: insets.top + 4, paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 24, gap: 24 };

  // Marked fine or refunded since: nothing to show while it leaves.
  if (!group) {
    return (
      <ScrollView style={{ backgroundColor: c.aCanvas }} contentContainerStyle={page}>
        <View style={{ height: 44, justifyContent: 'center' }}>
          <ARoundButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
        </View>
      </ScrollView>
    );
  }

  const e = group.at(-1)!;
  const n = group.length;
  const plan = e.subId ? subs.find((s) => s.id === e.subId) : undefined;
  const minutes = Math.max(1, Math.round((Date.parse(e.at ?? e.date) - Date.parse(group[0].at ?? group[0].date)) / 60_000));
  const times = n === 2 ? 'twice' : `${n} times`;
  const account = paidFrom(e.source);

  const fine = () => {
    const before = snapshot();
    // Leave first: the update below ends the group, and this screen with it.
    goBack();
    markTwiceOk(id);
    showToast(n === 2 ? 'Kept both' : 'Kept all', { undo: () => restoreSpending(before) });
  };
  const refund = () => {
    // The real figure, even while amounts are hidden on screen.
    const amount = e.usd !== undefined || e.fx ? chargedAs(e) : cediRaw(e.amount);
    const refs = group.map((x) => x.ref).filter(Boolean);
    const message = [
      `I was charged ${amount} ${times} at ${e.name} on ${weekdayDate(e.date)}, at ${timesOf(group)}, from my ${account} account.`,
      refs.length ? `References: ${refs.join(', ')}.` : null,
      `I made one payment. Please refund the extra ${n === 2 ? 'charge' : 'charges'}.`,
    ]
      .filter(Boolean)
      .join('\n');
    void Share.share({ message });
  };

  return (
    <ScrollView key={hidden ? 'hidden' : 'shown'} style={{ backgroundColor: c.aCanvas }} contentContainerStyle={page}>
      <View style={{ height: 44, justifyContent: 'center' }}>
        <ARoundButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
      </View>

      <View style={{ gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Logo e={group[0]} brand={plan?.brand} />
          <View style={{ marginLeft: -16, borderRadius: 20, borderCurve: 'continuous', borderWidth: 3, borderColor: c.aCanvas }}>
            <Logo e={e} brand={plan?.brand} />
          </View>
          <View style={{ position: 'absolute', left: 30, top: -8, height: 22, minWidth: 30, paddingHorizontal: 7, borderRadius: 11, backgroundColor: c.aDanger, borderWidth: 2, borderColor: c.aCanvas, alignItems: 'center', justifyContent: 'center' }}>
            <Text color={c.aOnInk} style={{ fontFamily: fonts.body, fontSize: 12, lineHeight: 15 }}>
              ×{n}
            </Text>
          </View>
        </View>
        <View style={{ gap: 6 }}>
          <Text accessibilityRole="header" color={c.aText} style={{ fontFamily: fonts.body, fontSize: 26, lineHeight: 32, letterSpacing: -0.5 }}>
            {cedi(e.amount)} {times} on {weekdayDate(e.date)}
          </Text>
          <Text color={c.aText2} style={{ fontFamily: fonts.regular, fontSize: 15, lineHeight: 21 }}>
            Same amount, same {account} account, {minutes} {minutes === 1 ? 'minute' : 'minutes'} apart
          </Text>
        </View>
      </View>

      <View style={{ gap: 16 }}>
        {group.map((x) => (
          <Charge key={x.id} e={x} source={sources.get(x.id)} />
        ))}
      </View>

      {plan && (
        <Text color={c.aText3} style={{ fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 }}>
          {plan.name} bills once a {per[plan.cycle]}.
        </Text>
      )}

      <View style={{ flex: 1 }} />
      <View style={{ gap: 10 }}>
        <Button tone="aFill" label="It's fine" onPress={fine} />
        <Button tone="aInk" label="Ask for a refund" onPress={refund} />
      </View>
    </ScrollView>
  );
}
