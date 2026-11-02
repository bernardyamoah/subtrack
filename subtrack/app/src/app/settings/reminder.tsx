import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Dialog } from '@/components/dialog';
import { Group, Row, RowIcon } from '@/components/settings-list';
import { SettingsScreen } from '@/components/settings-screen';
import { StatusCard } from '@/components/status-card';
import { ChipRow } from '@/components/chip-row';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { defaultReminder, setDefaultReminder, useSubscriptions, type Reminder } from '@/data/store';
import { hourLabel, remindLabel } from '@/domain/reminder';
import { useTheme } from '@/theme/theme';
import { accent, border } from '@/theme/tokens';
import { haptic } from '@/lib/haptics';

const leads: { days: Reminder['daysBefore']; label: string }[] = [
  { days: 0, label: 'Day of' },
  { days: 1, label: '1 day' },
  { days: 2, label: '2 days' },
  { days: 3, label: '3 days' },
  { days: 7, label: '1 week' },
];
const hours: { h: Reminder['hour']; label: string }[] = [
  { h: 8, label: 'Morning 8am' },
  { h: 12, label: 'Midday' },
  { h: 18, label: 'Evening 6pm' },
];

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      style={{ paddingVertical: 10, paddingHorizontal: 13, borderRadius: 999, backgroundColor: on ? accent.sun : c.surface, borderWidth: on ? border.width : border.soft, borderColor: on ? accent.lineOnAccent : c.line }}>
      <Text variant="label" color={on ? accent.onAccent : c.ink} style={{ fontSize: 14 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** 19c Default reminder: what new subscriptions start with; optionally apply to every current one. */
export default function DefaultReminder() {
  const subs = useSubscriptions();
  const before = defaultReminder();
  const [r, setR] = useState<Reminder>(before);
  const [all, setAll] = useState(false);
  const [asking, setAsking] = useState(false);
  const closeRef = useRef<((then?: () => void) => void) | null>(null);
  const describe = (x: Reminder) => `${remindLabel(x)}, ${hourLabel(x.hour)}`;

  return (
    <SettingsScreen title="Default reminder" sheet closeRef={closeRef} primary={{ label: 'Save', onPress: () => setAsking(true) }}>
      <StatusCard fill={accent.bubble} ios="bell" android="notifications" title={describe(r)} detail={all ? `All ${subs.length} subscriptions` : 'New subscriptions'} />
      <View style={{ gap: 8 }}>
        <Text variant="label" soft style={{ letterSpacing: 0.6 }}>
          HOW EARLY
        </Text>
        <ChipRow>
          {leads.map((l) => (
            <Chip key={l.days} label={l.label} on={r.daysBefore === l.days} onPress={() => setR({ ...r, daysBefore: l.days })} />
          ))}
        </ChipRow>
      </View>
      <View style={{ gap: 8 }}>
        <Text variant="label" soft style={{ letterSpacing: 0.6 }}>
          WHAT TIME
        </Text>
        <ChipRow>
          {hours.map((h) => (
            <Chip key={h.h} label={h.label} on={r.hour === h.h} onPress={() => setR({ ...r, hour: h.h })} />
          ))}
        </ChipRow>
      </View>
      <Group title="EXISTING SUBSCRIPTIONS">
        <Row first lead={<RowIcon ios="square.stack" android="layers" />} label={`Apply to all ${subs.length}`} right={<Toggle value={all} onChange={setAll} label={`Apply to all ${subs.length} subscriptions`} />} />
      </Group>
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
