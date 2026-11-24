import { useId } from 'react';
import { Image, StyleSheet } from 'react-native';
import Animated, { makeMutable, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { usePrefs } from '@/data/prefs';
import { useTheme } from '@/theme/theme';

const grain = require('@/assets/images/grain-tile.png');

/**
 * The mesh and grain behind onboarding and the mascot screens (BRIEF.md › O, Mesh and grain). One fixed layer,
 * a sibling drawn before the content: never inside a ScrollView or a list row, and never animated beyond one
 * opacity fade (the splash unfold). A canvas rect with a soft low band, two lifts (top left, centre) and a sun
 * tint at the top right, each fading to transparent, so the bottom third stays flat canvas. Over it the 256 dp
 * grain tile repeats untinted (black and white specks at about 1.5%, one file for both themes).
 */
export function MeshBackground({ opacity }: { opacity?: SharedValue<number> }) {
  const { c } = useTheme();
  const id = useId().replace(/:/g, '');
  const fade = useAnimatedStyle(() => ({ opacity: opacity ? opacity.get() : 1 }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fade]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`${id}lo`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.canvas} />
            <Stop offset="0.52" stopColor={c.meshLo} />
            <Stop offset="0.68" stopColor={c.canvas} />
            <Stop offset="1" stopColor={c.canvas} />
          </LinearGradient>
          <RadialGradient id={`${id}a`} cx="15%" cy="10%" rx="70%" ry="34%" fx="15%" fy="10%">
            <Stop offset="0" stopColor={c.meshHi} stopOpacity={1} />
            <Stop offset="1" stopColor={c.meshHi} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${id}b`} cx="50%" cy="35%" rx="60%" ry="26%" fx="50%" fy="35%">
            <Stop offset="0" stopColor={c.meshHi} stopOpacity={1} />
            <Stop offset="1" stopColor={c.meshHi} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${id}s`} cx="100%" cy="20%" rx="48%" ry="36%" fx="100%" fy="20%">
            <Stop offset="0" stopColor={c.meshSun} stopOpacity={1} />
            <Stop offset="1" stopColor={c.meshSun} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}lo)`} />
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}a)`} />
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}b)`} />
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}s)`} />
      </Svg>
      <Image source={grain} resizeMode="repeat" style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

/**
 * First run only: the splash unfolds into Welcome once per app open, and the onboarding mesh starts hidden
 * so the first frame matches the native splash (flat canvas). Read synchronously at import: the prefs store is
 * hydrated before the first render. Welcome claims the unfold; any other first route shows the mesh at once.
 */
let unfoldPending = !usePrefs.getState().onboarded;
export const onboardingMesh = makeMutable(unfoldPending ? 0 : 1);
/** Welcome calls this once while it first renders: true means play the unfold now. */
export function claimUnfold() {
  const p = unfoldPending;
  unfoldPending = false;
  return p;
}
/** The onboarding layout calls this after its first screen mounted: nothing claimed the unfold, so show the mesh. */
export function settleUnfold() {
  if (!unfoldPending) return;
  unfoldPending = false;
  onboardingMesh.set(1);
}
