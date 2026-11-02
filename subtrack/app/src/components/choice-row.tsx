import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { accent, border, elevation, radius } from '@/theme/tokens';
import { haptic } from '@/lib/haptics';

/** Row used in setup: radio (single), checkbox (multi), or an action that goes somewhere (chevron). Selected rows lift onto the shadow. */
export function ChoiceRow({
  lead,
  title,
  detail,
  tag,
  selected,
  onPress,
  kind = 'radio',
  fillSelected,
  disabled,
}: {
  lead: ReactNode;
  title: string;
  detail: string;
  tag?: string;
  selected: boolean;
  onPress?: () => void;
  kind?: 'radio' | 'check' | 'action';
  fillSelected?: boolean;
  disabled?: boolean;
}) {
  const { c } = useTheme();
  const filled = selected && fillSelected;
  return (
    <Pressable
      onPress={
        onPress &&
        (() => {
          haptic.select();
          onPress();
        })
      }
      disabled={disabled}
      accessibilityRole={kind === 'action' ? 'button' : kind === 'radio' ? 'radio' : 'checkbox'}
      accessibilityState={kind === 'action' ? { disabled } : { checked: selected, disabled }}
      aria-checked={kind === 'action' ? undefined : selected}
      accessibilityLabel={`${title}, ${detail}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        padding: 14,
        borderRadius: radius.md,
        backgroundColor: filled ? accent.sun : c.surface,
        borderWidth: selected ? border.width : border.soft,
        borderColor: filled ? accent.lineOnAccent : c.line,
        boxShadow: selected ? `0 ${elevation.offset}px 0 ${c.shadow}` : undefined,
        opacity: disabled ? 0.55 : 1,
      }}>
      {lead}
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="name" color={filled ? accent.onAccent : c.ink}>
            {title}
          </Text>
          {tag && (
            <View style={{ paddingVertical: 2, paddingHorizontal: 8, borderRadius: 999, backgroundColor: tag === 'Soon' ? c.paper2 : c.solid }}>
              <Text variant="label" color={tag === 'Soon' ? c.ink : accent.sun} style={{ fontSize: 11 }}>
                {tag}
              </Text>
            </View>
          )}
        </View>
        <Text variant="detail" color={filled ? '#1E1712B3' : c.inkSoft}>
          {detail}
        </Text>
      </View>
      {kind === 'action' ? (
        <Icon ios="chevron.right" android="chevron_right" size={20} color={c.ink} />
      ) : (
        <View
          style={{
            width: 26,
            height: 26,
            borderRadius: kind === 'radio' ? 13 : 8,
            borderWidth: border.width,
            borderColor: filled ? accent.lineOnAccent : c.inkSoft,
            backgroundColor: selected ? '#1E1712' : c.surface,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          {selected && <Icon ios="checkmark" android="check" size={15} color={accent.sun} />}
        </View>
      )}
    </Pressable>
  );
}
