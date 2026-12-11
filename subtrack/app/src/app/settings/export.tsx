import { useImperativeHandle, useMemo, useRef, useState, type RefObject } from 'react';
import { Pressable, Share, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { AaveScreen } from '@/components/aave';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { ItemsReceipt } from '@/components/items-receipt';
import { SubReceipt, type ReceiptRef } from '@/components/receipt';
import { useReceiptPages } from '@/components/receipt-pages';
import { FilterButton } from '@/components/filter-button';
import { StickerReceipt } from '@/components/sticker-receipt';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { chargeSummary, monthYear } from '@/data/charges';
import { setPrefs, usePrefs } from '@/data/prefs';
import { useAmountsHidden } from '@/data/privacy';
import { categoryOf, useCategories, useExpenses } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { inRange, spendingCsv, toCsv, toJson, type Range } from '@/domain/export';
import { pageFile } from '@/domain/receipt-pages';
import { inMonth, monthOf } from '@/domain/spending';
import { haptic } from '@/lib/haptics';
import { download, saveReceipts, shareReceipt, shareReceipts } from '@/lib/share-receipt';
import { useTheme } from '@/theme/theme';
import { fonts, motion, radius } from '@/theme/tokens';

type Format = 'CSV' | 'JSON' | 'Receipt';
type Kind = 'Plans' | 'Spending' | 'Each plan';
const MONTHS = 6;
const monthName = (key: string, style: 'short' | 'long') => new Date(key + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: style, year: style === 'long' ? 'numeric' : undefined, timeZone: 'UTC' });
const RANGE_LABEL: Record<Range, string> = { year: 'This year', '12m': '12 months', all: 'All' };
const RANGES = Object.keys(RANGE_LABEL) as Range[];
const FORMATS = [
  { id: 'CSV', label: 'CSV' },
  { id: 'JSON', label: 'JSON' },
  { id: 'Receipt', label: 'Receipt' },
];
const KINDS = [
  { id: 'Plans', label: 'Plans' },
  { id: 'Spending', label: 'Spending' },
  { id: 'Each plan', label: 'Each plan' },
];
const IMAGES = [
  { id: 'Split', label: 'Split' },
  { id: 'One image', label: 'One image' },
];
// The page behind the receipt: fixed, never the app theme (receipts/SPEC.md › Export).
const PAGE = '#F2F2F0';
const web = process.env.EXPO_OS === 'web';
const size = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
// A CSV line's cells, quotes and all ("Canva, Pro" stays one cell).
const cells = (line: string) =>
  line
    .match(/("([^"]|"")*"|[^,]*)(,|$)/g)
    ?.filter((x) => x !== '')
    .map((x) => x.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"')) ?? [line];

/** A preview line with its amounts masked (Hide amounts): JSON `"amount"` values, CSV cells under an Amount heading. */
const maskJson = (line: string) => line.replace(/("amount":\s*)-?[\d.]+/g, '$1••••');
const maskCell = (cell: string, heading: string | undefined, isHead: boolean) => (!isHead && heading?.startsWith('Amount') ? '••••' : cell);

/** The last few months that have spending in them, newest first. */
function recentMonths(expenses: { date: string }[], today: string) {
  const t = new Date(today + 'T00:00:00Z');
  const keys = Array.from({ length: MONTHS }, (_, i) => new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
  const used = new Set(expenses.map((e) => monthOf(e.date)));
  return keys.filter((k) => used.has(k));
}

/**
 * CSV preview rows: each line's cells with the heading row it sits under. The file is two tables (plans, then
 * spending) split by a blank line, so the line after a blank one is a heading again.
 */
function csvRows(lines: { at: number; text: string }[]) {
  let head: string[] = [];
  return lines.map((l, i) => {
    const isHead = i === 0 || lines[i - 1].text === '';
    const row = cells(l.text);
    if (isHead) head = row;
    return { ...l, row, head, isHead };
  });
}

/** The first `n` lines of a file, each with where it starts in it (a stable key). */
function firstLines(body: string, n: number) {
  let at = 0;
  return body
    .split('\n')
    .slice(0, n)
    .map((text) => {
      const line = { at, text };
      at += text.length + 1;
      return line;
    });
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

/**
 * The receipt images (K46, K64): the plans summary, a month's spending (long months saved as pages of at most 800 dp,
 * or one long image), or one ticket per plan. The preview is the image. `saveRef` gets the save for Export file.
 */
function ReceiptExport({ kind, saveRef }: { kind: Kind; saveRef: RefObject<(() => Promise<string | null>) | null> }) {
  const { c } = useTheme();
  const today = useToday();
  const subs = useSubscriptions();
  const expenses = useExpenses();
  const categories = useCategories();
  const summary = useRef<ReceiptRef>(null);
  const spendRef = useRef<ReceiptRef>(null);
  const tickets = useRef<Record<string, ReceiptRef | null>>({});
  const spendPageRefs = useRef<(ReceiptRef | null)[]>([]);
  const MONTH = new Date(today + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  // The last few months that have spending in them, newest first; the newest is picked to start.
  const months = useMemo(() => recentMonths(expenses, today), [today, expenses]);
  const [picked, setPicked] = useState<string | null>(null);
  const month = picked && months.includes(picked) ? picked : months[0];
  const list = month ? inMonth(expenses, month) : [];
  const pagesKey = [month, list.length, today].join('|');
  const { measure, cuts, onPageHeight } = useReceiptPages(pagesKey);
  // P07: or one long image, when the person picks that (the same choice as the share sheet's).
  const split = usePrefs((p) => p.receiptSplit !== false);
  const long = !!cuts && cuts.length > 1;
  const spendPages = split && cuts && cuts.length > 1 ? cuts : null;

  useImperativeHandle(saveRef, () => async () => {
    if (kind === 'Each plan') {
      // One image per plan goes straight to Photos (sharing 14 files one by one would be tedious).
      const saved = await saveReceipts(subs.map((s) => ({ view: tickets.current[s.id], file: `subtrack-${s.brand}.png` })));
      return saved === null ? null : `${saved} receipts saved${web ? '' : ' to Photos'}`;
    }
    if (kind === 'Spending' && spendPages) await shareReceipts(spendPages.map((_, i) => ({ view: spendPageRefs.current[i], file: pageFile(`subtrack-spending-${month}.png`, i, spendPages.length) })));
    else if (kind === 'Spending') await shareReceipt(spendRef.current, `subtrack-spending-${month}.png`);
    else await shareReceipt(summary.current, `subtrack-${MONTH.replace(' ', '-').toLowerCase()}.png`);
    return 'Receipt saved';
  });

  const empty = kind === 'Spending' ? !list.length : !subs.length;
  return (
    <>
      {kind === 'Spending' && months.length > 1 && (
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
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
                style={({ pressed }) => ({ height: 36, paddingHorizontal: 14, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: on ? c.aVioletSoft : c.aFill, opacity: pressed ? 0.7 : 1 })}>
                <Text variant="body" color={on ? c.aVioletText : c.aText}>
                  {monthName(m, 'short')}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {kind === 'Spending' && long && (
        <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
          <FilterButton label={split ? 'Split' : 'One image'} sections={[{ title: 'Image', options: IMAGES, value: split ? 'Split' : 'One image', onChange: (v) => setPrefs({ receiptSplit: v === 'Split' }) }]} />
        </View>
      )}
      {empty ? (
        <EmptyState state="sleepy" title={kind === 'Spending' ? 'No spending yet' : 'No subscriptions yet'} />
      ) : (
        // The preview is the image: what you see is exactly what gets saved.
        <View style={{ borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: PAGE, alignItems: 'center' }}>
          {kind === 'Spending' && spendPages ? (
            spendPages.map((p, i) => (
              <ItemsReceipt
                key={`${pagesKey}:${p.count}:${p.index}`}
                ref={(r) => {
                  spendPageRefs.current[i] = r;
                }}
                page={p}
                onHeight={onPageHeight}
                list={list}
                categories={categories}
                month={monthName(month, 'long')}
              />
            ))
          ) : kind === 'Spending' ? (
            <ItemsReceipt ref={spendRef} list={list} categories={categories} month={monthName(month, 'long')} bg={PAGE} />
          ) : kind === 'Each plan' ? (
            <SubReceipt sub={subs[0]} since={monthYear(chargeSummary(subs[0], today).since)} paid={chargeSummary(subs[0], today).paid} bg={PAGE} />
          ) : (
            <StickerReceipt ref={summary} subs={subs} month={MONTH} />
          )}
        </View>
      )}

      {/* Off-screen: the whole month, measured for pages. */}
      {kind === 'Spending' && !empty && (
        <View pointerEvents="none" style={{ position: 'absolute', left: -10000, top: 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <ItemsReceipt key={pagesKey} measure={measure} list={list} categories={categories} month={monthName(month, 'long')} />
        </View>
      )}

      {/* Off-screen tickets to capture when saving one per plan. */}
      {kind === 'Each plan' && (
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
              bg={PAGE}
            />
          ))}
        </View>
      )}
    </>
  );
}

/** The file as it'll be: its name and size, then its first lines (amounts masked while they're hidden). */
function FileCard({ file, body, format }: { file: string; body: string; format: Format }) {
  const { c } = useTheme();
  const hidden = useAmountsHidden();
  const receipt = format === 'Receipt';
  // The first lines, keyed by where each starts in the file; CSV cells by their column's heading.
  const lines = firstLines(body, 4);
  const rows = csvRows(lines);
  return (
    <View style={{ borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: c.aHairline, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, backgroundColor: c.aFill }}>
        <View style={{ width: 36, height: 36, borderRadius: radius.sm, backgroundColor: c.aSuccess, alignItems: 'center', justifyContent: 'center' }}>
          <Icon ios={receipt ? 'photo' : 'doc.text'} android={receipt ? 'image' : 'description'} size={20} color="#FFFFFF" />
        </View>
        <Text variant="body" color={c.aText} numberOfLines={1} style={{ flex: 1 }}>
          {file}
        </Text>
        <Text variant="caption" color={c.aText3}>
          {receipt ? 'Image' : size(body.length)}
        </Text>
      </View>
      {receipt ? null : (
        // A new format or range fades its lines in (150ms) rather than swapping them.
        <Animated.View key={`${format}-${file}`} entering={FadeIn.duration(motion.fast)} accessibilityLabel={`First lines of ${file}`} style={{ padding: 12, gap: 6 }}>
          {rows.map((l) =>
            format === 'CSV' ? (
              <View key={l.at} style={{ flexDirection: 'row', gap: 8 }}>
                {l.row.slice(0, 4).map((x, j) => (
                  <Text key={l.head[j] ?? x} numberOfLines={1} color={l.isHead ? c.aText : c.aText2} style={{ flex: j ? 1 : 1.4, fontFamily: l.isHead ? fonts.mono : fonts.monoRegular, fontSize: 12, lineHeight: 16 }}>
                    {hidden ? maskCell(x, l.head[j], l.isHead) : x}
                  </Text>
                ))}
              </View>
            ) : (
              <Text key={l.at} numberOfLines={1} color={c.aText2} style={{ fontFamily: fonts.monoRegular, fontSize: 12, lineHeight: 16 }}>
                {hidden ? maskJson(l.text) : l.text}
              </Text>
            ),
          )}
        </Animated.View>
      )}
    </View>
  );
}

/** F08 Export: the file as it'll be (name, size, first lines), its format and range, then Export file. */
export default function Export() {
  const { c } = useTheme();
  const today = useToday();
  const subs = useSubscriptions();
  const expenses = useExpenses();
  const categories = useCategories();
  const [format, setFormat] = useState<Format>('CSV');
  const [range, setRange] = useState<Range>('year');
  const [kind, setKind] = useState<Kind>('Plans');
  const [busy, setBusy] = useState(false);
  const saveReceipt = useRef<(() => Promise<string | null>) | null>(null);
  const year = today.slice(0, 4);

  const { body, payments } = useMemo(() => {
    const list = expenses.filter((e) => inRange(e.date, range, today));
    // Each plan's own charges since it was first tracked, in the range.
    const history = Object.fromEntries(
      subs.map((s) => [
        s.id,
        chargeSummary(s, today)
          .charges.filter((ch) => inRange(ch.date, range, today))
          .map((ch) => ({ date: ch.date, amount: ch.amount })),
      ]),
    );
    if (format === 'JSON') return { body: toJson({ subscriptions: subs, history }), payments: Object.values(history).reduce((n, h) => n + h.length, 0) };
    if (format === 'CSV') return { body: [toCsv({ subscriptions: subs, history }), spendingCsv(list, (id) => categoryOf(id, categories).label)].join('\n\n'), payments: list.length };
    return { body: '', payments: 0 };
  }, [format, range, today, subs, expenses, categories]);

  const receipt = format === 'Receipt';
  const ext = receipt ? 'png' : format.toLowerCase();
  const file = `subtrack-${year}.${ext}`;

  const run = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (receipt) {
        const done = await saveReceipt.current?.();
        if (done) showToast(done);
      } else if (await deliverText(file, body, format === 'CSV' ? 'text/csv' : 'application/json')) showToast(`Exported ${subs.length} plans · ${payments} payments`);
    } catch {
      showToast("Couldn't make the file. Try again.", { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  // Nothing to export at all: no ₵0 receipt, no button that saves an empty file.
  if (!subs.length && !expenses.length)
    return (
      <AaveScreen title="Export">
        <EmptyState state="sleepy" title="Nothing to export yet" />
      </AaveScreen>
    );

  return (
    <AaveScreen title="Export" primary={{ label: busy ? 'Making it…' : 'Export file', onPress: run, disabled: receipt && (kind === 'Spending' ? !recentMonths(expenses, today).length : !subs.length) }}>
      <FileCard file={file} body={body} format={format} />

      <View style={{ flexDirection: 'row' }}>
        <FilterButton
          label={`${format} · ${receipt ? kind : RANGE_LABEL[range]}`}
          sections={[
            { title: 'Format', options: FORMATS, value: format, onChange: (v) => setFormat(v as Format) },
            receipt ? { title: 'What', options: KINDS, value: kind, onChange: (v) => setKind(v as Kind) } : { title: 'Range', options: RANGES.map((r) => ({ id: r, label: RANGE_LABEL[r] })), value: range, onChange: (v) => setRange(v as Range) },
          ]}
        />
      </View>

      {receipt && <ReceiptExport kind={kind} saveRef={saveReceipt} />}

      <Text variant="body" color={c.aText} style={{ textAlign: 'center' }}>
        {receipt ? `${subs.length} plans` : `${subs.length} plans · ${payments.toLocaleString('en-GH')} payments`}
      </Text>
    </AaveScreen>
  );
}
