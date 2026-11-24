import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { OnboardingStep, QuietLink } from '@/components/onboarding';
import { Text } from '@/components/text';
import { stepLabel } from '@/data/onboarding';
import { openShortcuts } from '@/lib/shortcut';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { accent, fonts, motion, radius } from '@/theme/tokens';

// I03 (BRIEF.md › I): four pages, one per Shortcuts screen. Each page's ink card is a plain drawing of that screen,
// and the one thing to tap there is the one sun element. The person flips to Shortcuts and back, so "Open Shortcuts"
// stays the primary on pages 1 to 3, and coming back lands on the same page.

// Survives the screen being rebuilt while the person is in Shortcuts.
let lastPage = 0;

/** A row on a drawn Shortcuts screen: `heroFill`, or `sun` for the one to tap. */
function Choice({ label, on, right }: { label: string; on?: boolean; right?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ minHeight: 48, borderRadius: radius.md, borderCurve: 'continuous', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: on ? accent.sun : c.heroFill }}>
      <Text variant="body" color={on ? accent.onSun : c.heroInk} style={on ? { fontFamily: fonts.bodySemi } : undefined}>
        {label}
      </Text>
      {right}
    </View>
  );
}

/** A drawn Shortcuts screen: its title, then its rows. Decoration: the page title says what to do. */
function Drawing({ title, children }: { title?: string; children: ReactNode }) {
  const { c, mode } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ backgroundColor: c.hero, borderRadius: radius.xl, borderCurve: 'continuous', padding: 20, gap: 12, borderWidth: mode === 'dark' ? 1 : 0, borderColor: c.heroLine }}>
      {title ? (
        <Text variant="heading" color={c.heroInk}>
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

// A tint, not `heroFill`: the chip sits on the card and on its panels (which are `heroFill`), and shows on both.
const chipFill = 'rgba(255,255,255,0.12)';

/** A chip on a drawn Shortcuts card: a light tint, or `sun` for the one to set. */
function Chip({ label, on }: { label: string; on?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ height: 30, paddingHorizontal: 12, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: on ? accent.sun : chipFill }}>
      <Text variant="caption" color={on ? accent.onSun : c.heroInk} style={{ fontFamily: fonts.bodySemi }}>
        {label}
      </Text>
    </View>
  );
}

/** A plain inner panel on a drawn card. */
function Panel({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <View style={{ borderRadius: radius.md, borderCurve: 'continuous', padding: 14, gap: 10, backgroundColor: c.heroFill }}>{children}</View>;
}

/** iOS 27 Shortcuts opens on All Shortcuts; the round + at the bottom makes a new one (then Edit, past the AI screen). */
function AllShortcuts() {
  const { c } = useTheme();
  return (
    <Drawing title="All Shortcuts">
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1, height: 58, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: c.heroFill }} />
        <View style={{ flex: 1, height: 58, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: c.heroFill }} />
      </View>
      <View style={{ alignItems: 'center', paddingTop: 4 }}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: accent.sun, alignItems: 'center', justifyContent: 'center' }}>
          <Icon ios="plus" android="add" size={22} color={accent.onSun} />
        </View>
      </View>
    </Drawing>
  );
}

/** The Message trigger, switched from Sender to "Message contains GHS". */
function Trigger() {
  const { c } = useTheme();
  return (
    <Drawing>
      <Panel>
        <Text variant="caption" color={c.heroSoft}>
          When I receive a message where
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Chip label="Message" />
          <Text variant="caption" color={c.heroSoft}>
            contains
          </Text>
          <Chip label="GHS" on />
        </View>
      </Panel>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ borderWidth: 1, borderColor: c.heroSoft, borderRadius: radius.pill }}>
          <Chip label="Automation" />
        </View>
        <Chip label="Scripting" />
        <Chip label="Controls" />
      </View>
    </Drawing>
  );
}

