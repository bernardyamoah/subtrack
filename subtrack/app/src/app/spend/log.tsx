import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ARow, ATile } from '@/components/aave';
import { Button } from '@/components/button';
import { CategoryPicker } from '@/components/category-picker';
import { DateDrawer } from '@/components/date-drawer';
import { paidFrom } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { SourcePicker } from '@/components/source-picker';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { addExpense, categoryOf, restoreSpending, snapshot, useCategories, type Expense } from '@/data/spending';
import { useToday } from '@/data/today';
import { cediRaw } from '@/domain/money';
import { weekdayDate } from '@/domain/today';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { Band, BandIcon } from '@/screens/band';
import { group } from '@/screens/band-style';
import { useTheme } from '@/theme/theme';
import { fonts, layout, radius, space } from '@/theme/tokens';

const DAY = 86_400_000;
const shift = (iso: string, days: number) => new Date(Date.parse(iso) + days * DAY).toISOString().slice(0, 10);
const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'];

/** What a key press does to the typed amount: digits, one decimal point, two decimals at most. */
function press(value: string, k: string) {
  if (k === 'del') return value.slice(0, -1);
  if (k === '.') return value.includes('.') ? value : (value || '0') + '.';
  if (value.includes('.') && value.split('.')[1].length >= 2) return value;
  if (value.replace('.', '').length >= 7) return value;
  return value === '0' ? k : value + k;
}

/**
 * 31 Log a payment (E09): cash and one-offs the SMS can't see. Amount first on the band from a number pad (no
 * keyboard to summon), what paid for it under it; then a note, where it goes and when. Two taps and the amount for
 * the usual case.
 */
export default function LogPayment() {
  const today = useToday();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const categories = useCategories();
  const q = useLocalSearchParams<{ category?: string }>();
  const [value, setValue] = useState('');
  const [date, setDate] = useState(today);
  const [category, setCategory] = useState(q.category ?? 'groceries');
  const [source, setSource] = useState<Expense['source']>('cash');
  const [note, setNote] = useState('');
  const [noting, setNoting] = useState(false);
  const [picking, setPicking] = useState<'category' | 'source' | 'date' | null>(null);
  const amount = Number(value || 0);
  const cat = categoryOf(category, categories);
  const dateLabel = date === today ? 'Today' : date === shift(today, -1) ? 'Yesterday' : weekdayDate(date);

  const save = () => {
    if (!(amount > 0)) return;
    const before = snapshot();
    addExpense({ date, amount, category, name: cat.label, note: note.trim() || undefined, source });
    goBack();
    showToast(`${cediRaw(amount)} logged under ${cat.label}`, { undo: () => restoreSpending(before) });
  };

  // A chip: 40 high with a 48 hit area. The category is `aInk`; what paid sits on the band, light on dark.
  const chip = (label: string, a11y: string, glyph: { ios: string; android: string } | null, onPress: () => void, tone: 'band' | 'on') => {
    const [bg, fg] = tone === 'band' ? [c.aBandText, c.aBand] : [c.aInk, c.aOnInk];
    return (
      <Pressable
        onPress={() => {
          haptic.select();
          onPress();
        }}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel={a11y}
        style={({ pressed }) => ({ flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: bg, opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
        {glyph && <Icon ios={glyph.ios as never} android={glyph.android as never} size={16} color={fg} />}
        <Text variant="body" color={fg} numberOfLines={1} style={{ flexShrink: 1, fontSize: 14, lineHeight: 18 }}>
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.aCanvas }}>
      <Band lead={<BandIcon ios="xmark" android="close" label="Close" onPress={() => goBack()} />}>
        <Text variant="bodyRegular" color={c.aBandText2} accessibilityRole="header" style={{ fontSize: 14, lineHeight: 18 }}>
          Log a payment
        </Text>
        <View accessibilityLiveRegion="polite" accessibilityLabel={`${cediRaw(amount)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text color={c.aBandText2} style={{ fontFamily: fonts.body, fontSize: 28, lineHeight: 34, letterSpacing: -1 }}>
            GH₵
          </Text>
          <Text color={value ? c.aBandText : c.aBandText2} style={{ fontFamily: fonts.body, fontSize: 56, lineHeight: 64, letterSpacing: -2.8, flexShrink: 1 }} numberOfLines={1} adjustsFontSizeToFit>
            {value || '0'}
          </Text>
          <View style={{ width: 2, height: 44, borderRadius: 1, backgroundColor: c.aViolet }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {chip(paidFrom(source), `Paid from: ${paidFrom(source)}`, null, () => setPicking('source'), 'band')}
        </View>
      </Band>

      <View style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: 20, paddingBottom: insets.bottom + 24, paddingHorizontal: space.gutter, gap: 12 }}>
        <TextInput
          value={note}
          onChangeText={setNote}
          onFocus={() => setNoting(true)}
          onBlur={() => setNoting(false)}
          placeholder="Add a note"
          placeholderTextColor={c.aText3}
          cursorColor={c.aViolet}
          selectionColor={c.aViolet}
          maxLength={60}
          enterKeyHint="done"
          accessibilityLabel="Note"
          style={{ height: 52, paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: c.aCanvas, borderWidth: 1.5, borderColor: noting ? c.aViolet : c.aHairline, fontFamily: fonts.body, fontSize: 15, color: c.aText }}
        />
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {chip(cat.label, `Category: ${cat.label}`, { ios: cat.ios, android: cat.android }, () => setPicking('category'), 'on')}
        </View>
        <View style={[group(c), { paddingHorizontal: 16 }]}>
          <ARow first lead={<ATile ios="calendar" android="calendar_today" />} label="Date" detail={dateLabel} onPress={() => setPicking('date')} />
        </View>

        <View style={{ flex: 1, justifyContent: 'flex-end', gap: 4 }}>
          {[0, 1, 2, 3].map((r) => (
            <View key={r} style={{ flexDirection: 'row', gap: 4 }}>
              {keys.slice(r * 3, r * 3 + 3).map((k) => (
                <Pressable
                  key={k}
                  onPress={() => {
                    haptic.select();
                    setValue((v) => press(v, k));
                  }}
                  onLongPress={k === 'del' ? () => setValue('') : undefined}
                  accessibilityRole="button"
                  accessibilityLabel={k === 'del' ? 'Delete' : k === '.' ? 'Decimal point' : k}
                  style={({ pressed }) => ({ flex: 1, height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.aFill : 'transparent' })}>
                  {k === 'del' ? (
                    <Icon ios="delete.left" android="backspace" size={22} color={c.aText} />
                  ) : (
                    <Text color={c.aText} style={{ fontFamily: fonts.body, fontSize: 24, lineHeight: 30 }}>
                      {k}
                    </Text>
                  )}
                </Pressable>
              ))}
            </View>
          ))}
        </View>

        <Button tone="aInk" label={amount > 0 ? `Save ${cediRaw(amount)}` : 'Save'} onPress={save} disabled={!(amount > 0)} />
      </View>

      <CategoryPicker open={picking === 'category'} value={category} onPick={setCategory} onClose={() => setPicking(null)} />
      <SourcePicker open={picking === 'source'} value={source} onPick={setSource} onClose={() => setPicking(null)} />
      <DateDrawer open={picking === 'date'} title="When" value={date} min={shift(today, -365)} max={today} onPick={setDate} onClose={() => setPicking(null)} />
    </View>
  );
}
