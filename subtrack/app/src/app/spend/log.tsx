import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { CategoryIcon } from '@/components/category-icon';
import { CategoryPicker } from '@/components/category-picker';
import { DateDrawer } from '@/components/date-drawer';
import { paidFrom } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { SourcePicker } from '@/components/source-picker';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { addExpense, categoryOf, restoreSpending, snapshot, useCategories, type Expense } from '@/data/spending';
import { useToday } from '@/data/today';
import { cediRaw } from '@/domain/money';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { border, elevation, fonts, layout, radius, space } from '@/theme/tokens';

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
 * 31 Log a payment: cash and one-offs the SMS can't see. Amount first on a number pad (no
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

  const field = (label: string, value: string, lead: React.ReactNode, onPress: () => void) => (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: c.surface, borderWidth: border.width, borderColor: c.line, boxShadow: pressed ? 'none' : `0 2px 0 ${c.shadow}`, transform: [{ translateY: pressed ? 2 : 0 }] })}>
      {lead}
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="label" soft style={{ fontSize: 11, letterSpacing: 0.6 }}>
          {label.toUpperCase()}
        </Text>
        <Text variant="name" style={{ fontSize: 15 }} numberOfLines={1}>
          {value}
        </Text>
      </View>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <View style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.gutter }}>
          <IconButton ios="xmark" android="close" label="Close" onPress={() => goBack()} />
          <Text variant="name" accessibilityRole="header">
            Log a payment
          </Text>
          <Pressable
            onPress={() => setPicking('date')}
            accessibilityRole="button"
            accessibilityLabel={`Date: ${dateLabel}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, backgroundColor: c.surface, borderWidth: border.soft, borderColor: c.line }}>
            <Text variant="label" style={{ fontSize: 13 }}>
              {dateLabel}
            </Text>
            <Icon ios="chevron.down" android="expand_more" size={14} color={c.ink} />
          </Pressable>
        </View>

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: space.gutter }}>
          <Text variant="display" accessibilityLiveRegion="polite" style={{ fontSize: 60, lineHeight: 66, color: value ? c.ink : c.inkSoft }} numberOfLines={1} adjustsFontSizeToFit>
            {`GH₵ ${value || '0'}`}
          </Text>
          {noting ? (
            <TextInput
              autoFocus
              value={note}
              onChangeText={setNote}
              onBlur={() => setNoting(false)}
              placeholder="Lunch with Ama"
              placeholderTextColor={c.inkSoft}
              maxLength={60}
              enterKeyHint="done"
              accessibilityLabel="Note"
              style={{ minWidth: 200, textAlign: 'center', fontFamily: fonts.bodySemi, fontSize: 16, color: c.ink, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: c.surface, borderWidth: border.soft, borderColor: c.line }}
            />
          ) : (
            <Pressable onPress={() => setNoting(true)} accessibilityRole="button" accessibilityLabel={note.trim() ? `Note: ${note.trim()}` : 'Add a note'} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: c.paper2 }}>
              <Icon ios="pencil" android="edit" size={14} color={c.inkSoft} />
              <Text variant="label" soft style={{ fontSize: 13 }} numberOfLines={1}>
                {note.trim() ? `“${note.trim()}”` : 'Add a note'}
              </Text>
            </Pressable>
          )}
        </View>

        <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: space.gutter }}>
          {field('Category', cat.label, <CategoryIcon category={cat} size={32} />, () => setPicking('category'))}
          {field(
            'Paid from',
            paidFrom(source),
            <View style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: '#9EE6C1', borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
              <Icon ios={source === 'cash' ? 'banknote' : 'creditcard'} android={source === 'cash' ? 'payments' : 'credit_card'} size={16} color="#1E1712" />
            </View>,
            () => setPicking('source'),
          )}
        </View>

        <View style={{ paddingHorizontal: space.gutter, paddingTop: 20, gap: 10 }}>
          {[0, 1, 2, 3].map((r) => (
            <View key={r} style={{ flexDirection: 'row', gap: 10 }}>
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
                  style={({ pressed }) => ({ flex: 1, height: 60, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.paper2 : c.surface, borderWidth: border.soft, borderColor: c.line, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                  {k === 'del' ? (
                    <Icon ios="delete.left" android="backspace" size={24} color={c.ink} />
                  ) : (
                    <Text variant="display" style={{ fontSize: 26, lineHeight: 30 }}>
                      {k}
                    </Text>
                  )}
                </Pressable>
              ))}
            </View>
          ))}
        </View>

        <View style={{ paddingHorizontal: space.gutter, paddingTop: 16 }}>
          <Button label={amount > 0 ? `Save ${cediRaw(amount)}` : 'Save'} onPress={save} disabled={!(amount > 0)} />
        </View>
      </View>

      <CategoryPicker open={picking === 'category'} value={category} onPick={setCategory} onClose={() => setPicking(null)} />
      <SourcePicker open={picking === 'source'} value={source} onPick={setSource} onClose={() => setPicking(null)} />
      <DateDrawer open={picking === 'date'} title="When" value={date} min={shift(today, -365)} max={today} onPick={setDate} onClose={() => setPicking(null)} />
      <View style={{ height: elevation.offset }} />
    </View>
  );
}
