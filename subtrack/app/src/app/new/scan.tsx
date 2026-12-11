import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { recognizeText } from 'expo-mlkit-ocr';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { brands } from '@/data/brands';
import { parseReceipt, rowsFromLines } from '@/domain/receipt-parser';
import { fonts, motion, palette, radius } from '@/theme/tokens';
import { goBack } from '@/navigation/go-back';

// The camera stays dark in both themes, like every camera app: it always takes the dark Aave palette.
const K = palette.dark;
const L = palette.light;
/** The shutter's white. */
const PAPER = K.aText;

/** Static receipt shown when the camera isn't available (web preview, permission denied). */
function SampleReceipt() {
  const rows: [string, string][] = [
    ['Total charged', 'GHS 85.00'],
    ['Billing date', '21 Nov 2026'],
    ['Next billing', '21 Nov 2027'],
    ['Card', 'Visa •• 4471'],
  ];
  return (
    <View style={{ width: 300, maxWidth: '100%', padding: 24, gap: 12, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1.5, borderColor: K.aViolet, backgroundColor: L.aSurface }}>
      <Text color={L.aText} style={{ fontFamily: fonts.body, fontSize: 17, lineHeight: 22, marginBottom: 4 }}>
        Super Duolingo
      </Text>
      {rows.map(([l, v]) => (
        <View key={l} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
          <Text color={L.aText2} style={mono}>
            {l}
          </Text>
          <Text color={L.aText} style={mono}>
            {v}
          </Text>
        </View>
      ))}
    </View>
  );
}

const mono = { fontFamily: fonts.monoRegular, fontSize: 13, lineHeight: 18 };

/** Receipt scanner: dark in both themes, plain glyphs on top, the viewfinder, then the gallery tile and the shutter. */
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
    <View style={{ flex: 1, backgroundColor: K.aCanvas, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, paddingHorizontal: 20, gap: 24 }} accessibilityLabel="Scan a receipt">
      <StatusBar style="light" />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => goBack()} style={styles.barBtn}>
          <Icon ios="xmark" android="close" size={24} color={K.aText} />
        </Pressable>
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: flash }} accessibilityLabel="Flash" onPress={() => setFlash((f) => !f)} style={styles.barBtn}>
          <Icon ios={flash ? 'bolt.fill' : 'bolt'} android={flash ? 'flash_on' : 'flash_off'} size={24} color={flash ? K.aViolet : K.aText} />
        </Pressable>
      </View>

      <View style={{ flex: 1, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: K.aCanvas, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        {live && <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" enableTorch={flash} />}
        {live ? <View style={{ height: 140 }} /> : <SampleReceipt />}
        {/* Hold steady, then the violet pill while the photo is read. */}
        <Animated.View
          key={reading ? 'reading' : 'steady'}
          entering={FadeIn.duration(motion.base)}
          accessibilityLiveRegion="polite"
          style={{ height: 36, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: reading ? K.aViolet : K.aBandFill }}>
          {reading && <Icon ios="checkmark" android="check" size={16} color={K.aOnViolet} />}
          <Text variant="body" color={reading ? K.aOnViolet : K.aText}>
            {reading ? 'Got it. Reading the receipt' : 'Hold steady'}
          </Text>
        </Animated.View>
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Choose from gallery" accessibilityState={{ disabled: reading }} disabled={reading} onPress={pickScreenshot} style={styles.tile}>
          <Icon ios="photo" android="image" size={22} color={K.aText} />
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
  barBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  tile: { width: 48, height: 48, borderRadius: radius.tile, borderCurve: 'continuous', backgroundColor: K.aBandFill, alignItems: 'center', justifyContent: 'center' },
});
