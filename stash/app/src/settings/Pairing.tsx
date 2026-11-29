// Pairing pieces shared with the desktop app: the code boxes and the sync line. The phone's
// pairing sheets are in PairSheets.tsx, so the camera and QR code stay out of the desktop bundle.
import Constants from 'expo-constants';
import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { timeAgo } from '../sources';
import type { Pairing } from '../sync';
import { normalizeCode } from '../sync/engine';
import { font, radius, useColors } from '../theme';

export const deviceName = () => Constants.deviceName ?? 'Android phone';

/** "just now", "5m ago", "3 Nov". */
export function ago(t: number, now = Date.now()) {
  const a = timeAgo(t, now);
  return a === 'now' ? 'just now' : /\d[mhd]$/.test(a) ? `${a} ago` : a;
}

/** "Synced · just now", "Synced · 5m ago", "Not synced". */
export function syncLine(p: Extract<Pairing, { state: 'paired' }>, now = Date.now()) {
  if (p.error) return 'Not synced';
  return p.lastSync ? `Synced · ${ago(p.lastSync, now)}` : 'Syncing';
}

/** DESIGN.md "Pairing code": eight JetBrains Mono boxes in two groups of four. Editable when given onChange. */
export function CodeBoxes({ value, onChange }: { value: string; onChange?: (v: string) => void }) {
  const c = useColors();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [focus, setFocus] = useState(false);
  const box = (i: number) => (
    <View
      key={i}
      style={[styles.box, { backgroundColor: c.sunken, borderColor: onChange && focus && i === Math.min(value.length, 7) ? c.accent : 'transparent' }]}
    >
      <Text style={[styles.boxChar, { color: c.textPrimary }]}>{value[i] ?? ''}</Text>
    </View>
  );
  const boxes = (
    <View style={styles.code} pointerEvents="none">
      <View style={styles.group}>{[0, 1, 2, 3].map(box)}</View>
      <View style={styles.group}>{[4, 5, 6, 7].map(box)}</View>
    </View>
  );
  if (!onChange) {
    return <View accessible accessibilityLabel={`Code ${value.split('').join(' ')}`}>{boxes}</View>;
  }
  // One real input laid over the boxes: typing, deleting and pasting "ABCD-EFGH" all work natively.
  return (
    <Pressable onPress={() => input.current?.focus()}>
      {boxes}
      <TextInput
        ref={input}
        value={value}
        onChangeText={(t) => onChange(normalizeCode(t))}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        caretHidden
        accessibilityLabel="Pairing code, 8 characters"
        style={[StyleSheet.absoluteFill, { opacity: 0 }]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  code: { flexDirection: 'row', gap: 16 },
  group: { flex: 1, flexDirection: 'row', gap: 6 },
  box: { flex: 1, height: 52, borderRadius: radius.input, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  boxChar: { fontFamily: font.mono, fontSize: 22, lineHeight: 28, includeFontPadding: false },
});
