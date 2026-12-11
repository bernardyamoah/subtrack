import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { AaveScreen, ARow } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { Dialog } from '@/components/dialog';
import { Icon } from '@/components/icon';
import { ChoiceRows, FilterButton } from '@/components/filter-button';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { useAmountsHidden } from '@/data/privacy';
import { updateSettings, useSettings } from '@/data/settings';
import { defaultReminder, setDefaultReminder, useSubscriptions, type Reminder } from '@/data/store';
import { cedi } from '@/domain/money';
import { hourLabel, remindLabel, RULER, rulerStop } from '@/domain/reminder';
import { planReminders } from '@/domain/reminder-plan';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { fonts, motion, radius } from '@/theme/tokens';

const out = Easing.bezier(...motion.easing.out);

const STOP_LABEL: Record<(typeof RULER)[number], string> = { 7: 'A week', 2: '2 days', 1: '1 day', 0: 'Day of' };
const hours: { h: Reminder['hour']; label: string }[] = [
  { h: 8, label: 'Morning 8:00' },
  { h: 12, label: 'Midday' },
  { h: 18, label: 'Evening 18:00' },
];
const HANDLE = 44;

/** How early, as a ruler from a week before to the day: violet from the chosen stop to the charge, a bell on the stop. */
function Ruler({ days, onPick, logo }: { days: number; onPick: (d: Reminder['daysBefore']) => void; logo?: { slug: string; name: string } }) {
  const { c } = useTheme();
  const [w, setW] = useState(0);
  const at = RULER.indexOf(rulerStop(days) as (typeof RULER)[number]);
  const span = Math.max(0, w - HANDLE);
  const x = (i: number) => HANDLE / 2 + (span * i) / (RULER.length - 1);
  const TOP = 40;
  // The bell and the violet run slide to a new stop (200ms ease-out); they land without sliding the first time. Reduced motion: they jump.
  const reduce = useReducedMotion();
  const shift = useSharedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    if (!w || at < 0) return;
    const to = (span * at) / (RULER.length - 1);
    if (!placed.current || reduce) {
      placed.current = true;
      shift.set(to);
    } else shift.set(withTiming(to, { duration: motion.base, easing: out }));
  }, [at, span, w, reduce, shift]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: shift.get() }] }));
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Remind me" onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: TOP + HANDLE + 24 }}>
      {w > 0 && (
        <>
          {logo && (
            <View style={{ position: 'absolute', top: 0, left: x(RULER.length - 1) - 14 }}>
              <BrandIcon slug={logo.slug} label={logo.name} size={28} />
            </View>
          )}
          <View style={{ position: 'absolute', top: TOP + HANDLE / 2 - 2, left: x(0), width: span, height: 4, borderRadius: 2, backgroundColor: c.aFill }} />
          {at >= 0 && (
            <View pointerEvents="none" style={{ position: 'absolute', top: TOP + HANDLE / 2 - 2, left: x(0), width: span, height: 4, borderRadius: 2, overflow: 'hidden' }}>
              <Animated.View style={[{ width: span, height: 4, borderRadius: 2, backgroundColor: c.aViolet }, slide]} />
            </View>
          )}
          {RULER.map((d, i) => {
            const on = i === at;
            return (
              <Pressable
                key={d}
                onPress={() => {
                  if (on) return;
                  haptic.select();
                  onPick(d);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={d ? `${STOP_LABEL[d]} before` : 'On the day'}
                style={{ position: 'absolute', top: TOP, left: x(i) - HANDLE / 2, width: HANDLE, alignItems: 'center' }}>
                <View style={{ width: HANDLE, height: HANDLE, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: i > at && at >= 0 ? c.aViolet : c.aBorder }} />
                </View>
              </Pressable>
            );
          })}
          {at >= 0 && (
            <Animated.View
              pointerEvents="none"
              style={[{ position: 'absolute', top: TOP, left: 0, width: HANDLE, height: HANDLE, borderRadius: HANDLE / 2, backgroundColor: c.aViolet, borderWidth: 4, borderColor: c.aCanvas, alignItems: 'center', justifyContent: 'center' }, slide]}>
              <Icon ios="bell.fill" android="notifications" size={18} color={c.aOnViolet} />
            </Animated.View>
          )}
          {RULER.map((d, i) => (
            <Text
              key={d}
              variant="caption"
              color={i === at ? c.aVioletText : c.aText2}
              numberOfLines={1}
              // The end labels line up with the ruler's ends, so "A week" never runs off the screen.
              style={{
                position: 'absolute',
                top: TOP + HANDLE + 4,
                left: i === 0 ? 0 : i === RULER.length - 1 ? w - 80 : x(i) - 40,
                width: 80,
                textAlign: i === 0 ? 'left' : i === RULER.length - 1 ? 'right' : 'center',
                fontFamily: i === at ? fonts.body : fonts.regular,
              }}>
              {STOP_LABEL[d]}
            </Text>
          ))}
        </>
      )}
    </View>
  );
}

