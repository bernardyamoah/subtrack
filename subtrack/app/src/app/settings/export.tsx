import { useMemo, useRef, useState } from 'react';
import { Pressable, Share, View } from 'react-native';

import { ChipRow } from '@/components/chip-row';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { Chip } from '@/components/ink';
import { ItemsReceipt } from '@/components/items-receipt';
import { SubReceipt, type ReceiptRef } from '@/components/receipt';
import { useReceiptPages } from '@/components/receipt-pages';
import { Segmented } from '@/components/segmented';
import { SettingsScreen } from '@/components/settings-screen';
import { StickerReceipt } from '@/components/sticker-receipt';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { chargeSummary, monthYear } from '@/data/charges';
import { categoryOf, useCategories, useExpenses } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { spendingCsv, toCsv } from '@/domain/export';
import { pageFile } from '@/domain/receipt-pages';
import { inMonth, monthOf } from '@/domain/spending';
import { haptic } from '@/lib/haptics';
import { download, saveReceipts, shareReceipt, shareReceipts } from '@/lib/share-receipt';
import { setPrefs, usePrefs } from '@/data/prefs';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

type Tab = 'Subscriptions' | 'Spending';
type Paper = 'paper' | 'ink';
type Pick = 'image' | 'each' | 'csv';
const MONTHS = 6;
// The page behind the receipt: fixed per paper, never the app theme (receipts/SPEC.md › Export).
const PAGE: Record<Paper, string> = { paper: '#F2F2F0', ink: '#0E0E10' };
const monthName = (key: string, style: 'short' | 'long') => new Date(key + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: style, year: style === 'long' ? 'numeric' : undefined, timeZone: 'UTC' });
const web = process.env.EXPO_OS === 'web';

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

/** A checkbox row (K46): ink square with a canvas tick when on. */
function Check({ label, on, first, onPress }: { label: string; on: boolean; first: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingHorizontal: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.hairline, backgroundColor: pressed ? c.fill : 'transparent' })}>
      <View style={{ width: 22, height: 22, borderRadius: 6, backgroundColor: on ? c.ink : 'transparent', borderWidth: on ? 0 : 1.5, borderColor: c.inkFaint, alignItems: 'center', justifyContent: 'center' }}>
        {on && <Icon ios="checkmark" android="check" size={14} color={c.canvas} />}
      </View>
      <Text variant="body">{label}</Text>
    </Pressable>
  );
}

