import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { BrandIcon, hasLogo } from '@/components/brand-icon';
import { CategoryIcon } from '@/components/category-icon';
import { Text } from '@/components/text';
import { logoForMerchant, sourceLabels } from '@/data/brands';
import { categoryOf, timeOf, type Category, type Expense } from '@/data/spending';
import { useAmountsHidden } from '@/data/privacy';
import { useSubscriptions } from '@/data/store';
import { cedi, original } from '@/domain/money';
import { CASH, FEES } from '@/domain/spending';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

export const paidFrom = (source: Expense['source']) => (source === 'cash' ? 'Cash' : sourceLabels[source]);

/**
 * The logo a payment shows: its plan's, the service's, or the shop, bank, gateway or brand its merchant
 * names (logoForMerchant). A cash withdrawal or a fee has no shop: it shows the wallet
 * or bank it came out of; so does money sent to a person from a mobile-money wallet (MTN MoMo,
 * Telecel Cash, AT Money…). Undefined when there's no artwork: the row shows its category.
 */
export function logoFor(e: Expense, planBrand?: string): string | undefined {
  if (planBrand ?? e.brand) return planBrand ?? e.brand;
  const known = logoForMerchant(e.merchant ?? e.name);
  if (known && hasLogo(known)) return known;
  const fromWallet = e.category === TRANSFERS && WALLETS.has(e.source);
  return e.category === CASH || e.category === FEES || fromWallet ? sourceLogo([e]) : undefined;
}

const TRANSFERS = 'transfers';
/** Mobile-money wallets: a transfer from one shows the wallet's network. */
const WALLETS = new Set<Expense['source']>(['mtnmomo', 'telecelcash', 'atmoney', 'mpesa', 'airtelmoney', 'orangemoney', 'moovmoney', 'tigopesa', 'paytm', 'phonepe']);

/** The wallet or bank a set of payments came out of, when it's one we have a logo for. */
export function sourceLogo(list: Expense[]): string | undefined {
  const sources = new Set(list.map((e) => e.source));
  const [only] = sources;
  return sources.size === 1 && only !== 'cash' && hasLogo(only) ? only : undefined;
}
export { timeOf } from '@/data/spending';

/**
 * One payment in a list: a subscription keeps its logo and plan name; a known shop, bank or
 * gateway shows its logo; everything else shows its category's icon. A refunded charge is
 * crossed out and says "Refunded"; `flag` ("Twice in 4 min") replaces the line under in danger. The line under says where it's filed and what paid for it. Ink row: 14 / 16
 * padding, a hairline inset to the text between rows, `fill` when pressed.
 */
export function ExpenseRow({ e, categories, first, sub, onPress, hideCategory, flag, date }: { e: Expense; categories: Category[]; first: boolean; sub?: string; onPress?: () => void; hideCategory?: boolean; flag?: string; date?: string }) {
  // cedi() reads the mask and the currency at call time: no memo, and the hook redraws the row when either changes.
  'use no memo';
  const { c } = useTheme();
  useAmountsHidden();
  // A refunded charge stays in its day, crossed out, and says so; a charge made twice says that instead (K05r).
  const refunded = !!e.refunded;
  const note = refunded ? 'Refunded' : flag;
  const subs = useSubscriptions();
  const plan = e.subId ? subs.find((s) => s.id === e.subId) : undefined;
  const cat = categoryOf(e.category, categories);
  const logo = logoFor(e, plan?.brand);
  // A hand-logged payment is named after its category: don't say it twice.
  const line = sub ?? [date, hideCategory || e.name === cat.label ? null : cat.label, paidFrom(e.source), e.fx ? original(e.fx.amount, e.fx.currency) : e.usd ? `$${e.usd}` : null, e.note ? `“${e.note}”` : null].filter(Boolean).join(' · ');
  return (
    <Pressable
      // A plan charge with no payment logged (`p-…`, from the merged log) opens its plan.
      onPress={onPress ?? (() => router.push(e.id.startsWith('p-') && e.subId ? `/sub/${e.subId}` : `/spend/${e.id}`))}
      accessibilityRole="button"
      accessibilityLabel={`${e.name}, ${cedi(e.amount)}, ${note ?? line}${e.at ? `, ${timeOf(e.at)}` : ''}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16, backgroundColor: pressed ? c.aFill : 'transparent' })}>
      {logo ? <BrandIcon slug={logo} label={e.name} size={48} /> : <CategoryIcon category={cat} size={48} />}
      {/* The hairline sits on the text side, so it starts where the titles do. */}
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, paddingVertical: 14, paddingRight: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.aHairline }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" numberOfLines={1}>
            {e.name}
          </Text>
          {note ? (
            <Text variant="caption" color={refunded ? c.aSuccess : c.aDanger} style={{ fontFamily: fonts.body }} numberOfLines={1}>
              {note}
            </Text>
          ) : (
            <Text variant="caption" soft numberOfLines={1}>
              {line}
            </Text>
          )}
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text variant="body" color={refunded ? c.aText2 : undefined} style={{ fontFamily: fonts.body, textDecorationLine: refunded ? 'line-through' : 'none' }}>
            {e.usd || e.fx ? '≈ ' : ''}
            {cedi(e.amount)}
          </Text>
          {e.at && (
            <Text variant="caption" soft>
              {timeOf(e.at)}
            </Text>
          )}
        </View>
      </View>
    </Pressable>
  );
}
