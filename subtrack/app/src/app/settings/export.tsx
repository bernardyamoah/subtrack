import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { useMemo, useRef, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { ChipRow } from '@/components/chip-row';
import { EmptyState } from '@/components/empty-state';
import { SubReceipt, type ReceiptRef } from '@/components/receipt';
import { Group, Row, RowIcon } from '@/components/settings-list';
import { SettingsScreen } from '@/components/settings-screen';
import { SpendSticker, StickerReceipt } from '@/components/sticker-receipt';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { chargeSummary, monthYear } from '@/data/charges';
import { categoryOf, useCategories, useExpenses } from '@/data/spending';
import { useToday } from '@/data/today';
import { useSubscriptions } from '@/data/store';
import { spendingCsv, toCsv } from '@/domain/export';
import { inMonth, monthOf } from '@/domain/spending';
import { useTheme } from '@/theme/theme';
import { accent, border } from '@/theme/tokens';
import { capturePng } from '@/lib/capture';
import { haptic } from '@/lib/haptics';

type Tab = 'subs' | 'spend';
const TABS: { id: Tab; label: string }[] = [
  { id: 'subs', label: 'Subscriptions' },
  { id: 'spend', label: 'Spending' },
];
const MONTHS = 6;
const monthName = (key: string, style: 'short' | 'long') => new Date(key + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: style, year: style === 'long' ? 'numeric' : undefined, timeZone: 'UTC' });
const web = process.env.EXPO_OS === 'web';

function download(name: string, href: string) {
  const a = Object.assign(document.createElement('a'), { href, download: name });
  a.click();
}

/** Web: a file download. Phone: the share sheet (save to Files, Drive, email…). */
async function deliverText(name: string, body: string, type: string) {
  if (web) {
    const url = URL.createObjectURL(new Blob([body], { type }));
    download(name, url);
    URL.revokeObjectURL(url);
    return true;
  }
  const r = await Share.share({ title: name, message: body });
  return r.action === Share.sharedAction;
}

