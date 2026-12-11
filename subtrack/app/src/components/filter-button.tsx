import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ScalePress } from '@/components/press-card';
import { Sheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { TextSwap } from '@/components/text-swap';
import { LIST_SORTS, type ListSort } from '@/domain/list-sort';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

/** One group of choices in the sheet: its options, the picked one, and what a pick does. */
export type FilterSection = { title: string; options: readonly { id: string; label: string }[]; value: string; onChange: (id: string) => void };

/**
 * Choices inside a sheet that is already open: full-width rows, hairline between, a check on the picked one.
 * (A filter button there would stack a sheet on a sheet.)
 */
export function ChoiceRows({ options, value, onChange }: { options: readonly { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="radiogroup">
      {options.map((o, i) => (
        <Pressable
          key={o.id}
          onPress={() => {
            if (o.id === value) return;
            haptic.select();
            onChange(o.id);
          }}
          accessibilityRole="radio"
          accessibilityState={{ checked: o.id === value }}
          accessibilityLabel={o.label}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 52, borderTopWidth: i ? 1 : 0, borderTopColor: c.aHairline, opacity: pressed ? 0.6 : 1 })}>
          <Text variant="body" color={c.aText} style={{ flex: 1, fontSize: 16, lineHeight: 22 }} numberOfLines={1}>
            {o.label}
          </Text>
          {o.id === value && <Icon ios="checkmark" android="check" size={20} color={c.aText} />}
        </Pressable>
      ))}
    </View>
  );
}

/** A choice: ink when picked. Three or fewer share the row as big pills; more wrap as outlined ones (Home's filter sheet). */
function Choice({ label, on, many, onPress }: { label: string; on: boolean; many: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <ScalePress
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      style={{
        flex: many ? undefined : 1,
        height: many ? 40 : 48,
        paddingHorizontal: 16,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: on ? c.aInk : many ? 'transparent' : c.aFill,
        borderWidth: many && !on ? 1 : 0,
        borderColor: c.aHairline,
      }}>
      <Text variant="body" color={on ? c.aOnInk : c.aText} numberOfLines={1}>
        {label}
      </Text>
    </ScalePress>
  );
}

/**
 * The one filter control: a pill (sliders glyph, `label` crossfading on a change) that opens a sheet of `sections`.
 * A pick gives a selection tick, applies and closes.
 */
export function FilterButton({ label, sections, sort }: { label: string; sections: FilterSection[]; sort?: boolean }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <ScalePress
        onPress={() => {
          haptic.select();
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={sort ? `${label} first. Sort` : `Showing ${label}. Filter`}
        hitSlop={6}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingLeft: sort ? 14 : 12, paddingRight: sort ? 10 : 14, borderRadius: radius.pill, backgroundColor: c.aFill }}>
        {!sort && <Icon ios="slider.horizontal.3" android="tune" size={16} color={c.aText} />}
        {/* The hidden label sizes the slot; TextSwap crossfades inside it. */}
        <View>
          <Text variant="body" importantForAccessibility="no" accessibilityElementsHidden style={{ fontSize: 14, lineHeight: 18, opacity: 0 }}>
            {label}
          </Text>
          <View style={{ position: 'absolute', inset: 0 }}>
            <TextSwap value={label} color={c.aText} style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 18 }} />
          </View>
        </View>
        {sort && <Icon ios="chevron.down" android="expand_more" size={16} color={c.aText3} />}
      </ScalePress>
      <Modal visible={open} transparent animationType="none" onRequestClose={close} statusBarTranslucent>
        {open && (
          <Sheet title={sections.length === 1 ? sections[0].title : undefined} onDismiss={close}>
            {sections.map((s) => {
              const many = s.options.length > 3;
              return (
                <View key={s.title} style={{ gap: 10 }}>
                  {sections.length > 1 ? (
                    <Text variant="caption" color={c.aText3}>
                      {s.title}
                    </Text>
                  ) : null}
                  <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: many ? 'wrap' : 'nowrap', gap: 8 }}>
                    {s.options.map((o) => (
                      <Choice
                        key={o.id}
                        label={o.label}
                        on={o.id === s.value}
                        many={many}
                        onPress={() => {
                          haptic.select();
                          s.onChange(o.id);
                          close();
                        }}
                      />
                    ))}
                  </View>
                </View>
              );
            })}
          </Sheet>
        )}
      </Modal>
    </>
  );
}

/** A month list's order (Newest, Oldest, Biggest): FilterButton as a sort pill, label then a chevron. */
export function SortButton({ value, onChange }: { value: ListSort; onChange: (s: ListSort) => void }) {
  const short = LIST_SORTS.find((o) => o.id === value)?.short ?? 'Newest';
  return <FilterButton sort label={short} sections={[{ title: 'Sort', options: LIST_SORTS, value, onChange: (id) => onChange(id as ListSort) }]} />;
}
