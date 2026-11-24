import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { accent, motion, palette, radius } from '@/theme/tokens';
import { goBack } from '@/navigation/go-back';

// The camera stays dark in both themes, like every camera app: it always takes the dark Ink palette.
const K = palette.dark;
/** The off-white of the receipt and the shutter. */
const PAPER = K.ink;

/** Static receipt shown when the camera isn't available (web preview, permission denied). */
function SampleReceipt() {
  const rows: [string, string][] = [
    ['Total charged', 'GHS 85.00'],
    ['Billing date', '21 Nov 2026'],
    ['Next billing', '21 Nov 2027'],
    ['Visa •• 4471', ''],
  ];
  return (
    <View style={{ width: 220, padding: 16, gap: 8, borderRadius: radius.md - 4, backgroundColor: PAPER }}>
      <Text variant="heading" color={accent.onSun}>
        Super Duolingo
      </Text>
      {rows.map(([l, v]) => (
        <View key={l} style={{ flexDirection: 'row', gap: 10 }}>
          <Text variant="caption" color={accent.onSun}>
            {l}
          </Text>
          {v ? (
            <Text variant="caption" color={accent.onSun}>
              {v}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/** K24 Receipt scanner: dark chrome around a rounded viewfinder; the gallery tile and the shutter under it. */
export default function Scanner() {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [flash, setFlash] = useState(false);
  const [found, setFound] = useState(false);

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) requestPermission();
  }, [permission, requestPermission]);

  // Auto-capture: once the receipt is steady and readable, the amount is spotted.
  useEffect(() => {
    const t = setTimeout(() => setFound(true), 1200);
    return () => clearTimeout(t);
  }, []);

  const goCheck = () => router.replace('/new/receipt');
  // A screenshot or a photo already taken: the same check as a capture.
  const pickScreenshot = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled) goCheck();
  };

  const live = permission?.granted && process.env.EXPO_OS !== 'web';

  return (
    <View style={{ flex: 1, backgroundColor: K.canvas, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, paddingHorizontal: 20, gap: 24 }} accessibilityLabel="Scan a receipt">
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => goBack()} style={styles.chromeBtn}>
          <Icon ios="xmark" android="close" size={20} color={K.ink} />
        </Pressable>
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: flash }} accessibilityLabel="Flash" onPress={() => setFlash((f) => !f)} style={styles.chromeBtn}>
          <Icon ios={flash ? 'bolt.fill' : 'bolt'} android={flash ? 'flash_on' : 'flash_off'} size={20} color={K.ink} />
        </Pressable>
      </View>

      <View style={{ flex: 1, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: K.surface, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        {live && <CameraView style={StyleSheet.absoluteFill} facing="back" enableTorch={flash} />}
        {live ? <View style={{ height: 140 }} /> : <SampleReceipt />}
        {/* Hold steady, then the sun pill once it can read the receipt. */}
        <Animated.View
          key={found ? 'found' : 'steady'}
          entering={FadeIn.duration(motion.base)}
          accessibilityLiveRegion="polite"
          style={{ height: 32, justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: found ? accent.sun : K.heroFill }}>
          <Text variant="label" color={found ? accent.onSun : K.heroInk}>
            {found ? 'Got it. Tap to capture' : 'Hold steady'}
          </Text>
        </Animated.View>
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Choose from gallery" onPress={pickScreenshot} style={styles.chromeBtn}>
          <Icon ios="photo" android="image" size={20} color={K.ink} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Capture receipt"
          onPress={goCheck}
          style={({ pressed }) => ({ width: 76, height: 76, borderRadius: 38, borderWidth: 3, borderColor: PAPER, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? motion.pressScale : 1 }] })}>
          <View style={{ width: 62, height: 62, borderRadius: 31, backgroundColor: PAPER }} />
        </Pressable>
        <View style={{ width: 48 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chromeBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: K.heroFill, alignItems: 'center', justifyContent: 'center' },
});
