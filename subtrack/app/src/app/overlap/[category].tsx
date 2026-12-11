import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { PressCard } from '@/components/press-card';
import { Sheet, useSheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { askForReminders } from '@/data/phone-sync';
import { useAmountsHidden } from '@/data/privacy';
import { clearReminder, reminderFor, setReminder, useReminders, useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cutList, overlapTitle, yearlySaving } from '@/domain/cut-list';
import { cedi } from '@/domain/money';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

function Plans({ category }: { category: string }) {
  'use no memo'; // cedi() reads the hide-amounts flag at call time
  const { c } = useTheme();
  const { close } = useSheet();
  const today = useToday();
  useAmountsHidden(); // re-render when amounts are hidden or shown
  const reminders = useReminders();
  const [chosen, setChosen] = useState<string | null>(null);
  const cut = cutList(useSubscriptions(), today).find((x) => x.kind === 'overlap' && x.category === category);
  if (!cut || cut.kind !== 'overlap') return null;
  // The cheapest is kept until a tile is tapped (upTo is what keeping only it saves).
  const keep = cut.subs.find((s) => s.id === chosen) ?? cut.subs.reduce((a, b) => (yearlySaving(b) < yearlySaving(a) ? b : a));
  const drop = cut.subs.filter((s) => s.id !== keep.id);
  const save = drop.reduce((n, s) => n + yearlySaving(s), 0);
  const open = (id: string) => close(() => router.replace(`/sub/${id}`));
  // Each plan to cancel gets its reminder on, the day before its next charge (the normal reminder: the scheduler has no custom text).
  const remind = async () => {
    // What each plan had of its own (none: it followed the default), so Undo puts back exactly that.
    const before = drop.map((s) => [s.id, reminders[s.id]] as const);
    for (const s of drop) setReminder(s.id, { ...reminderFor(reminders, s.id), on: true, daysBefore: 1 });
    const undo = () => before.forEach(([id, r]) => (r ? setReminder(id, r) : clearReminder(id)));
    close();
    if (await askForReminders()) showToast(`Reminders set for ${drop.map((s) => s.name).join(', ').replace(/, ([^,]*)$/, ' and $1')}`, { tone: 'done', undo });
    else showToast('Notifications are off, so reminders can’t be sent', { tone: 'error', undo });
  };
  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 4 }}>
        <Text variant="body" color={c.aText} accessibilityRole="header" style={{ fontSize: 22, lineHeight: 28, letterSpacing: -0.6 }}>
          Which one do you keep?
        </Text>
        <Text variant="caption" color={c.aText2}>
          {overlapTitle(cut.category, cut.subs.length)}, {cedi(cut.yearly)} a year together.
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {cut.subs.map((s) => {
          const kept = s.id === keep.id;
          return (
            <PressCard
              key={s.id}
              // Tap chooses the one to keep; a long press opens the plan (the sheet slides away first).
              onPress={() => setChosen(s.id)}
              onLongPress={() => open(s.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected: kept }}
              accessibilityLabel={`${s.name}, ${cedi(yearlySaving(s))} a year, ${kept ? 'keep' : 'cancel'}. Long press to open`}
              accessibilityActions={[{ name: 'longpress', label: `Open ${s.name}` }]}
              onAccessibilityAction={(e) => e.nativeEvent.actionName === 'longpress' && open(s.id)}
              fill={kept ? c.aVioletSoft : c.aSurface}
              style={{ flex: 1, padding: 14, gap: 10, borderRadius: radius.lg, borderWidth: 1.5, borderColor: kept ? c.aViolet : 'transparent' }}>
              <BrandIcon slug={s.brand} label={s.name} size={40} />
              <View style={{ gap: 2 }}>
                <Text variant="body" color={c.aText} numberOfLines={1}>
                  {s.name}
                </Text>
                <Text variant="caption" color={c.aText3} numberOfLines={1}>
                  {cedi(yearlySaving(s))}
                </Text>
              </View>
              <Text variant="caption" color={kept ? c.aVioletText : c.aDanger} style={{ fontSize: 13 }}>
                {kept ? 'Keep' : 'Cancel'}
              </Text>
            </PressCard>
          );
        })}
      </View>
      <View
        accessible
        accessibilityLabel={`You'd save ${cedi(save)} a year`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 16, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.aBand }}>
        <Text variant="caption" color={c.aBandText2} style={{ flex: 1 }}>
          {"You'd save"}
        </Text>
        <Text variant="body" color={c.aViolet} style={{ fontSize: 20, lineHeight: 26, letterSpacing: -0.6 }}>
          {cedi(save)} a year
        </Text>
      </View>
      <Button tone="aInk" label={`Remind me to cancel ${drop.length}`} onPress={remind} />
    </View>
  );
}

/**
 * K03d Overlap (B04): the plans that do the same job (from Insights › Worth a look, or a plan's page),
 * what each costs a year, the cheapest marked Keep until another is tapped, and what keeping only it saves. A long press
 * opens a plan; the button turns on a reminder the day before each other plan's next charge.
 */
export default function OverlapSheet() {
  const { category } = useLocalSearchParams<{ category: string }>();
  return (
    <Sheet>
      <Plans category={category} />
    </Sheet>
  );
}