/** The bottom search: "subtrack" finds the action. */
function Search() {
  const { c } = useTheme();
  return (
    <Drawing>
      <View style={{ height: 40, borderRadius: radius.md, borderCurve: 'continuous', paddingHorizontal: 12, justifyContent: 'center', backgroundColor: c.heroFill }}>
        <Text variant="caption" color={c.heroSoft}>
          Message contains GHS
        </Text>
      </View>
      <View style={{ height: 40, borderRadius: radius.pill, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.heroFill }}>
        <Icon ios="magnifyingglass" android="search" size={16} color={c.heroSoft} />
        <Text variant="body" color={c.heroInk}>
          subtrack
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Image source={require('@/assets/images/mark-glyph-dark.png')} style={{ width: 22, height: 22, borderRadius: 5 }} />
        <Text variant="caption" color={c.heroSoft}>
          subtrack
        </Text>
      </View>
      <Choice label="Add payment text" on right={<Icon ios="plus" android="add" size={20} color={accent.onSun} />} />
    </Drawing>
  );
}

/** The action card: both inputs come from the trigger (Select Variable › Message, and Message › Sender). */
function Action() {
  const { c } = useTheme();
  return (
    <Drawing title="Add payment text">
      <Panel>
        <Text variant="caption" color={c.heroSoft}>
          Message contains GHS
        </Text>
        <View style={{ flexDirection: 'row' }}>
          <Chip label="Message" />
        </View>
      </Panel>
      <Panel>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Image source={require('@/assets/images/mark-glyph-dark.png')} style={{ width: 22, height: 22, borderRadius: 5 }} />
          <Text variant="caption" color={c.heroSoft}>
            subtrack
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="body" color={c.heroInk} style={{ fontFamily: fonts.bodySemi }}>
            Add
          </Text>
          <Chip label="Message" on />
          <Text variant="caption" color={c.heroSoft}>
            from
          </Text>
          <Chip label="Sender" on />
        </View>
      </Panel>
    </Drawing>
  );
}

// iOS 27 Shortcuts (BRIEF.md › I): the trigger lives inside the shortcut, and Confirm Before Run is off already.
const pages = [
  { title: 'In Shortcuts, tap +, then Edit.', drawing: <AllShortcuts /> },
  { title: 'Add Message. Set it to contains GHS.', drawing: <Trigger /> },
  { title: 'Search subtrack. Tap Add payment text.', drawing: <Search /> },
  { title: 'Set Message and Sender from the trigger.', drawing: <Action /> },
];

/** Where the pager stands: a short ink pill for this page, dots for the rest. */
function Dots({ at }: { at: number }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }} accessible accessibilityLabel={`Page ${at + 1} of ${pages.length}`}>
      {pages.map((_, i) => (
        <View key={i} style={{ width: i === at ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i === at ? c.ink : c.inkFaint }} />
      ))}
    </View>
  );
}

/** I03 Set up the Shortcut. `?again=1` when opened from Settings › Payment texts: no step pill, and it goes back there. */
export default function Shortcut() {
  const { again } = useLocalSearchParams<{ again?: string }>();
  const [page, setPageState] = useState(again ? 0 : lastPage);
  const setPage = (p: number) => {
    lastPage = p;
    setPageState(p);
  };
  const last = page === pages.length - 1;
  const done = () => {
    lastPage = 0;
    // From Settings the test replaces the pager, so its Next comes straight back to Settings.
    if (again) router.replace('/onboarding/shortcut-test?again=1');
    else router.push('/onboarding/shortcut-test');
  };

  return (
    <OnboardingStep
      step={again ? undefined : stepLabel('sms')}
      within={0.3 + page * 0.15}
      onBack={() => (page ? setPage(page - 1) : goBack(again ? '/settings/sms' : '/onboarding/permission'))}
      title={pages[page].title}
      hero={
        <View style={{ gap: 16 }}>
          <Animated.View key={page} entering={FadeIn.duration(motion.fast)}>
            {pages[page].drawing}
          </Animated.View>
          <Dots at={page} />
        </View>
      }
      action={last ? 'Done' : 'Open Shortcuts'}
      onAction={last ? done : openShortcuts}
      secondary={last ? <QuietLink label="Open Shortcuts" onPress={openShortcuts} /> : <QuietLink label="Next" onPress={() => setPage(page + 1)} />}
    />
  );
}
