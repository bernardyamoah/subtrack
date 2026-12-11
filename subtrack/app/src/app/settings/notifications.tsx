import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';

import { AaveScreen, AHeading, ARow } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { Icon } from '@/components/icon';
import { Mark } from '@/components/mark';
import { Text } from '@/components/text';
import { Toggle } from '@/components/toggle';
import { notificationsEnabled, openNotificationAccess, useNotificationFeed } from '@/data/notification-feed';
import { updateSettings, useSettings } from '@/data/settings';
import { APPS } from '@/domain/notifications';
import { sourceForSender } from '@/domain/sms-parser';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

const when = (iso: string | null) => (iso ? `Last ${new Date(iso).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}` : 'None yet');
const STEPS = ['Open notification access', 'Turn on subtrack', 'Come back here'];

/** The off state's picture: a phone shade with a MoMo alert, and the payment subtrack logs from it. */
function Shade() {
  const { c } = useTheme();
  const now = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const white = '#FFFFFF';
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ backgroundColor: c.aInk, borderRadius: radius.card, borderCurve: 'continuous', padding: 16, gap: 12 }}>
      <Text color={c.aOnInk} style={{ fontFamily: fonts.body, fontSize: 28, lineHeight: 34, letterSpacing: -1, paddingHorizontal: 4 }}>
        {now}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 18, backgroundColor: c.aInk === white ? 'rgba(15,15,16,0.08)' : 'rgba(255,255,255,0.12)' }}>
        <BrandIcon slug="mtnmomo" size={32} />
        <View style={{ flex: 1 }}>
          <Text color={c.aOnInk} style={{ fontFamily: fonts.body, fontSize: 12, lineHeight: 16, opacity: 0.7 }}>
            MoMo · now
          </Text>
          <Text variant="caption" color={c.aOnInk} numberOfLines={1}>
            You paid GHS 150.00 to MTN Data
          </Text>
        </View>
      </View>
      <View style={{ alignItems: 'center' }}>
        <Icon ios="arrow.down" android="arrow_downward" size={20} color={c.aViolet} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 18, backgroundColor: c.aViolet }}>
        <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
          <Mark size={26} />
        </View>
        <Text variant="body" color={c.aOnViolet} numberOfLines={1} style={{ flex: 1 }}>
          MTN Data · GH₵ 150 logged
        </Text>
      </View>
    </View>
  );
}

/**
 * F04 Payment alerts: the alerts MoMo and bank apps post, read through Android's notification access. Off: what it
 * does, the three steps, and Open settings. On: what it has read, and which apps count (the same switches as the
 * texts, since an alert stands in for a text).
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
  const live = apps.filter((a) => s.senders[a.source] !== false).length;

  if (!on)
    return (
      <AaveScreen title="Payment alerts" subtitle="Bank and MoMo app alerts" primary={{ label: 'Open settings', onPress: openNotificationAccess }}>
        <Shade />
        <View style={{ gap: 16 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {STEPS.map((x, i) => (
              <View key={x} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i ? c.aFill : c.aViolet }} />
            ))}
          </View>
          {STEPS.map((x, i) => (
            <View key={x} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: i ? c.aFill : c.aVioletSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="caption" color={i ? c.aText2 : c.aVioletText} style={{ fontFamily: fonts.body }}>
                  {i + 1}
                </Text>
              </View>
              <Text variant="body" color={c.aText}>
                {x}
              </Text>
            </View>
          ))}
        </View>
      </AaveScreen>
    );

  return (
    <AaveScreen title="Payment alerts" subtitle={`${feed.count.toLocaleString('en-GH')} read · ${when(feed.lastAt)} · ${live} of ${apps.length} apps`} primary={{ label: 'Notification access settings', onPress: openNotificationAccess }}>
      <View style={{ gap: 4 }}>
        <AHeading>Apps</AHeading>
        <View>
          {apps.map((a, i) => (
            <ARow key={a.source} first={!i} lead={<BrandIcon slug={a.source} size={36} />} label={a.name} right={<Toggle aave value={s.senders[a.source] !== false} onChange={(v) => updateSettings({ senders: { ...s.senders, [a.source]: v } })} label={`Read ${a.name} alerts`} />} />
          ))}
        </View>
      </View>
    </AaveScreen>
  );
}