/** F05 Default reminder: what new plans start with; optionally every current one. Free trials get their own switch. */
export default function DefaultReminder() {
  'use no memo';
  const { c } = useTheme();
  useAmountsHidden();
  const subs = useSubscriptions();
  const before = defaultReminder();
  const [r, setR] = useState<Reminder>(before);
  const [all, setAll] = useState(false);
  const [asking, setAsking] = useState(false);
  const { trials } = useSettings();
  const describe = (x: Reminder) => `${remindLabel(x)}, ${hourLabel(x.hour)}`;
  const hour = hours.find((h) => h.h === r.hour)?.label ?? hours[0].label;
  // The preview is the real nudge for the next plan to charge.
  const next = subs.reduce<(typeof subs)[number] | undefined>((a, s) => (!a || s.nextCharge < a.nextCharge ? s : a), undefined);
  const nudge = next ? planReminders([next], () => ({ ...r, on: true, onTheDay: false }), new Date(0), cedi, false)[0] : undefined;
  const choices = ['New plans', `All ${subs.length}`];

  return (
    <AaveScreen title="Reminders" primary={{ label: 'Save', onPress: () => setAsking(true) }}>
      <Ruler days={r.daysBefore} logo={next && { slug: next.brand, name: next.name }} onPick={(daysBefore) => setR({ ...r, daysBefore })} />

      <View style={{ flexDirection: 'row' }}>
        <FilterButton label={hour} sections={[{ title: 'Time', options: hours.map((h) => ({ id: String(h.h), label: h.label })), value: String(r.hour), onChange: (v) => setR({ ...r, hour: Number(v) as Reminder['hour'] }) }]} />
      </View>

      {next && nudge && (
        <View style={{ gap: 10 }}>
          <View accessibilityLabel={`Preview: ${nudge.title}. ${nudge.body}`} style={{ flexDirection: 'row', gap: 12, padding: 16, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.aFill }}>
            <BrandIcon slug={next.brand} label={next.name} size={40} />
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Text color={c.aText2} style={{ fontFamily: fonts.body, fontSize: 12, lineHeight: 16 }}>
                  subtrack
                </Text>
                <Text color={c.aText3} style={{ fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 }}>
                  {`${nudge.at.toLocaleDateString('en-GB', { weekday: 'short' })} ${r.hour}:00`}
                </Text>
              </View>
              <Text variant="body" color={c.aText} numberOfLines={1}>
                {nudge.title}
              </Text>
              <Text variant="caption" color={c.aText2} numberOfLines={2}>
                {nudge.body}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Free trials (K43t): one nudge the day before a trial ends. A switch, so it applies at once; Save is for the reminder above. */}
      <ARow first label="Free trial ends" value="Day before" right={<Toggle aave value={trials} label="Remind me the day before a free trial ends" onChange={(v) => updateSettings({ trials: v })} />} />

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
          goBack('/settings');
        }}>
        {subs.length > 0 && <ChoiceRows options={choices.map((x) => ({ id: x, label: x }))} value={choices[all ? 1 : 0]} onChange={(v) => setAll(v === choices[1])} />}
      </Dialog>
    </AaveScreen>
  );
}
