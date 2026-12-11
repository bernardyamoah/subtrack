import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { AaveScreen, AHeading, ARow } from '@/components/aave';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { homePer, setManualRate, useFx } from '@/data/fx';
import { useAmountsHidden } from '@/data/privacy';
import { updateSettings, useSettings } from '@/data/settings';
import { useExpenses } from '@/data/spending';
import { currency, figure, format, oftenUsed } from '@/domain/currency';
import { original } from '@/domain/money';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { fonts, motion, radius } from '@/theme/tokens';

const SEAM = 6;

/**
 * Show amounts in another currency. Every figure on every screen changes, and the app's screens are redrawn for it
 * (the stack is keyed on it), so it lands back here on top of Settings.
 */
function showIn(code: string, home: string) {
  if (code !== home && !homePer(code)) return showToast('No rate for that currency yet');
  haptic.select();
  updateSettings({ showIn: code });
  showToast(`Showing amounts in ${code === home ? currency(code).name.toLowerCase() : currency(code).name}`);
  setTimeout(() => {
    router.navigate('/(tabs)/settings');
    router.push('/settings/currency');
  }, 0);
}

/** One half of the converter: what it's for, the figure, and the currency as a chip. */
function Half({ label, amount, code, top, onChip }: { label: string; amount: string; code: string; top: boolean; onChip?: () => void }) {
  const { c } = useTheme();
  const big = 22;
  const small = SEAM;
  return (
    <View style={{ backgroundColor: c.aFill, padding: 20, gap: 6, borderTopLeftRadius: top ? big : small, borderTopRightRadius: top ? big : small, borderBottomLeftRadius: top ? small : big, borderBottomRightRadius: top ? small : big }}>
      <Text variant="caption" color={c.aText3}>
        {label}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text color={c.aText} numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, fontFamily: fonts.body, fontSize: 32, lineHeight: 38, letterSpacing: -1 }}>
          {amount}
        </Text>
        {onChip ? (
          <Pressable
            onPress={onChip}
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${currency(code).name}. Change`}
            hitSlop={6}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, height: 36, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: c.aSurface, opacity: pressed ? 0.7 : 1 })}>
            <Text variant="body" color={c.aText}>
              {code}
            </Text>
            <Icon ios="chevron.down" android="expand_more" size={16} color={c.aText3} />
          </Pressable>
        ) : (
          // Home is set once, from the country at onboarding: shown, not changed here.
          <View accessibilityLabel={`${label}: ${currency(code).name}`} style={{ height: 36, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: c.aSurface, justifyContent: 'center' }}>
            <Text variant="body" color={c.aText}>
              {code}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

/** The rate, when it was fetched, and your own rate instead (the switch shows its field). */
function RateRows({ home, alt }: { home: string; alt: string }) {
  'use no memo'; // homePer reads the fx store directly
  const { c } = useTheme();
  const fx = useFx();
  const per = homePer(alt);
  const mine = fx.manual[alt];
  const [rate, setRate] = useState(mine ? String(mine) : '');
  const [editing, setEditing] = useState(false);
  const [focused, setFocused] = useState(false);
  const updated = mine ? 'Your rate' : fx.fetchedAt ? new Date(fx.fetchedAt).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : 'Not yet';

  const commit = () => {
    const n = Number(rate.replace(',', '.'));
    if (n > 0) {
      setManualRate(n, alt);
      return showToast(`Using ${original(n, home)} per ${alt}`);
    }
    // Left empty: back to today's rate if one of yours was set; otherwise nothing changed, and the switch goes off.
    setEditing(false);
    if (!mine) return;
    setManualRate(null, alt);
    showToast("Back to today's rate");
  };

  return (
    <View>
      <ARow first label="Rate" value={per ? `1 ${alt} = ${format(per, home)}` : 'No rate yet'} />
      <ARow label="Updated" value={updated} />
      <ARow
        label="Use my own rate"
        right={
          <Toggle
            aave
            value={editing || !!mine}
            label="Use my own rate"
            onChange={(v) => {
              setEditing(v);
              if (!v && mine) {
                setRate('');
                setManualRate(null, alt);
                showToast("Back to today's rate");
              }
            }}
          />
        }
      />
      {(editing || !!mine) && (
        <Animated.View entering={FadeIn.duration(motion.base)} exiting={FadeOut.duration(motion.fast)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderTopWidth: 1, borderTopColor: c.aHairline }}>
          <Text variant="body" color={c.aText} style={{ flex: 1 }}>
            {`${currency(home).short.trim()} per ${alt}`}
          </Text>
          <TextInput
            value={rate}
            onChangeText={setRate}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onEndEditing={commit}
            autoFocus={editing && !mine}
            inputMode="decimal"
            placeholder={per ? String(per) : '0.00'}
            placeholderTextColor={c.aText3}
            accessibilityLabel={`Your own rate, ${currency(home).name} per ${currency(alt).name}`}
            style={{ width: 132, height: 40, textAlign: 'right', paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: focused ? c.aViolet : c.aHairline, fontFamily: fonts.body, fontSize: 15, color: c.aText, fontVariant: ['tabular-nums'] }}
          />
        </Animated.View>
      )}
    </View>
  );
}

/** F07 Currency: a converter (home above, the other currency below, swap between them), the rate, and the usual currencies. */
export default function Currency() {
  'use no memo';
  const { c } = useTheme();
  const hidden = useAmountsHidden();
  const s = useSettings();
  useFx(); // re-read the rate when it changes
  const expenses = useExpenses();
  // The other currency: what amounts show in, or the dollar (the euro when the dollar is home).
  const alt = s.showIn !== s.home ? s.showIn : s.home === 'USD' ? 'EUR' : 'USD';
  const per = homePer(alt);
  const sample = expenses.find((e) => e.amount > 0)?.amount ?? 260;
  // Plans keep no currency of their own (dollar plans are converted when saved), so the log is what says.
  const often = oftenUsed(expenses.map((e) => (e.usd !== undefined ? 'USD' : e.fx?.currency)), s.home);
  // "GH₵ 200", "US$ 16.63": with the mark, as everywhere else; the figure masked while amounts are hidden.
  const mask = (n: number, code: string) => (hidden ? format(n, code).replace(figure(n, code), '••••') : format(n, code));

  return (
    <AaveScreen title="Currency">
      <View>
        <View style={{ gap: SEAM }}>
          <Half label="Keep amounts in" amount={mask(sample, s.home)} code={s.home} top />
          <Half label={s.showIn === alt ? 'Showing in' : 'Also show in'} amount={per ? mask(sample / per, alt) : '–'} code={alt} top={false} onChip={() => router.push({ pathname: '/settings/country', params: { pick: 'currency' } })} />
        </View>
        <Pressable
          onPress={() => showIn(s.showIn === s.home ? alt : s.home, s.home)}
          accessibilityRole="button"
          accessibilityLabel={s.showIn === s.home ? `Show amounts in ${currency(alt).name}` : `Show amounts in ${currency(s.home).name}`}
          hitSlop={4}
          style={({ pressed }) => ({ position: 'absolute', alignSelf: 'center', top: '50%', marginTop: -20, width: 40, height: 40, borderRadius: 20, backgroundColor: c.aViolet, borderWidth: 3, borderColor: c.aCanvas, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
          <Icon ios="arrow.up.arrow.down" android="swap_vert" size={18} color={c.aOnViolet} />
        </Pressable>
      </View>

      <RateRows key={alt} home={s.home} alt={alt} />

      <View style={{ gap: 10 }}>
        <AHeading>Often used</AHeading>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[s.home, ...often].map((code) => {
            const on = code === s.showIn;
            return (
              <Pressable
                key={code}
                onPress={() => !on && showIn(code, s.home)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={currency(code).name}
                style={({ pressed }) => ({ height: 36, paddingHorizontal: 14, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: on ? c.aVioletSoft : c.aFill, opacity: pressed ? 0.7 : 1 })}>
                <Text variant="body" color={on ? c.aVioletText : c.aText}>
                  {`${currency(code).short.trim()} ${code}`}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </AaveScreen>
  );
}
