import { router } from 'expo-router';
import { useState } from 'react';

import { BrandIcon } from '@/components/brand-icon';
import { Dialog } from '@/components/dialog';
import { Group, Row } from '@/components/settings-list';
import { SettingsScreen } from '@/components/settings-screen';
import { StatusCard } from '@/components/status-card';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { updateSettings, useSettings } from '@/data/settings';
import { useData } from '@/data/store';
import type { PaymentSource } from '@/domain/types';
import { accent } from '@/theme/tokens';

const senders: { id: PaymentSource; name: string }[] = [
  { id: 'mtnmomo', name: 'MTN MoMo' },
  { id: 'telecelcash', name: 'Telecel Cash' },
  { id: 'atmoney', name: 'AT Money' },
  { id: 'ecobank', name: 'Ecobank' },
  { id: 'gcb', name: 'GCB' },
  { id: 'stanbic', name: 'Stanbic' },
  { id: 'absa', name: 'Absa' },
  { id: 'fidelity', name: 'Fidelity' },
  { id: 'calbank', name: 'CalBank' },
  { id: 'stanchart', name: 'Standard Chartered' },
];

/** 19a SMS alerts: which senders are read, scan now, or stop. */
export default function SmsSettings() {
  const s = useSettings();
  const [asking, setAsking] = useState(false);
  const on = senders.filter((x) => s.senders[x.id]).length;
  const last = useData((d) => d.lastSyncAt ?? d.lastScanAt);
  const checked = last ? `Checked ${new Date(last).toLocaleString('en-GB', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : 'Not checked yet';

  if (!s.sms)
    return (
      <SettingsScreen title="Payment texts" primary={{ label: 'Start reading again', onPress: () => updateSettings({ sms: true }) }}>
        <StatusCard fill={accent.tomato} ios="message" android="speaker_notes_off" title="Not reading texts" />
      </SettingsScreen>
    );

  return (
    <SettingsScreen title="Payment texts" primary={{ label: 'Scan now', onPress: () => router.push('/new/rescan') }} secondary={{ label: 'Stop reading texts', destructive: true, onPress: () => setAsking(true) }}>
      <StatusCard fill={accent.mint} ios="message" android="sms" title="Reading payment texts" detail={`${checked} · ${on} of ${senders.length} senders`} />
      <Group title="SENDERS WE READ">
        {senders.map((x, i) => (
          <Row key={x.id} first={!i} lead={<BrandIcon slug={x.id} size={28} />} label={x.name} right={<Toggle value={s.senders[x.id]} onChange={(v) => updateSettings({ senders: { ...s.senders, [x.id]: v } })} label={`Read ${x.name} alerts`} />} />
        ))}
      </Group>
      <Dialog
        open={asking}
        title="Stop reading texts?"
        confirmLabel="Stop"
        destructive
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          updateSettings({ sms: false });
          showToast('SMS reading is off', { tone: 'deleted', undo: () => updateSettings({ sms: true }) });
        }}
      />
    </SettingsScreen>
  );
}
