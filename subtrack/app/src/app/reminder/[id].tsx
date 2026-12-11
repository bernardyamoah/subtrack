import { useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, View, type LayoutChangeEvent } from 'react-native';

import { AHeading } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Sheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { askForReminders } from '@/data/phone-sync';
import { getSubscription, reminderFor, setReminder, useReminders, type Reminder } from '@/data/store';
import { useToday } from '@/data/today';
import { hourLabel, remindOn } from '@/domain/reminder';
import { weekdayDate } from '@/domain/today';
import type { Subscription } from '@/domain/types';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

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

const DAY = 86_400_000;
const short: Record<Reminder['daysBefore'], string> = { 0: 'Day of', 1: '1 day', 2: '2 days', 3: '3 days', 7: 'A week' };

/** The week up to the charge (C03): each day a 36 circle, the reminder's day violet with a bell, the charge day its logo. */
function Strip({ sub, fires, on }: { sub: Subscription; fires: string; on: boolean }) {
  const { c } = useTheme();
  const days = Array.from({ length: 8 }, (_, k) => new Date(Date.parse(sub.nextCharge) - (7 - k) * DAY).toISOString().slice(0, 10));
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {days.map((d) => {
        const charge = d === sub.nextCharge;
        const bell = on && d === fires && !charge;
        const date = new Date(d + 'T00:00:00Z');
        return (
          <View key={d} style={{ alignItems: 'center', gap: 6 }}>
            <View style={{ width: 34, height: 34, borderRadius: 17, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: bell ? c.aViolet : charge ? '#FFFFFF' : c.aBandFill }}>
              {charge ? (
                <BrandIcon slug={sub.brand} label={sub.name} size={28} outline="transparent" />
              ) : bell ? (
                <Icon ios="bell" android="notifications" size={16} color={c.aOnViolet} />
              ) : (
                <Text variant="caption" color={c.aBandText2} style={{ fontSize: 12 }}>
                  {date.getUTCDate()}
                </Text>
              )}
            </View>
            <Text variant="caption" color={bell || charge ? c.aBandText : c.aBandText2} style={{ fontSize: 11, lineHeight: 14 }}>
              {date.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** A choice tile or pill: `aInk` when picked, `aSurface` otherwise. */
function Choice({ label, a11y, on, onPress, tile, onLayout }: { label: string; a11y: string; on: boolean; onPress: () => void; tile?: boolean; onLayout?: (e: LayoutChangeEvent) => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={a11y}
      onLayout={onLayout}
      style={({ pressed }) => ({
        flex: tile ? 1 : undefined,
        flexShrink: tile ? undefined : 0,
        height: tile ? 56 : 40,
        paddingHorizontal: tile ? 4 : 14,
        borderRadius: tile ? 16 : radius.pill,
        borderCurve: 'continuous',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: on ? c.aInk : c.aSurface,
        opacity: pressed ? 0.7 : 1,
      })}>
      <Text variant="body" color={on ? c.aOnInk : c.aText} numberOfLines={1} style={{ fontSize: 14, lineHeight: 18 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** K28 Reminder (C03; saves straight away, the toast has Undo, so no confirm step): when to nudge before one plan renews. */
export default function ReminderScreen() {
  const today = useToday();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const sub = getSubscription(id);
  const saved = reminderFor(useReminders(), id);
  const [r, setR] = useState<Reminder>(saved);
  const closeRef = useRef<((then?: () => void) => void) | null>(null);
  const timeRow = useRef<ComponentRef<typeof ScrollView>>(null);
  const shown = useRef(false);
  if (!sub) return null;

  const set = (patch: Partial<Reminder>) => setR((x) => ({ ...x, ...patch }));
  const fires = remindOn(sub.nextCharge, r);
  const late = fires < today; // lead time already passed for this cycle
  const lead: Lead = r.on ? r.daysBefore : 'off';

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
          <Button tone="aInk" label="Save" onPress={save} />
        </View>
      }>
      {/* When it will land, updated as you choose. */}
      <View style={{ backgroundColor: c.aBand, borderRadius: radius.lg, borderCurve: 'continuous', padding: 16, gap: 16 }}>
        <Text variant="bodyRegular" color={c.aBandText2} numberOfLines={1}>
          {sub.name} charges {weekdayDate(sub.nextCharge)}.
        </Text>
        <Strip sub={sub} fires={fires} on={r.on} />
        <Text variant="body" color={r.on ? c.aViolet : c.aBandText2} accessibilityLiveRegion="polite" numberOfLines={1}>
          {r.on ? `${weekdayDate(fires)}, ${hourLabel(r.hour)} · ${leads.find((l) => l.id === r.daysBefore)!.label}` : 'No reminder'}
        </Text>
      </View>

      <View style={{ gap: 10 }}>
        <AHeading>How early</AHeading>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 6 }}>
          {leads.flatMap((l) => (l.id === 'off' ? [] : [<Choice key={l.id} tile label={short[l.id]} a11y={l.label} on={lead === l.id} onPress={() => set({ on: true, daysBefore: l.id as Reminder['daysBefore'] })} />]))}
        </View>
        {r.on && late && (
          <Text variant="caption" color={c.aDanger}>
            Starts from the next charge
          </Text>
        )}
      </View>

      {/* Time only matters while there is a reminder. */}
      <View style={{ gap: 10, opacity: r.on ? 1 : 0.4 }} pointerEvents={r.on ? 'auto' : 'none'}>
        <AHeading>Time of day</AHeading>
        {/* One row, edge to edge: it scrolls when the chips don't fit, and opens on the picked one. */}
        <ScrollView
          ref={timeRow}
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityRole="radiogroup"
          accessibilityLabel="What time"
          style={{ marginHorizontal: -space.gutter, flexGrow: 0 }}
          contentContainerStyle={{ gap: 8, paddingHorizontal: space.gutter }}>
          {hours.map((h) => (
            <Choice
              key={h.h}
              label={h.h === 12 ? h.label : `${h.label} ${hourLabel(h.h)}`}
              a11y={h.label}
              on={r.hour === h.h}
              onPress={() => set({ hour: h.h })}
              onLayout={
                r.hour === h.h
                  ? (e) => {
                      if (shown.current) return;
                      shown.current = true;
                      timeRow.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - space.gutter), animated: false });
                    }
                  : undefined
              }
            />
          ))}
        </ScrollView>
      </View>

      <View style={{ backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous', paddingHorizontal: 16 }}>
        {r.on && r.daysBefore > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }}>
            <Text variant="body" color={c.aText} style={{ flex: 1 }}>
              Remind again on the day
            </Text>
            <Toggle aave value={r.onTheDay} onChange={(onTheDay) => set({ onTheDay })} label="Remind again on the day" />
          </View>
        )}
        <Pressable
          onPress={() => {
            haptic.select();
            set({ on: false });
          }}
          accessibilityRole="radio"
          accessibilityState={{ checked: !r.on }}
          accessibilityLabel="No reminder"
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderTopWidth: r.on && r.daysBefore > 0 ? 1 : 0, borderTopColor: c.aHairline, opacity: pressed ? 0.6 : 1 })}>
          <Text variant="body" color={c.aDanger} style={{ flex: 1 }}>
            No reminder for this one
          </Text>
          {!r.on && <Icon ios="checkmark" android="check" size={18} color={c.aDanger} />}
        </Pressable>
      </View>
    </Sheet>
  );
}
