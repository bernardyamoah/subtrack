import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Dialog } from '@/components/dialog';
import { Section } from '@/components/ink';
import { Segmented } from '@/components/segmented';
import { SettingsScreen } from '@/components/settings-screen';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { updateSettings, useSettings } from '@/data/settings';
import { defaultReminder, setDefaultReminder, useSubscriptions, type Reminder } from '@/data/store';
import { hourLabel, remindLabel } from '@/domain/reminder';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

const leads: { days: Reminder['daysBefore']; label: string }[] = [
  { days: 0, label: 'On the day' },
  { days: 1, label: '1 day before' },
  { days: 2, label: '2 days before' },
  { days: 3, label: '3 days before' },
  { days: 7, label: 'A week before' },
];
const hours: { h: Reminder['hour']; label: string }[] = [
  { h: 8, label: 'Morning 8am' },
  { h: 12, label: 'Midday' },
  { h: 18, label: 'Evening 6pm' },
];

/** A radio row inside a group (K43): ring on the left, label after it. */
function Radio({ label, on, first, onPress }: { label: string; on: boolean; first: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingHorizontal: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.hairline, backgroundColor: pressed ? c.fill : 'transparent' })}>
      <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: on ? 7 : 1.5, borderColor: on ? c.ink : c.inkFaint }} />
      <Text variant="body">{label}</Text>
    </Pressable>
  );
}

/** 19c Default reminder (K43): what new subscriptions start with; optionally apply to every current one. Free trials get their own switch (K43t). */
export default function DefaultReminder() {
  const { c } = useTheme();
  const subs = useSubscriptions();
  const before = defaultReminder();
  const [r, setR] = useState<Reminder>(before);
  const [all, setAll] = useState(false);
  const [asking, setAsking] = useState(false);
  const closeRef = useRef<((then?: () => void) => void) | null>(null);
  const describe = (x: Reminder) => `${remindLabel(x)}, ${hourLabel(x.hour)}`;
  const group = { backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous' as const, overflow: 'hidden' as const };
  const hour = hours.find((h) => h.h === r.hour)?.label ?? hours[0].label;
  const { trials } = useSettings();

  return (
    <SettingsScreen title="Default reminder" sheet closeRef={closeRef} primary={{ label: 'Save', onPress: () => setAsking(true) }}>
      <View accessibilityRole="radiogroup" style={group}>
        {leads.map((l, i) => (
          <Radio key={l.days} first={!i} label={l.label} on={r.daysBefore === l.days} onPress={() => setR({ ...r, daysBefore: l.days })} />
        ))}
      </View>
      <Segmented options={hours.map((h) => h.label)} value={hour} fill onChange={(v) => setR({ ...r, hour: hours.find((h) => h.label === v)!.h })} />
      <Section title="Applies to">
        <View accessibilityRole="radiogroup" style={group}>
          <Radio first label="New subscriptions" on={!all} onPress={() => setAll(false)} />
          <Radio first={false} label={`All ${subs.length} subscriptions`} on={all} onPress={() => setAll(true)} />
        </View>
      </Section>
      {/* Free trials (K43t): one nudge the day before a trial ends. A switch, so it applies at once; Save is for the reminder above. */}
      <Section title="Free trials">
        <View style={[group, { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: 16 }]}>
          <Text variant="body" style={{ flex: 1 }}>
            Remind me the day before
          </Text>
          <Toggle value={trials} label="Remind me the day before a free trial ends" onChange={(v) => updateSettings({ trials: v })} />
        </View>
      </Section>
      <Dialog
        open={asking}
        title="Save default reminder?"
        changes={[{ label: 'Default', from: describe(before), to: describe(r) }, ...(all ? [{ label: 'Applies to', to: `All ${subs.length} subscriptions` }] : [])]}
        confirmLabel="Save"
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          setDefaultReminder(r, all);
          showToast(all ? `Reminders updated for ${subs.length} subscriptions` : 'Default reminder saved');
          closeRef.current?.();
        }}
      />
    </SettingsScreen>
  );
}
