import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { FilterButton } from '@/components/filter-button';
import { Text } from '@/components/text';
import { getSettings, updateSettings } from '@/data/settings';
import { useToday } from '@/data/today';
import { nextPayday, type Payday } from '@/domain/safe';
import { weekdayDate } from '@/domain/today';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { ARow } from '@/components/aave';
import { BandPage, PageTop } from '@/screens/band';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

type Every = 'Monthly' | 'Weekly';
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAY = [1, 2, 3, 4, 5, 6, 0];

/** A day of the month (or its last working day), or a day of the week. */
function Pick({ value, onChange }: { value: Payday; onChange: (p: Payday) => void }) {
  const { c } = useTheme();
  const every: Every = value.every === 'weekly' ? 'Weekly' : 'Monthly';
  const cell = (label: string, on: boolean, onPress: () => void, key: string) => (
    <Pressable
      key={key}
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      style={{ flex: 1, height: 50, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: 44, height: 44, borderRadius: radius.pill, backgroundColor: on ? c.aViolet : 'transparent' }} />
      <Text variant="body" color={on ? c.aOnViolet : c.aText} style={{ fontSize: 16, lineHeight: 20 }}>
        {label}
      </Text>
    </Pressable>
  );
  const weeks = Array.from({ length: 5 }, (_, w) => Array.from({ length: 7 }, (_, d) => w * 7 + d + 1));
  const lastWorking = value.every === 'last-working';
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row' }}>
        <FilterButton
          label={every}
          sections={[
            {
              title: 'Paid',
              options: [
                { id: 'Monthly', label: 'Monthly' },
                { id: 'Weekly', label: 'Weekly' },
              ],
              value: every,
              onChange: (v) => v !== every && onChange(v === 'Weekly' ? { every: 'weekly', weekday: 5 } : { every: 'monthly', day: 28 }),
            },
          ]}
        />
      </View>
      {every === 'Monthly' ? (
        <>
          <Text variant="caption" color={c.aText2}>
            Day of the month
          </Text>
          <View style={{ gap: 2 }}>
            {weeks.map((row, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 4 }}>
                {row.map((d) => (d <= 31 ? cell(String(d), value.every === 'monthly' && value.day === d, () => onChange({ every: 'monthly', day: d }), String(d)) : <View key={d} style={{ flex: 1 }} />))}
              </View>
            ))}
          </View>
          <Pressable
            onPress={() => {
              haptic.select();
              onChange({ every: 'last-working' });
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: lastWorking }}
            accessibilityLabel="Last working day"
            style={({ pressed }) => ({ alignSelf: 'flex-start', height: 40, paddingHorizontal: 16, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: lastWorking ? c.aViolet : c.aFill, opacity: pressed ? 0.7 : 1 })}>
            <Text variant="body" color={lastWorking ? c.aOnViolet : c.aText} style={{ fontSize: 14, lineHeight: 18 }}>
              Last working day
            </Text>
          </Pressable>
        </>
      ) : (
        <View style={{ flexDirection: 'row', gap: 2 }}>{DAYS.map((d, i) => cell(d, value.every === 'weekly' && value.weekday === WEEKDAY[i], () => onChange({ every: 'weekly', weekday: WEEKDAY[i] }), d))}</View>
      )}
    </View>
  );
}

/** 34b Payday (A07): a full screen. The band says when the next two paydays fall; below, when it comes; Save pinned. */
export default function PaydayScreen() {
  const { c } = useTheme();
  const today = useToday();
  const [value, setValue] = useState<Payday>(getSettings().payday ?? { every: 'monthly', day: 28 });
  const next = nextPayday(value, today);
  const after = nextPayday(value, next);
  const save = () => {
    updateSettings({ payday: value });
    haptic.success();
    goBack();
  };
  const band = (
    <PageTop title="Payday">
      <View>
        <ARow
          first
          label="Next"
          right={
            <Text variant="body" color={c.aVioletText}>
              {weekdayDate(next)}
            </Text>
          }
        />
        <ARow label="After that" value={weekdayDate(after)} />
      </View>
    </PageTop>
  );
  return (
    <BandPage onCanvas band={band} primary={{ label: 'Save', onPress: save }}>
      <Pick value={value} onChange={setValue} />
    </BandPage>
  );
}
