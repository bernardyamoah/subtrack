import { useLocalSearchParams } from 'expo-router';
import { Fragment, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { InkCard } from '@/components/ink';
import { Segmented } from '@/components/segmented';
import { Sheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { askForReminders } from '@/data/phone-sync';
import { getSubscription, reminderFor, setReminder, useReminders, type Reminder } from '@/data/store';
import { useToday } from '@/data/today';
import { hourLabel, remindOn } from '@/domain/reminder';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

// "No reminder" is the last choice in the same list: it turns the reminder off.
type Lead = Reminder['daysBefore'] | 'off';
const leads: { id: Lead; label: string }[] = [
  { id: 0, label: 'On the day' },
  { id: 1, label: '1 day before' },
  { id: 2, label: '2 days before' },
  { id: 3, label: '3 days before' },
  { id: 7, label: 'A week before' },
  { id: 'off', label: 'No reminder' },
];
const hours = [
  { h: 8, label: 'Morning' },
  { h: 12, label: 'Midday' },
  { h: 18, label: 'Evening' },
] as const satisfies readonly { h: Reminder['hour']; label: string }[];
const pretty = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

function Radio({ on }: { on: boolean }) {
  const { c } = useTheme();
  return <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: on ? 7 : 1.5, borderColor: on ? c.ink : c.inkFaint }} />;
}

/** K28 Reminder (saves straight away; the toast has Undo, so no confirm step): when to nudge before one plan renews. */
export default function ReminderScreen() {
  const today = useToday();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const sub = getSubscription(id);
  const saved = reminderFor(useReminders(), id);
  const [r, setR] = useState<Reminder>(saved);
  const closeRef = useRef<((then?: () => void) => void) | null>(null);
  if (!sub) return null;

  const set = (patch: Partial<Reminder>) => setR((x) => ({ ...x, ...patch }));
  const fires = remindOn(sub.nextCharge, r);
  const late = fires < today; // lead time already passed for this cycle
  const lead: Lead = r.on ? r.daysBefore : 'off';
  const hourName = hours.find((h) => h.h === r.hour)!.label;

  const save = () => {
    setReminder(sub.id, r);
    if (r.on) askForReminders();
    showToast(r.on ? `Reminder set for ${sub.name}` : `Reminder off for ${sub.name}`, { undo: () => setReminder(sub.id, saved) });
    closeRef.current?.();
  };

  return (
    <Sheet
      title="Reminder"
      tall
      closeRef={closeRef}
      footer={
        <View style={{ alignSelf: 'stretch' }}>
          <Button label="Save" onPress={save} />
        </View>
      }>
      {/* When it will land, updated as you choose. */}
      <InkCard>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BrandIcon slug={sub.brand} label={sub.name} size={40} />
          <Text variant="body" color={c.heroInk} numberOfLines={1} style={{ flex: 1 }}>
            {sub.name}
          </Text>
        </View>
        <Text variant="title" color={r.on ? c.heroInk : c.heroSoft} accessibilityLiveRegion="polite">
          {r.on ? `${pretty(fires)}, ${hourLabel(r.hour)}` : 'No reminder'}
        </Text>
      </InkCard>

      <View style={{ gap: 8 }}>
        <View accessibilityRole="radiogroup" style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
          {leads.map((l, i) => {
            const on = lead === l.id;
            return (
              <Fragment key={String(l.id)}>
                {i > 0 && <View style={{ height: 1, backgroundColor: c.hairline, marginLeft: 16 }} />}
                <Pressable
                  onPress={() => {
                    haptic.select();
                    set(l.id === 'off' ? { on: false } : { on: true, daysBefore: l.id });
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={l.label}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingHorizontal: 16, backgroundColor: pressed ? c.fill : 'transparent' })}>
                  <Radio on={on} />
                  <Text variant="body">{l.label}</Text>
                </Pressable>
              </Fragment>
            );
          })}
        </View>
        {r.on && late && (
          <Text variant="caption" color={c.danger} style={{ paddingHorizontal: 4 }}>
            Starts from the next charge
          </Text>
        )}
      </View>

      {/* Time and the repeat only matter while there is a reminder. */}
      <View style={{ gap: 18, opacity: r.on ? 1 : 0.4 }} pointerEvents={r.on ? 'auto' : 'none'}>
        <View accessibilityLabel="What time">
          <Segmented fill options={hours.map((h) => h.label)} value={hourName} onChange={(l) => set({ hour: hours.find((h) => h.label === l)!.h })} />
        </View>
        {r.daysBefore > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.surface }}>
            <Text variant="body" style={{ flex: 1 }}>
              Remind again on the day
            </Text>
            <Toggle value={r.onTheDay} onChange={(onTheDay) => set({ onTheDay })} label="Remind again on the day" />
          </View>
        )}
      </View>
    </Sheet>
  );
}
