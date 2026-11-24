import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/button';
import { Segmented } from '@/components/segmented';
import { Sheet, useSheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { getSettings, updateSettings } from '@/data/settings';
import { type Payday } from '@/domain/safe';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

type Every = 'Monthly' | 'Weekly';
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAY = [1, 2, 3, 4, 5, 6, 0];

/** 34b Payday (K31): a day of the month (or its last working day), or a day of the week. */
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
      style={{ flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: 40, height: 40, borderRadius: radius.pill, backgroundColor: on ? c.ink : 'transparent' }} />
      <Text variant="body" color={on ? c.canvas : c.ink}>
        {label}
      </Text>
    </Pressable>
  );
  const weeks = Array.from({ length: 5 }, (_, w) => Array.from({ length: 7 }, (_, d) => w * 7 + d + 1));
  const lastWorking = value.every === 'last-working';
  return (
    <View style={{ gap: 14 }}>
      <Segmented options={['Monthly', 'Weekly'] as const} value={every} fill onChange={(v) => onChange(v === 'Weekly' ? { every: 'weekly', weekday: 5 } : { every: 'monthly', day: 28 })} />
      {every === 'Monthly' ? (
        <>
          <View style={{ gap: 2, padding: 12, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.surface }}>
            {weeks.map((row, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 4 }}>
                {row.map((d) => (d <= 31 ? cell(String(d), value.every === 'monthly' && value.day === d, () => onChange({ every: 'monthly', day: d }), String(d)) : <View key={d} style={{ flex: 1 }} />))}
              </View>
            ))}
          </View>
          <Pressable
            onPress={() => onChange({ every: 'last-working' })}
            accessibilityRole="radio"
            accessibilityState={{ checked: lastWorking }}
            accessibilityLabel="Last working day"
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 16, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: pressed ? c.fill : c.surface })}>
            <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: lastWorking ? 7 : 1.5, borderColor: lastWorking ? c.ink : c.inkFaint }} />
            <Text variant="body">Last working day</Text>
          </Pressable>
        </>
      ) : (
        <View style={{ flexDirection: 'row', gap: 2, padding: 12, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.surface }}>
          {DAYS.map((d, i) => cell(d, value.every === 'weekly' && value.weekday === WEEKDAY[i], () => onChange({ every: 'weekly', weekday: WEEKDAY[i] }), d))}
        </View>
      )}
    </View>
  );
}

function Save({ value }: { value: Payday }) {
  const { close } = useSheet();
  return (
    <View style={{ alignSelf: 'stretch' }}>
      <Button
        label="Save"
        onPress={() => {
          updateSettings({ payday: value });
          haptic.success();
          close();
        }}
      />
    </View>
  );
}

export default function PaydaySheet() {
  const [value, setValue] = useState<Payday>(getSettings().payday ?? { every: 'monthly', day: 28 });
  return (
    <Sheet title="Payday" footer={<Save value={value} />}>
      <Pick value={value} onChange={setValue} />
    </Sheet>
  );
}