/** 19e Export my data: a receipt image of your subscriptions or of a month's spending, with a CSV of either for spreadsheets. */
export default function Export() {
  const today = useToday();
  const MONTH = new Date(today + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const { c } = useTheme();
  const subs = useSubscriptions();
  const expenses = useExpenses();
  const categories = useCategories();
  const [tab, setTab] = useState<Tab>('subs');
  const [each, setEach] = useState(false);
  const [busy, setBusy] = useState(false);
  const summary = useRef<ReceiptRef>(null);
  const spendRef = useRef<ReceiptRef>(null);
  const tickets = useRef<Record<string, ReceiptRef | null>>({});
  // Each plan's own charges since it was first tracked.
  const history = Object.fromEntries(subs.map((s) => [s.id, chargeSummary(s, today).charges.map((ch) => ({ date: ch.date, amount: ch.amount }))]));

  // The last few months that have spending in them, newest first; the newest is picked to start.
  const months = useMemo(() => {
    const t = new Date(today + 'T00:00:00Z');
    const keys = Array.from({ length: MONTHS }, (_, i) => new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
    const used = new Set(expenses.map((e) => monthOf(e.date)));
    return keys.filter((k) => used.has(k));
  }, [today, expenses]);
  const [picked, setPicked] = useState<string | null>(null);
  const month = picked && months.includes(picked) ? picked : months[0];
  const list = month ? inMonth(expenses, month) : [];

  const shot = (ref: ReceiptRef) => captureRef(ref, { format: 'png', quality: 1, result: web ? 'data-uri' : 'tmpfile' });

  const saveOne = async (ref: ReceiptRef, file: string, clear = false) => {
    // The sticker keeps its transparency, so it lands on a chat with nothing behind it.
    const uri = clear ? await capturePng(ref) : await shot(ref);
    if (web) download(file, uri);
    else await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Your subtrack receipt' });
    return 'Receipt saved';
  };

  const saveReceipts = async () => {
    if (tab === 'spend') return saveOne(spendRef.current!, `subtrack-spending-${month}.png`, true);
    if (!each) return saveOne(summary.current!, `subtrack-${MONTH.replace(' ', '-').toLowerCase()}.png`, true);
    // One image per subscription goes straight to Photos (sharing 14 files one by one would be tedious).
    if (!web) {
      const { granted } = await MediaLibrary.requestPermissionsAsync(true);
      if (!granted) return null;
    }
    for (const s of subs) {
      const ref = tickets.current[s.id];
      if (!ref) continue;
      const uri = await shot(ref);
      if (web) download(`subtrack-${s.brand}.png`, uri);
      else await MediaLibrary.Asset.create(uri);
    }
    return `${subs.length} receipts saved${web ? '' : ' to Photos'}`;
  };

  const saveCsv = async () => {
    if (tab === 'subs') return (await deliverText('subtrack-subscriptions.csv', toCsv({ subscriptions: subs, history }), 'text/csv')) ? `Exported ${subs.length} subscriptions` : null;
    const body = spendingCsv(list, (id) => categoryOf(id, categories).label);
    return (await deliverText(`subtrack-spending-${month}.csv`, body, 'text/csv')) ? `Exported ${list.length} payments` : null;
  };

  const run = async (make: () => Promise<string | null>) => {
    if (busy) return;
    setBusy(true);
    try {
      const done = await make();
      if (done) showToast(done);
    } catch {
      showToast("Couldn't make the file. Try again.", { tone: 'deleted' });
    } finally {
      setBusy(false);
    }
  };

  const empty = tab === 'subs' ? !subs.length : !list.length;
  const label = busy ? 'Making it…' : tab === 'subs' && each ? `Save ${subs.length} receipts` : 'Save receipt image';

  // Nothing to export at all: no ₵0 receipt, no button that saves an empty file.
  if (!subs.length && !expenses.length)
    return (
      <SettingsScreen title="Export my data">
        <EmptyState state="sleepy" title="Nothing to export yet" />
      </SettingsScreen>
    );

  return (
    <SettingsScreen title="Export my data" primary={empty ? undefined : { label, onPress: () => run(saveReceipts) }}>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', padding: 4, gap: 4, borderRadius: 999, backgroundColor: c.paper2, borderWidth: border.width, borderColor: c.line }}>
        {TABS.map((t) => {
          const on = t.id === tab;
          return (
            <Pressable
              key={t.id}
              onPress={() => {
                haptic.select();
                setTab(t.id);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={{ flex: 1, paddingVertical: 10, borderRadius: 999, alignItems: 'center', backgroundColor: on ? '#1E1712' : 'transparent' }}>
              <Text variant="label" color={on ? accent.sun : c.ink} style={{ fontSize: 14 }} numberOfLines={1}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {tab === 'spend' && months.length > 1 && (
        <ChipRow>
          {months.map((m) => {
            const on = m === month;
            return (
              <Pressable
                key={m}
                onPress={() => {
                  haptic.select();
                  setPicked(m);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={monthName(m, 'long')}
                style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: on ? c.solid : c.surface, borderWidth: on ? border.width : border.soft, borderColor: c.line }}>
                <Text variant="label" color={on ? accent.sun : c.ink} style={{ fontSize: 14 }}>
                  {monthName(m, 'short')}
                </Text>
              </Pressable>
            );
          })}
        </ChipRow>
      )}

      {empty ? (
        <EmptyState state="sleepy" title={tab === 'subs' ? 'No subscriptions yet' : 'No spending yet'} />
      ) : tab === 'spend' ? (
        // The preview is the image: what you see is exactly what gets saved.
        <SpendSticker ref={spendRef} list={list} categories={categories} month={monthName(month, 'long')} />
      ) : each && subs[0] ? (
        <SubReceipt sub={subs[0]} since={monthYear(chargeSummary(subs[0], today).since)} paid={chargeSummary(subs[0], today).paid} bg={c.paper} />
      ) : (
        // The sticker (R2): the month's total loud on a sun card, saved as a picture with no page behind it.
        <StickerReceipt ref={summary} subs={subs} month={MONTH} />
      )}

      {!empty && (
        <Group title="OPTIONS">
          {tab === 'subs' && (
            <Row first lead={<RowIcon ios="square.on.square" android="content_copy" />} label="One for each subscription" right={<Toggle value={each} onChange={setEach} label="One receipt for each subscription" />} />
          )}
          <Row first={tab === 'spend'} lead={<RowIcon ios="tablecells" android="table_chart" />} label="Spreadsheet (CSV)" onPress={() => run(saveCsv)} />
        </Group>
      )}

      {/* Off-screen tickets to capture when saving one per subscription. */}
      {tab === 'subs' && each && (
        <View pointerEvents="none" style={{ position: 'absolute', left: -10000, top: 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {subs.map((s) => (
            <SubReceipt
              key={s.id}
              ref={(r) => {
                tickets.current[s.id] = r;
              }}
              sub={s}
              since={monthYear(chargeSummary(s, today).since)}
              paid={chargeSummary(s, today).paid}
              bg={c.paper}
            />
          ))}
        </View>
      )}
    </SettingsScreen>
  );
}
