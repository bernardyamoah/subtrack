import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { accent, border, elevation, radius } from '@/theme/tokens';

/**
 * The one coloured card at the top of a settings screen: what's true right now. `alert` keeps
 * the card plain and puts the colour in the badge, for a problem that shouldn't outshout the
 * button that fixes it.
 */
export function StatusCard({ fill, ios, android, title, detail, alert }: { fill: string; ios: string; android: string; title: string; detail?: string; alert?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.md, backgroundColor: alert ? c.surface : fill, borderWidth: border.width, borderColor: alert ? c.line : accent.lineOnAccent, boxShadow: `0 ${elevation.offset}px 0 ${c.shadow}` }}>
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: alert ? fill : '#FFFFFF', borderWidth: border.width, borderColor: accent.lineOnAccent, alignItems: 'center', justifyContent: 'center' }}>
        <Icon ios={ios as never} android={android as never} color={alert ? '#FFFFFF' : accent.onAccent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="name" color={alert ? c.ink : accent.onAccent}>
          {title}
        </Text>
        {detail ? (
          <Text variant="detail" color={alert ? c.inkSoft : '#1E1712B3'}>
            {detail}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