/** 19e Export my data (K46): a receipt image of your subscriptions or of a month's spending, and a CSV of either for spreadsheets. */
export default function Export() {
  const today = useToday();
  const MONTH = new Date(today + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const { c } = useTheme();
  const subs = useSubscriptions();
  const expenses = useExpenses();
  const categories = useCategories();
  const [tab, setTab] = useState<Tab>('Subscriptions');
  const [paper, setPaper] = useState<Paper>('paper');
  const style = usePrefs((p) => p.receiptStyle);
  const [picks, setPicks] = useState<Set<Pick>>(new Set(['image']));
  const [busy, setBusy] = useState(false);
  const summary = useRef<ReceiptRef>(null);
  const spendRef = useRef<ReceiptRef>(null);
  const tickets = useRef<Record<string, ReceiptRef | null>>({});
  const subsTab = tab === 'Subscriptions';
  const bg = PAGE[paper];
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

  // K64: a long month is measured from its real layout and saved as pages of at most 800 dp; the preview shows
  // the pages, and they are what gets captured. A month that fits stays one image.
  const pagesKey = [month, style ?? '', list.length, today].join('|');
  const { measure, cuts, onPageHeight } = useReceiptPages(pagesKey);
  // P07: or one long image, when the person picks that (the same choice as the share sheet's).
  const split = usePrefs((p) => p.receiptSplit !== false);
  const long = !!cuts && cuts.length > 1;
  const spendPages = split && cuts && cuts.length > 1 ? cuts : null;
  const spendPageRefs = useRef<(ReceiptRef | null)[]>([]);

  // "One for each subscription" is a Subscriptions-only choice.
  const want = (p: Pick) => picks.has(p) && (p !== 'each' || subsTab);
  const toggle = (p: Pick) =>
    setPicks((now) => {
      const next = new Set(now);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });

  const saveImage = async () => {
    if (!subsTab && spendPages) await shareReceipts(spendPages.map((_, i) => ({ view: spendPageRefs.current[i], file: pageFile(`subtrack-spending-${month}.png`, i, spendPages.length) })));
    else if (!subsTab) await shareReceipt(spendRef.current, `subtrack-spending-${month}.png`);
    else await shareReceipt(summary.current, `subtrack-${MONTH.replace(' ', '-').toLowerCase()}.png`);
    return 'Receipt saved';
  };

  const saveEach = async () => {
    // One image per subscription goes straight to Photos (sharing 14 files one by one would be tedious).
    const saved = await saveReceipts(subs.map((s) => ({ view: tickets.current[s.id], file: `subtrack-${s.brand}.png` })));
    if (saved === null) return null;
    return `${saved} receipts saved${web ? '' : ' to Photos'}`;
  };

  const saveCsv = async () => {
    if (subsTab) return (await deliverText('subtrack-subscriptions.csv', toCsv({ subscriptions: subs, history }), 'text/csv')) ? `Exported ${subs.length} subscriptions` : null;
    const body = spendingCsv(list, (id) => categoryOf(id, categories).label);
    return (await deliverText(`subtrack-spending-${month}.csv`, body, 'text/csv')) ? `Exported ${list.length} payments` : null;
  };

  // Runs every ticked export in turn; the toast says what was made.
  const run = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const done: string[] = [];
      for (const [p, make] of [
        ['image', saveImage],
        ['each', saveEach],
        ['csv', saveCsv],
      ] as const) {
        if (!want(p)) continue;
        const r = await make();
        if (r) done.push(r);
      }
      if (done.length) showToast(done.join(' · '));
    } catch {
      showToast("Couldn't make the file. Try again.", { tone: 'deleted' });
    } finally {
      setBusy(false);
    }
  };

  const empty = subsTab ? !subs.length : !list.length;
  const any = want('image') || want('each') || want('csv');
  const label = busy ? 'Making it…' : 'Export';

  // Nothing to export at all: no ₵0 receipt, no button that saves an empty file.
  if (!subs.length && !expenses.length)
    return (
      <SettingsScreen title="Export my data">
        <EmptyState state="sleepy" title="Nothing to export yet" />
      </SettingsScreen>
    );

  return (
    <SettingsScreen title="Export my data" primary={empty || !any ? undefined : { label, onPress: run }}>
      <Segmented options={['Subscriptions', 'Spending'] as const} value={tab} fill onChange={setTab} />

      {!subsTab && months.length > 1 && (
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
                hitSlop={10}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={monthName(m, 'long')}>
                <Chip label={monthName(m, 'short')} tone={on ? 'ink' : 'fill'} />
              </Pressable>
            );
          })}
        </ChipRow>
      )}

      {empty ? (
        <EmptyState state="sleepy" title={subsTab ? 'No subscriptions yet' : 'No spending yet'} />
      ) : (
        <>
          {/* Paper or Ink, for the saved image only: Paper to start, and it never follows the app theme. */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
            <Segmented options={['Paper', 'Ink'] as const} value={paper === 'paper' ? 'Paper' : 'Ink'} small onChange={(v) => setPaper(v === 'Paper' ? 'paper' : 'ink')} />
            {!subsTab && long && <Segmented options={['Split', 'One image'] as const} value={split ? 'Split' : 'One image'} small onChange={(v) => setPrefs({ receiptSplit: v === 'Split' })} />}
          </View>
          {/* The preview is the image: what you see is exactly what gets saved. */}
          <View style={{ borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: bg, alignItems: 'center' }}>
            {!subsTab && spendPages ? (
              spendPages.map((p, i) => (
                <ItemsReceipt
                  key={`${pagesKey}:${spendPages.length}:${i}`}
                  ref={(r) => {
                    spendPageRefs.current[i] = r;
                  }}
                  page={p}
                  onHeight={onPageHeight}
                  list={list}
                  categories={categories}
                  month={monthName(month, 'long')}
                  paper={paper}
                  style={style}
                />
              ))
            ) : !subsTab ? (
              <ItemsReceipt ref={spendRef} list={list} categories={categories} month={monthName(month, 'long')} bg={bg} paper={paper} style={style} />
            ) : want('each') && !want('image') && subs[0] ? (
              <SubReceipt sub={subs[0]} since={monthYear(chargeSummary(subs[0], today).since)} paid={chargeSummary(subs[0], today).paid} bg={bg} paper={paper} style={style} />
            ) : (
              <StickerReceipt ref={summary} subs={subs} month={MONTH} paper={paper} style={style} />
            )}
          </View>

          <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
            <Check first label="Receipt image" on={picks.has('image')} onPress={() => toggle('image')} />
            {subsTab && <Check first={false} label="One for each subscription" on={picks.has('each')} onPress={() => toggle('each')} />}
            <Check first={false} label="Spreadsheet (CSV)" on={picks.has('csv')} onPress={() => toggle('csv')} />
          </View>
        </>
      )}

      {/* Off-screen: the whole month, measured for pages. */}
      {!subsTab && !empty && (
        <View pointerEvents="none" style={{ position: 'absolute', left: -10000, top: 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <ItemsReceipt key={pagesKey} measure={measure} list={list} categories={categories} month={monthName(month, 'long')} paper={paper} style={style} />
        </View>
      )}

      {/* Off-screen tickets to capture when saving one per subscription. */}
      {subsTab && want('each') && (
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
              bg={bg}
              paper={paper}
              style={style}
            />
          ))}
        </View>
      )}
    </SettingsScreen>
  );
}
