import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { InkCard, Section } from '@/components/ink';
import { PressCard } from '@/components/press-card';
import { Row } from '@/components/settings-list';
import { SettingsScreen } from '@/components/settings-screen';
import { Text } from '@/components/text';
import { Toggle } from '@/components/toggle';
import { notificationsEnabled, openNotificationAccess, useNotificationFeed } from '@/data/notification-feed';
import { updateSettings, useSettings } from '@/data/settings';
import { APPS } from '@/domain/notifications';
import { sourceForSender } from '@/domain/sms-parser';
import { useTheme } from '@/theme/theme';
import { accent, radius } from '@/theme/tokens';

const when = (iso: string | null) => (iso ? `Last ${new Date(iso).toLocaleString('en-GB', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : 'None yet');

/**
 * 19g Payment notifications (K42): the alerts MoMo and bank apps post, read through Android's
 * notification access. Off: the card's one action opens the system screen to allow it. On: what it
 * has read, and which apps count (the same switches as the texts, since an alert stands in for a text).
 */
export default function NotificationSettings() {
  const { c } = useTheme();
  const s = useSettings();
  const feed = useNotificationFeed();
  // Android's own screen grants access; coming back from it is when the answer changes.
  const [on, setOn] = useState(notificationsEnabled());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state === 'active' && setOn(notificationsEnabled()));
    return () => sub.remove();
  }, []);
  const apps = APPS.map((a) => ({ ...a, source: sourceForSender(a.sender)! }));
  const live = apps.filter((a) => s.senders[a.source]).length;

  const list = (
    <Section title="Apps we listen to">
      <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
        {apps.map((a, i) => (
          <Row key={a.source} first={!i} lead={<BrandIcon slug={a.source} size={36} />} label={a.name} right={<Toggle value={s.senders[a.source]} onChange={(v) => updateSettings({ senders: { ...s.senders, [a.source]: v } })} label={`Read ${a.name} alerts`} />} />
        ))}
      </View>
    </Section>
  );

  if (!on)
    return (
      <SettingsScreen title="Payment notifications">
        <InkCard>
          <Text variant="heading" color={c.heroInk} accessibilityRole="header">
            Notification access is off
          </Text>
          <PressCard onPress={openNotificationAccess} fill={accent.sun} accessibilityLabel="Allow in Settings" style={{ height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="body" color={accent.onSun}>
              Allow in Settings
            </Text>
          </PressCard>
        </InkCard>
        {list}
      </SettingsScreen>
    );

  return (
    <SettingsScreen title="Payment notifications" primary={{ label: 'Notification access settings', onPress: openNotificationAccess }}>
      <InkCard>
        <View style={{ gap: 4 }}>
          <Text variant="heading" color={c.heroInk}>
            Reading payment notifications
          </Text>
          <Text variant="caption" color={c.heroSoft}>
            {when(feed.lastAt)} · {feed.count.toLocaleString('en-GH')} read · {live} of {apps.length} apps
          </Text>
        </View>
      </InkCard>
      {list}
    </SettingsScreen>
  );
}
