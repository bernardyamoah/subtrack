import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { recognizeText } from 'expo-mlkit-ocr';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { brands } from '@/data/brands';
import { parseReceipt, rowsFromLines } from '@/domain/receipt-parser';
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
  const [reading, setReading] = useState(false);
  const camera = useRef<CameraView>(null);

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) requestPermission();
  }, [permission, requestPermission]);

  const live = permission?.granted && process.env.EXPO_OS !== 'web';

  // Reads the photo on the phone (ML Kit, nothing uploaded), then the check screen.
  // No text or no amount: straight to the details form, with the service if one was seen.
  const read = async (photo: () => Promise<string | undefined>) => {
    // Web preview has no OCR: the check screen shows the sample receipt.
    if (process.env.EXPO_OS === 'web') return router.replace('/new/receipt');
    if (reading) return;
    setReading(true);
    let text = '';
    try {
      const uri = await photo();
      if (uri) text = rowsFromLines((await recognizeText(uri)).blocks.flatMap((b) => b.lines));
    } catch {
      // A photo that can't be taken or read counts as no text.
    }
    const r = parseReceipt(text, brands.map((b) => b.name));
    if (r.amount) router.replace({ pathname: '/new/receipt', params: { text } });
    else router.replace({ pathname: '/new/details', params: { brand: brands.find((b) => b.name === r.service?.value)?.slug ?? '' } });
  };
  const capture = () => read(async () => (live ? (await camera.current?.takePictureAsync({ quality: 0.8 }))?.uri : undefined));
  // A screenshot or a photo already taken: the same check as a capture.
  const pickScreenshot = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled) read(async () => res.assets[0].uri);
  };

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
        {live && <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" enableTorch={flash} />}
        {live ? <View style={{ height: 140 }} /> : <SampleReceipt />}
        {/* Hold steady, then the sun pill while the photo is read. */}
        <Animated.View
          key={reading ? 'reading' : 'steady'}
          entering={FadeIn.duration(motion.base)}
          accessibilityLiveRegion="polite"
          style={{ height: 32, justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: reading ? accent.sun : K.heroFill }}>
          <Text variant="label" color={reading ? accent.onSun : K.heroInk}>
            {reading ? 'Got it. Reading the receipt' : 'Hold steady'}
          </Text>
        </Animated.View>
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Choose from gallery" accessibilityState={{ disabled: reading }} disabled={reading} onPress={pickScreenshot} style={styles.chromeBtn}>
          <Icon ios="photo" android="image" size={20} color={K.ink} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Capture receipt"
          accessibilityState={{ disabled: reading }}
          disabled={reading}
          onPress={capture}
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
