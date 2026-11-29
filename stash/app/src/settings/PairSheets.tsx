// Settings > Devices (A14): pair this phone with a library (scan the other device's QR code, or
// type its URL and code), and show a code and QR for another device. Sheets are the shared native
// form sheet (ui/Sheet.tsx). The pairing itself is src/sync's.
import { Camera, CameraView, type BarcodeScanningResult } from 'expo-camera';
import { ScanLine } from 'lucide-react-native';
import qrcode from 'qrcode-generator';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Button, Field } from '../organise/BoardSheets';
import { plural } from '../organise/data';
import { claimCode, createLibrary, makePairCode, typedUrl } from '../sync';
import { normalizeCode } from '../sync/engine';
import { radius, type as ty, useColors } from '../theme';
import { ListRow } from '../ui/m3/List';
import { TextButton } from '../ui/m3/TextButton';
import { Press } from '../ui/Press';
import { Sheet } from '../ui/Sheet';
import { CodeBoxes, deviceName } from './Pairing';
import { parsePairLink } from './pairlink';

const message = (e: unknown) => (e instanceof Error && e.message) || 'Something went wrong';

function Label({ children }: { children: string }) {
  const c = useColors();
  return <Text style={[ty.labelStrong, { color: c.textSecondary }]}>{children}</Text>;
}

/** Unpaired: scan a paired device's code, or type the library URL and code, or start the library here. */
export function PairSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const c = useColors();
  const [url, setUrl] = useState(typedUrl);
  const [code, setCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState<'pair' | 'create' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seen = useRef(''); // the camera reports the same code many times a second
  useEffect(() => { if (visible) { setUrl(typedUrl()); setCode(''); setScanning(false); setError(null); } }, [visible]);

  const run = async (what: 'pair' | 'create', u = url, k = code) => {
    setBusy(what);
    setError(null);
    try {
      if (what === 'pair') await claimCode(u, k, deviceName());
      else await createLibrary(u, deviceName());
      onClose();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(null);
    }
  };

  // The permission prompt comes only from this tap, never on opening the sheet.
  const scan = async () => {
    setError(null);
    const { granted } = await Camera.requestCameraPermissionsAsync().catch(() => ({ granted: false }));
    if (!granted) return setError('Stash can’t use the camera. Type the code instead.');
    seen.current = '';
    setScanning(true);
  };
  const onScan = ({ data }: BarcodeScanningResult) => {
    if (data === seen.current || busy) return;
    seen.current = data;
    const link = parsePairLink(data);
    if (!link) return setError('That isn’t a Stash pairing code.');
    setScanning(false);
    setUrl(link.url);
    setCode(link.code);
    run('pair', link.url, link.code);
  };
  const hasUrl = url.trim().length > 0;

  return (
    <Sheet visible={visible} onClose={onClose} title="Pair with a library">
      {scanning ? (
        <>
          <View style={[styles.camera, { backgroundColor: c.sunken }]}>
            <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onScan} />
          </View>
          {error ? <Text style={[ty.body, { color: c.textPrimary }]}>{error}</Text> : null}
          <View style={styles.end}><TextButton label="Type it instead" onPress={() => { setScanning(false); setError(null); }} /></View>
        </>
      ) : (
        <>
          <View style={styles.bleed}>
            <ListRow icon={ScanLine} title="Scan code" chevron disabled={!!busy} onPress={scan} />
          </View>
          <View style={{ gap: 6 }}>
            <Label>Library URL</Label>
            <Field
              value={url}
              onChangeText={setUrl}
              placeholder="http://192.168.1.20:8787"
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              accessibilityLabel="Library URL"
            />
          </View>
          <View style={{ gap: 6 }}>
            <Label>Code from a paired device</Label>
            <CodeBoxes value={code} onChange={setCode} />
          </View>
          {error ? <Text style={[ty.body, { color: c.textPrimary }]}>{error}</Text> : null}
          <View style={{ gap: 4 }}>
            <Button full label={busy === 'pair' ? 'Pairing…' : 'Pair'} disabled={!hasUrl || code.length < 8 || !!busy} onPress={() => run('pair')} />
            <Press
              onPress={() => run('create')}
              disabled={!hasUrl || !!busy}
              accessibilityRole="button"
              accessibilityState={{ disabled: !hasUrl || !!busy }}
              style={[styles.quiet, { opacity: !hasUrl || busy ? 0.4 : 1 }]}
            >
              <Text style={[ty.cardTitle, { color: c.textSecondary }]}>{busy === 'create' ? 'Creating…' : 'Create a library here'}</Text>
            </Press>
          </View>
        </>
      )}
    </Sheet>
  );
}

/** Paired: a fresh single-use code for another device, as a QR code and as text, with the URL it needs. */
export function CodeSheet({ visible, baseUrl, onClose }: { visible: boolean; baseUrl: string; onClose: () => void }) {
  const c = useColors();
  const [res, setRes] = useState<{ code: string; expiresAt: number; qr: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  const load = () => {
    setRes(null);
    setError(null);
    makePairCode().then(setRes, (e) => setError(message(e)));
  };
  useEffect(() => {
    if (!visible) return;
    load();
    const t = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(t);
  }, [visible]);

  const left = res ? Math.ceil((res.expiresAt - now) / 60_000) : 0;
  const status = error ?? (!res ? 'Getting a code…' : left > 0 ? `Single use · expires in ${plural(left, 'minute')}` : 'Expired');

  return (
    <Sheet visible={visible} onClose={onClose} title="Pair a device">
      <View style={styles.center}>
        <View style={[styles.qr, { borderColor: c.border }]}>{res && left > 0 ? <QR text={res.qr} /> : null}</View>
      </View>
      <View style={{ gap: 8 }}>
        <Label>Code</Label>
        <CodeBoxes value={res ? normalizeCode(res.code) : ''} />
        <Text style={[ty.label, { color: c.textSecondary }]}>{status}</Text>
      </View>
      <View style={{ gap: 6 }}>
        <Label>Library URL</Label>
        <Text selectable style={[ty.body, { color: c.textPrimary }]}>{baseUrl}</Text>
      </View>
      {error || (res && left <= 0) ? <Button full label="New code" onPress={load} /> : null}
    </Sheet>
  );
}

const QR_SIZE = 184;

/** Dark modules on white in both themes: scanners need the contrast. */
function QR({ text }: { text: string }) {
  const { d, n } = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(text);
    q.make();
    const count = q.getModuleCount();
    let path = '';
    for (let r = 0; r < count; r++) for (let col = 0; col < count; col++) if (q.isDark(r, col)) path += `M${col} ${r}h1v1h-1z`;
    return { d: path, n: count };
  }, [text]);
  return (
    <Svg width={QR_SIZE} height={QR_SIZE} viewBox={`0 0 ${n} ${n}`} accessibilityRole="image" accessibilityLabel="Pairing QR code">
      <Path d={d} fill="#0D0D12" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -16 },
  camera: { width: '100%', aspectRatio: 1, borderRadius: radius.input, overflow: 'hidden' },
  end: { alignItems: 'flex-end' },
  center: { alignItems: 'center' },
  qr: { width: QR_SIZE + 32, height: QR_SIZE + 32, padding: 16, borderRadius: radius.card, borderWidth: 1, backgroundColor: '#FFFFFF' },
  quiet: { height: 48, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center' },
});
