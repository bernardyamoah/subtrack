import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';
import { haptic } from '@/lib/haptics';

/**
 * Row used in setup: radio (single), checkbox (multi), or an action that goes somewhere (chevron).
 * Ink: a `surface` row, radius 14; chosen rows get a 1 px `ink` edge and a filled `ink` mark with a
 * `canvas` check. `fillSelected` gives a chosen row a `fill` background too. No lift, no shadow: the mark
 * and the edge carry the state.
 */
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
  detail?: string;
  tag?: string;
  selected: boolean;
  onPress?: () => void;
  kind?: 'radio' | 'check' | 'action';
  fillSelected?: boolean;
  disabled?: boolean;
}) {
  const { c } = useTheme();
  const filled = selected && fillSelected;
  const marked = selected && kind !== 'action';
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
      accessibilityLabel={detail ? `${title}, ${detail}` : title}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        backgroundColor: pressed || filled ? c.fill : c.surface,
        borderWidth: 1,
        borderColor: marked ? c.ink : c.surface,
        opacity: disabled ? 0.4 : 1,
      })}>
      {lead}
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="body">
            {title}
          </Text>
          {tag && (
            <View style={{ height: 22, justifyContent: 'center', paddingHorizontal: 8, borderRadius: radius.pill, backgroundColor: tag === 'Soon' ? c.fill : c.ink }}>
              <Text variant="micro" color={tag === 'Soon' ? c.ink : c.canvas} style={{ fontFamily: fonts.bodySemi }}>
                {tag}
              </Text>
            </View>
          )}
        </View>
        {detail ? (
          <Text variant="caption" soft>
            {detail}
          </Text>
        ) : null}
      </View>
      {kind === 'action' ? (
        <Icon ios="chevron.right" android="chevron_right" size={18} color={c.inkSoft} />
      ) : (
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: kind === 'radio' ? 11 : 6,
            borderWidth: selected ? 0 : 1.5,
            borderColor: c.inkSoft,
            backgroundColor: selected ? c.ink : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          {selected && <Icon ios="checkmark" android="check" size={14} color={c.canvas} />}
        </View>
      )}
    </Pressable>
  );
}
