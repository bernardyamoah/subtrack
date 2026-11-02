import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { askForReminders } from '@/data/phone-sync';
import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Sheet } from '@/components/sheet';
import { ChipRow } from '@/components/chip-row';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { useToday } from '@/data/today';
import { getSubscription, reminderFor, setReminder, useReminders, type Reminder } from '@/data/store';
import { cedi, daysUntil } from '@/domain/money';
import { hourLabel, remindOn } from '@/domain/reminder';
import { useTheme } from '@/theme/theme';
import { accent, border, elevation, motion, radius } from '@/theme/tokens';
import { haptic } from '@/lib/haptics';

const leads: { days: Reminder['daysBefore']; label: string }[] = [
  { days: 0, label: 'On the day' },
  { days: 1, label: '1 day' },
  { days: 2, label: '2 days' },
  { days: 3, label: '3 days' },
  { days: 7, label: '1 week' },
];
const hours: {
  h: Reminder['hour'];
  label: string;
  ios: string;
  android: 'wb_twilight' | 'light_mode' | 'dark_mode';
}[] = [
  { h: 8, label: 'Morning', ios: 'sunrise', android: 'wb_twilight' },
  { h: 12, label: 'Midday', ios: 'sun.max', android: 'light_mode' },
  { h: 18, label: 'Evening', ios: 'moon', android: 'dark_mode' },
];
const pretty = (iso: string) =>
  new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Text variant="label" soft style={{ letterSpacing: 0.6 }}>
        {label}
      </Text>
      {children}
    </View>
  );
}

/** 26 Reminder (saves straight away; the toast has Undo, so no confirm step): when to nudge before one subscription renews, with a live preview of the notification. */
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
  const inDays = daysUntil(sub.nextCharge, fires);
  const late = fires < today; // lead time already passed for this cycle
  const headline = r.daysBefore === 0 ? `${sub.name} renews today` : `${sub.name} renews in ${inDays === 7 ? 'a week' : `${inDays} day${inDays > 1 ? 's' : ''}`}`;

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
          <Button label="Save reminder" onPress={save} />
        </View>
      }>
      {/* What will land on the lock screen, updated as you choose */}
      <View
        style={{
          padding: 16,
          paddingTop: 22,
          borderRadius: radius.lg,
          backgroundColor: c.solid,
          gap: 14,
        }}>
        <Text variant="label" color="#FFF4E099" style={{ textAlign: 'center' }}>
          {r.on ? pretty(fires) : 'No reminder'}
        </Text>
        <Animated.View
          key={`${r.on}-${r.daysBefore}-${r.hour}`}
          entering={FadeIn.duration(motion.fast)}
          style={{
            flexDirection: 'row',
            gap: 12,
            padding: 12,
            borderRadius: radius.md,
            backgroundColor: '#FFF4E0',
            opacity: r.on ? 1 : 0.35,
            boxShadow: `0 ${elevation.offset}px 0 #000000`,
          }}>
          <Image source={require('@/assets/images/splash-icon.png')} style={{ width: 36, height: 36, borderRadius: 10 }} accessibilityLabel="subtrack" />
          <View style={{ flex: 1, gap: 2 }}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
              }}>
              <Text variant="label" color="#1E1712B3">
                subtrack
              </Text>
              <Text variant="label" color="#1E1712B3">
                {hourLabel(r.hour)}
              </Text>
            </View>
            <Text variant="name" color="#1E1712" style={{ fontSize: 15 }}>
              {headline}
            </Text>
            <Text variant="detail" color="#1E1712B3">
              {cedi(sub.amount)} from {sub.sourceLabel} on {pretty(sub.nextCharge)}
            </Text>
          </View>
          <BrandIcon slug={sub.brand} size={36} />
        </Animated.View>
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          padding: 14,
          borderRadius: radius.md - 2,
          backgroundColor: c.surface,
          borderWidth: border.soft,
          borderColor: c.line,
        }}>
        <Text variant="name" style={{ flex: 1, fontSize: 15 }}>
          Remind me
        </Text>
        <Toggle value={r.on} onChange={(on) => set({ on })} label={`Remind me about ${sub.name}`} />
      </View>

      <View style={{ gap: 22, opacity: r.on ? 1 : 0.4 }} pointerEvents={r.on ? 'auto' : 'none'}>
        <Section label="HOW EARLY">
          <ChipRow>
            {leads.map((l) => {
              const on = r.daysBefore === l.days;
              return (
                <Pressable
                  key={l.days}
                  onPress={() => {
                    haptic.select();
                    set({ daysBefore: l.days });
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={{
                    paddingVertical: 10,
                    paddingHorizontal: 14,
                    borderRadius: 999,
                    backgroundColor: on ? accent.sun : c.surface,
                    borderWidth: on ? border.width : border.soft,
                    borderColor: on ? accent.lineOnAccent : c.line,
                  }}>
                  <Text variant="label" color={on ? accent.onAccent : c.ink} style={{ fontSize: 14 }}>
                    {l.label}
                  </Text>
                </Pressable>
              );
            })}
          </ChipRow>
          {late && (
            <Text variant="detail" color={accent.tomato}>
              Starts from the next charge.
            </Text>
          )}
        </Section>

        <Section label="WHAT TIME">
          {/* Same chips as "How early": one selection style per screen, so the preview stays the focus. */}
          <ChipRow>
            {hours.map((h) => {
              const on = r.hour === h.h;
              return (
                <Pressable
                  key={h.h}
                  onPress={() => {
                    haptic.select();
                    set({ hour: h.h });
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${h.label}, ${hourLabel(h.h)}`}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingVertical: 10,
                    paddingHorizontal: 14,
                    borderRadius: 999,
                    backgroundColor: on ? accent.sun : c.surface,
                    borderWidth: on ? border.width : border.soft,
                    borderColor: on ? accent.lineOnAccent : c.line,
                  }}>
                  <Icon ios={h.ios as never} android={h.android} size={16} color={on ? accent.onAccent : c.ink} />
                  <Text variant="label" color={on ? accent.onAccent : c.ink} style={{ fontSize: 14 }}>
                    {h.label} · {hourLabel(h.h)}
                  </Text>
                </Pressable>
              );
            })}
          </ChipRow>
        </Section>

        {r.daysBefore > 0 && (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 14,
              borderRadius: radius.md - 2,
              backgroundColor: c.surface,
              borderWidth: border.soft,
              borderColor: c.line,
            }}>
            <Icon ios="bell.and.waves.left.and.right" android="notifications_active" size={22} color={c.ink} />
            <Text variant="name" style={{ flex: 1, fontSize: 15 }}>
              Again on the day
            </Text>
            <Toggle value={r.onTheDay} onChange={(onTheDay) => set({ onTheDay })} label="Remind again on the day" />
          </View>
        )}
      </View>
    </Sheet>
  );
}
