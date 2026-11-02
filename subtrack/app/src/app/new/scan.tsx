import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { accent, motion } from '@/theme/tokens';
import { goBack } from '@/navigation/go-back';

const DARK = '#0E0D0C';
const GUIDE = 34;

/** Static receipt shown when the camera isn't available (web preview, permission denied). */
function SampleReceipt() {
  const rows: [string, string, boolean][] = [
    ['Super Duolingo', '', true],
    ['Billing date', '14 Oct 2026', false],
    ['Total charged', 'GHS 85.00', true],
    ['Card', 'Visa •• 4471', false],
    ['Next billing', '14 Nov 2026', true],
  ];
  return (
    <View style={{ width: 220, padding: 18, gap: 9, borderRadius: 6, backgroundColor: '#FBF8F2', transform: [{ rotate: '-3deg' }], boxShadow: '0 12px 30px rgba(0,0,0,0.6)' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <BrandIcon slug="duolingo" size={22} outline="transparent" />
        <Text variant="name" color="#111111" style={{ fontSize: 15 }}>
          Duolingo
        </Text>
      </View>
      {rows.map(([l, v, hi]) => (
        <View key={l} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, paddingHorizontal: 6, borderRadius: 4, backgroundColor: hi ? '#FFD23F66' : 'transparent', borderWidth: hi ? 1.5 : 0, borderColor: accent.sun }}>
          <Text variant="label" color="#444444" style={{ fontSize: 11 }}>
            {l}
          </Text>
          {v ? (
            <Text variant="label" color="#111111" style={{ fontSize: 11 }}>
              {v}
            </Text>
          ) : null}
        </View>
      ))}
      {[170, 120, 170, 120].map((w, i) => (
        <View key={i} style={{ width: w, height: 5, borderRadius: 3, backgroundColor: '#E5DFD4' }} />
      ))}
    </View>
  );
}

/** 24 Receipt scanner: camera chrome stays dark in both themes, like every camera app. */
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
  const pickScreenshot = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled) goCheck();
  };

  const live = permission?.granted && process.env.EXPO_OS !== 'web';

  return (
    <View style={{ flex: 1, backgroundColor: DARK }}>
      {live ? (
        <CameraView style={StyleSheet.absoluteFill} facing="back" enableTorch={flash} />
      ) : (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', backgroundColor: '#2A241F' }]}>
          <SampleReceipt />
        </View>
      )}

      {/* Corner guides frame the receipt */}
      <View pointerEvents="none" style={{ position: 'absolute', left: 55, right: 55, top: insets.top + 110, bottom: 300 }}>
        {[
          { top: 0, left: 0 },
          { top: 0, right: 0 },
          { bottom: 0, left: 0 },
          { bottom: 0, right: 0 },
        ].map((pos, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              width: GUIDE,
              height: GUIDE,
              ...pos,
              borderColor: accent.sun,
              borderTopWidth: 'top' in pos ? 4 : 0,
              borderBottomWidth: 'bottom' in pos ? 4 : 0,
              borderLeftWidth: 'left' in pos ? 4 : 0,
              borderRightWidth: 'right' in pos ? 4 : 0,
              borderRadius: 4,
            }}
          />
        ))}
      </View>

      <View style={{ position: 'absolute', top: insets.top + 8, left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => goBack()} style={styles.chromeBtn}>
          <Icon ios="xmark" android="close" color="#FFFFFF" />
        </Pressable>
        <Text variant="name" color="#FFFFFF">
          Scan a receipt
        </Text>
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: flash }} accessibilityLabel="Flash" onPress={() => setFlash((f) => !f)} style={styles.chromeBtn}>
          <Icon ios={flash ? 'bolt.fill' : 'bolt.slash'} android={flash ? 'flash_on' : 'flash_off'} color="#FFFFFF" />
        </Pressable>
      </View>

      {found && (
        <Animated.View
          entering={FadeIn.duration(motion.base)}
          style={{
            position: 'absolute',
            top: insets.top + 64,
            alignSelf: 'center',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingVertical: 6,
            paddingHorizontal: 12,
            borderRadius: 999,
            backgroundColor: accent.sun,
            borderWidth: 2,
            borderColor: accent.lineOnAccent,
            boxShadow: '0 4px 0 #000',
          }}>
          <Icon ios="sparkles" android="auto_awesome" size={14} color={accent.onAccent} />
          <Text variant="label" color={accent.onAccent}>
            GH₵ 85 · monthly
          </Text>
        </Animated.View>
      )}

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 24, alignItems: 'center', gap: 18 }}>
        <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#00000080' }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: accent.mint }} />
          <Text variant="label" color="#FFFFFF" style={{ fontSize: 13 }}>
            {found ? 'Got it. Tap to capture' : 'Hold steady'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', width: 200, padding: 4, gap: 4, borderRadius: 999, backgroundColor: '#FFFFFF1F' }}>
          <View style={{ flex: 1, paddingVertical: 8, borderRadius: 999, backgroundColor: '#FFFFFF', alignItems: 'center' }}>
            <Text variant="label" color="#1E1712" style={{ fontSize: 13 }}>
              Camera
            </Text>
          </View>
          <Pressable accessibilityRole="button" onPress={pickScreenshot} style={{ flex: 1, paddingVertical: 8, borderRadius: 999, alignItems: 'center' }}>
            <Text variant="label" color="#FFFFFFCC" style={{ fontSize: 13 }}>
              Screenshot
            </Text>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 44 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose from gallery"
            onPress={pickScreenshot}
            style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: '#FBF8F2', borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios="photo.on.rectangle" android="photo_library" color="#1E1712" />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Capture receipt" onPress={goCheck} style={{ width: 84, height: 84, borderRadius: 42, borderWidth: 4, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 66, height: 66, borderRadius: 33, backgroundColor: accent.sun, borderWidth: 2, borderColor: accent.lineOnAccent }} />
          </Pressable>
          <View style={{ width: 52 }} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chromeBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF1F', alignItems: 'center', justifyContent: 'center' },
});
