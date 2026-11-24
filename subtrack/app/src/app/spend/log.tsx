import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { CategoryPicker } from '@/components/category-picker';
import { DateDrawer } from '@/components/date-drawer';
import { paidFrom } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { InkCard } from '@/components/ink';
import { SourcePicker } from '@/components/source-picker';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { addExpense, categoryOf, restoreSpending, snapshot, useCategories, type Expense } from '@/data/spending';
import { useToday } from '@/data/today';
import { cediRaw } from '@/domain/money';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { accent, fonts, layout, radius, space } from '@/theme/tokens';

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
 * 31 Log a payment (K54): cash and one-offs the SMS can't see. Amount first on a number pad (no
 * keyboard to summon), then where it goes and what paid for it. Two taps and the amount for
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
  const dateLabel = date === today ? 'Today' : date === shift(today, -1) ? 'Yesterday' : new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

  const save = () => {
    if (!(amount > 0)) return;
    const before = snapshot();
    addExpense({ date, amount, category, name: cat.label, note: note.trim() || undefined, source });
    goBack();
    showToast(`${cediRaw(amount)} logged under ${cat.label}`, { undo: () => restoreSpending(before) });
  };

  // A chip under the card: category, account, note. 40 high with a 48 hit area.
  const chip = (label: string, a11y: string, glyph: { ios: string; android: string }, onPress: () => void) => (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => ({ flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: pressed ? c.fill : c.surface, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <Icon ios={glyph.ios as never} android={glyph.android as never} size={16} color={c.ink} />
      <Text variant="label" numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <View style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 10, paddingBottom: insets.bottom + 24, paddingHorizontal: space.gutter, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ width: 48 }} />
          <Text variant="heading" accessibilityRole="header">
            Log a payment
          </Text>
          <IconButton ios="xmark" android="close" label="Close" onPress={() => goBack()} />
        </View>

        <InkCard style={{ alignItems: 'center', paddingVertical: 24 }}>
          {/* The date sits on the card and opens the date drawer. */}
          <Pressable onPress={() => setPicking('date')} hitSlop={12} accessibilityRole="button" accessibilityLabel={`Date: ${dateLabel}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <Text variant="caption" color={c.heroSoft}>
              {dateLabel}
            </Text>
            <Icon ios="chevron.down" android="expand_more" size={14} color={c.heroSoft} />
          </Pressable>
          <View accessibilityLiveRegion="polite" accessibilityLabel={`${cediRaw(amount)}`} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Text variant="heading" color={c.heroSoft}>
              GH₵
            </Text>
            <Text variant="display" color={value ? c.heroInk : c.heroSoft} style={{ fontSize: 56, lineHeight: 62, letterSpacing: -1.6 }} numberOfLines={1} adjustsFontSizeToFit>
              {value || '0'}
            </Text>
            <View style={{ width: 2, height: 44, borderRadius: 1, backgroundColor: accent.sun, alignSelf: 'center' }} />
          </View>
        </InkCard>

        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {chip(cat.label, `Category: ${cat.label}`, { ios: cat.ios, android: cat.android }, () => setPicking('category'))}
          {chip(paidFrom(source), `Paid from: ${paidFrom(source)}`, source === 'cash' ? { ios: 'banknote', android: 'payments' } : { ios: 'creditcard', android: 'credit_card' }, () => setPicking('source'))}
          {noting ? (
            <TextInput
              autoFocus
              value={note}
              onChangeText={setNote}
              onBlur={() => setNoting(false)}
              placeholder="Lunch with Ama"
              placeholderTextColor={c.inkFaint}
              maxLength={60}
              enterKeyHint="done"
              accessibilityLabel="Note"
              style={{ flexGrow: 1, minWidth: 140, height: 40, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: c.surface, borderWidth: 1, borderColor: c.ink, fontFamily: fonts.bodySemi, fontSize: 13, color: c.ink }}
            />
          ) : (
            chip(note.trim() ? `“${note.trim()}”` : 'Add a note', note.trim() ? `Note: ${note.trim()}` : 'Add a note', { ios: 'pencil', android: 'edit' }, () => setNoting(true))
          )}
        </View>

        <View style={{ flex: 1, justifyContent: 'center', gap: 4 }}>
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
                  style={({ pressed }) => ({ flex: 1, height: 58, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.fill : 'transparent' })}>
                  {k === 'del' ? (
                    <Icon ios="delete.left" android="backspace" size={22} color={c.ink} />
                  ) : (
                    <Text variant="title" style={{ fontSize: 24 }}>
                      {k}
                    </Text>
                  )}
                </Pressable>
              ))}
            </View>
          ))}
        </View>

        <Button label={amount > 0 ? `Save ${cediRaw(amount)}` : 'Save'} onPress={save} disabled={!(amount > 0)} />
      </View>

      <CategoryPicker open={picking === 'category'} value={category} onPick={setCategory} onClose={() => setPicking(null)} />
      <SourcePicker open={picking === 'source'} value={source} onPick={setSource} onClose={() => setPicking(null)} />
      <DateDrawer open={picking === 'date'} title="When" value={date} min={shift(today, -365)} max={today} onPick={setDate} onClose={() => setPicking(null)} />
    </View>
  );
}
