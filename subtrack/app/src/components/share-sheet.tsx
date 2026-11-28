import { useRef, useState, type Ref } from 'react';
import { Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/button';
import { ItemsReceipt } from '@/components/items-receipt';
import { money, SubReceipt, SummaryReceipt, type OnCanvas, type PaperTone, type Paging, type ReceiptRef } from '@/components/receipt';
import { PagePager, useReceiptPages } from '@/components/receipt-pages';
import { Printer, PRINTER, SlotShade, usePrint } from '@/components/receipt-printer';
import { Scaled } from '@/components/scaled';
import { Segmented } from '@/components/segmented';
import { Sheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { chargeSummary, monthYear } from '@/data/charges';
import { useCategories, useExpenses } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { setPrefs, usePrefs } from '@/data/prefs';
import { useToday } from '@/data/today';
import { isMasked, monthlyEquivalent, shownAs } from '@/domain/money';
import { PAGE_GEOMETRY, pageFile } from '@/domain/receipt-pages';
import { inMonth, monthOf, total } from '@/domain/spending';
import type { Subscription } from '@/domain/types';
import { printerSound } from '@/lib/printer-sound';
import { saveReceipts, shareReceipts } from '@/lib/share-receipt';
import { useTheme } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';

export type ShareKind = 'subscriptions' | 'spending';
const TABS = ['Subscriptions', 'Spending'] as const;
type Tab = (typeof TABS)[number];
// The page behind the receipt: fixed per paper, never the app theme (receipts/SPEC.md › Export).
const PAGE: Record<PaperTone, string> = { paper: '#F2F2F0', ink: '#0E0E10' };
// K62/K65 panel height, kept within half the screen on a short phone.
const PREVIEW_H = 426;
const RECEIPT_W = 360;
const PRINTER_TOP = 12;
const web = process.env.EXPO_OS === 'web';

const monthLabel = (key: string, o: Intl.DateTimeFormatOptions) => new Date(key + '-01T00:00:00Z').toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });

/**
 * K62 Share sheet: "Share {month}", a Subscriptions / Spending switch, a live preview of the receipt in the chosen
 * receipt style, Paper or Ink (Paper to start, never the app theme), then "Save image" and "Share". With `sub` it
 * shares that one subscription's receipt and the switch is hidden.
 */
/**
 * On web an absolutely placed receipt still stretches the page, so a taller receipt (Ink, Spending) scrolls the
 * window. A zero-height clipping box stops that; html2canvas captures the receipt at its own size regardless.
 * Native capture draws the view itself, so it keeps the plain off-screen box.
 */
const OFFSTAGE = Platform.OS === 'web' ? { height: 0, overflow: 'hidden' as const } : null;

export function ShareSheet({ initial = 'subscriptions', month: monthKey, sub }: { initial?: ShareKind; month?: string; sub?: Subscription }) {
  const { c, mode } = useTheme();
  const today = useToday();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const style = usePrefs((p) => p.receiptStyle);
  // Older saved prefs have no receiptSplit: undefined means split.
  const split = usePrefs((p) => p.receiptSplit !== false);
  const subs = useSubscriptions();
  const expenses = useExpenses();
  const categories = useCategories();
  const [tab, setTab] = useState<Tab>(initial === 'spending' ? 'Spending' : 'Subscriptions');
  // The receipt on show. A switch moves the control at once; the receipt follows when the old paper has faded out.
  const [shown, setShown] = useState<Tab>(tab);
  const [paper, setPaper] = useState<PaperTone>('paper');
  const [busy, setBusy] = useState<'save' | 'share' | null>(null);
  const ref = useRef<ReceiptRef>(null);
  const pageRefs = useRef<(ReceiptRef | null)[]>([]);

  const key = monthKey && /^\d{4}-\d{2}$/.test(monthKey) ? monthKey : monthOf(today);
  const longMonth = monthLabel(key, { month: 'long', year: 'numeric' });
  const thisMonth = monthLabel(monthOf(today), { month: 'long', year: 'numeric' });
  const list = inMonth(expenses, key);
  const spending = !sub && shown === 'Spending';
  const empty = sub ? false : spending ? !list.length : !subs.length;
  const heading = sub ? `Share ${sub.name}` : `Share ${monthLabel(key, { month: 'long' })}`;
  const file = sub ? `subtrack-${sub.brand}.png` : spending ? `subtrack-spending-${key}.png` : `subtrack-${thisMonth.replace(' ', '-').toLowerCase()}.png`;

  // K64: the receipt is measured from its real layout (the copy out of sight), then cut into pages of at most
  // 800 dp. A receipt that fits stays one image. Paper and Ink lay out the same, so only these start it over.
  const pagesKey = [sub ? `sub:${sub.id}` : shown, style ?? '', key, list.length, subs.length, today].join('|');
  const { measure, cuts, onPageHeight } = useReceiptPages(pagesKey);
  // P06/P07: a receipt longer than one page is saved as pages, or as one long image if the person picks that.
  const long = (cuts?.length ?? 1) > 1;
  const multi = long && split;
  const count = multi && cuts ? cuts.length : 1;

  const panelW = Math.min(screenW, layout.maxWidth + 40) - space.gutter * 2;
  const panelH = Math.min(PREVIEW_H, Math.round(screenH * 0.5));
  // One image: fits the panel's width and scrolls inside it when long. Pages: the tallest fits under the printer
  // with the dots under it, and every page shares that scale.
  const scale = Math.min(0.72, (panelW - 48) / RECEIPT_W);
  // P printer (the site's): drawn at the receipt's scale, 12 from the panel's top, so the two read as one picture.
  // The paper shows from the slot's top edge down; above it, it is inside the printer.
  const printerLeft = (panelW - PRINTER.w * scale) / 2;
  const slotTop = PRINTER_TOP + (PRINTER.h - PRINTER.lip) * scale;
  const lip = PRINTER.lip * scale;
  const tallest = cuts ? Math.max(...cuts.map((p) => p.height)) : 1;
  const pageScale = Math.min(0.72, (panelH - slotTop - lip - 30) / tallest);
  // The paper is 300 wide on a Till roll, 320 on a Statement; pages are drawn smaller, so their slot is narrower.
  const paperW = (style === 'statement' ? 320 : 300) * ((multi ? pageScale : scale) / scale);
  const slot = Math.min(PRINTER.slot, paperW + 20);
  // Dark: the preview drops the page colour, as on K63 dark; the saved images keep it.
  const dark = mode === 'dark';
  const panelBg = empty ? c.fill : dark ? c.canvas : PAGE[paper];
  // On screen the page is clear, so the paper alone comes out of the slot; the panel is the page colour. The hanging
  // page has a straight top. The saved images keep their page colour.
  const onScreen: OnCanvas = { page: 'transparent', holes: panelBg, edge: dark ? c.heroLine : undefined };
  const hung: OnCanvas = { ...onScreen, hang: true };

  // The paper's view starts its clear top margin above the slot, so the paper itself starts at the slot. Under the
  // paper: the clear bottom margin and, on a Till roll page, its "1 / 2" (which fades in with the dots).
  const hangScale = multi ? pageScale : scale;
  const shift = PAGE_GEOMETRY.tillroll.margin * hangScale;
  const g = PAGE_GEOMETRY.tillroll;
  const tail = (style === 'statement' ? PAGE_GEOMETRY.statement.margin : g.margin + (multi ? g.markerGap + g.markerLine : 0)) * hangScale;
  const print = usePrint({ ready: !empty && cuts !== null, layoutKey: `${pagesKey}|${multi ? count : 'one'}`, shift, tail });
  const pick = <T,>(set: (v: T) => void) => (v: T) => {
    print.finish();
    set(v);
  };
  // Another receipt prints again, as the site's style switch does. Paper / Ink and Split only jump to the end.
  const pickTab = (v: Tab) => {
    setTab(v);
    print.reprint(() => setShown(v));
  };
  // The printer's speaker, as on the site: off until turned on, remembered; turning it on prints again to be heard.
  const [soundOn, setSoundOn] = useState(printerSound.on);
  const toggleSound = () => {
    const next = !printerSound.on;
    printerSound.set(next);
    setSoundOn(next);
    if (next) print.replayIfDone();
  };

  // What the printer's screen says: the receipt's name and its figure.
  const { mark, suffix } = shownAs();
  const shownFigure = sub ? chargeSummary(sub, today).paid : spending ? total(list) : subs.reduce((n, s) => n + monthlyEquivalent(s), 0);
  const screenTitle = sub ? sub.name : spending ? longMonth : thisMonth;

  const receipt = (r?: Ref<ReceiptRef>, paging?: Paging, onCanvas?: OnCanvas) => {
    if (sub) {
      const s = chargeSummary(sub, today);
      return <SubReceipt ref={r} sub={sub} since={monthYear(s.since)} paid={s.paid} paper={paper} onCanvas={onCanvas} {...paging} />;
    }
    if (spending) return <ItemsReceipt ref={r} list={list} categories={categories} month={longMonth} paper={paper} onCanvas={onCanvas} {...paging} />;
    return <SummaryReceipt ref={r} subs={subs} month={thisMonth} paper={paper} onCanvas={onCanvas} {...paging} />;
  };

  const run = async (what: 'save' | 'share') => {
    if (busy || empty || !ref.current) return;
    const items = multi && cuts ? cuts.map((p, i) => ({ view: pageRefs.current[i], file: pageFile(file, i, count) })) : [{ view: ref.current, file }];
    setBusy(what);
    try {
      if (what === 'share') await shareReceipts(items);
      else {
        const saved = await saveReceipts(items);
        if (saved === null) showToast(multi ? 'Allow access to Photos to save the images' : 'Allow access to Photos to save the image', { tone: 'deleted' });
        else if (multi) showToast(web ? `${saved} images saved` : `${saved} images saved to Photos`);
        else showToast(web ? 'Image saved' : 'Saved to Photos');
      }
    } catch {
      const what_ = multi ? 'images' : 'image';
      showToast(what === 'share' ? `Couldn’t share the ${what_}. Try again.` : `Couldn’t save the ${what_}. Try again.`, { tone: 'deleted' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet
      footer={
        <View style={{ alignSelf: 'stretch', flexDirection: 'row', gap: 12 }}>
          {/* The receipt that gets captured, at full size and out of sight. It lives in the footer, outside the
              sheet's ScrollView, so a taller receipt (Ink, Spending) never changes the scroll height or jumps it. */}
          {!empty && (
            <View pointerEvents="none" style={[{ position: 'absolute', left: -10000, top: 0 }, OFFSTAGE]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {/* The whole receipt: measured for pages, and the image itself when it fits on one. */}
              <View key={pagesKey}>{receipt(ref, { measure })}</View>
              {/* Each page is its own view, captured on its own (never the tall view cropped). */}
              {multi &&
                cuts?.map((p, i) => (
                  // The wrapper is what gets captured: it is exactly the page's size.
                  <View
                    key={`${pagesKey}:${count}:${i}`}
                    collapsable={false}
                    style={{ alignSelf: 'flex-start' }}
                    ref={(r) => {
                      pageRefs.current[i] = r;
                    }}>
                    {receipt(undefined, { page: p, onHeight: onPageHeight })}
                  </View>
                ))}
            </View>
          )}
          {/* flex lives on a wrapper: PressCard puts `style` on its inner view, so flex there collapses the button. */}
          <View style={{ flex: 1 }}>
            <Button
              tone="secondary"
              label={multi ? `Save ${count} images` : 'Save image'}
              // "Save 3 images" needs the room: on a narrow phone it drops the icon rather than cut the words.
              icon={multi && panelW < 360 ? undefined : { ios: 'square.and.arrow.down', android: 'download' }}
              onPress={() => run('save')}
              disabled={empty || busy !== null}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Share" icon={{ ios: 'square.and.arrow.up', android: 'ios_share' }} onPress={() => run('share')} disabled={empty || busy !== null} />
          </View>
        </View>
      }>
      <Text variant="heading" accessibilityRole="header" numberOfLines={1}>
        {heading}
      </Text>

      {!sub && <Segmented options={TABS} value={tab} fill onChange={pickTab} />}

      {/* The preview is the image: what you see is exactly what gets saved, apart from the printer on top. */}
      {/* Any touch on the preview (a tap, a swipe of the pager, a scroll) jumps the print to its end. */}
      <View onTouchStart={print.busy ? print.finish : undefined} style={{ height: panelH, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: panelBg }}>
        {empty ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <Text variant="body" soft style={{ textAlign: 'center' }}>
              {spending ? `Nothing spent in ${monthLabel(key, { month: 'long' })}` : 'No subscriptions yet'}
            </Text>
          </View>
        ) : (
          <>
            <View style={{ position: 'absolute', top: PRINTER_TOP, left: printerLeft }}>
              <Printer
                scale={scale}
                slot={slot}
                stage={print.stage}
                title={screenTitle}
                mark={mark}
                after={!!suffix}
                figure={isMasked() ? '••••' : money(shownFigure)}
                adding={sub ? 'Adding up your payments…' : undefined}
                onReplay={print.replay ? () => print.reprint() : undefined}
                sound={print.replay && printerSound.supported ? { on: soundOn, onToggle: toggleSound } : undefined}
              />
            </View>
            {/* The window the paper comes out into: from the slot's top edge down, clipped above it. */}
            <View style={{ position: 'absolute', top: slotTop, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
              {multi && cuts ? (
                <PagePager
                  count={count}
                  width={panelW}
                  height={panelH - slotTop}
                  pageWidth={RECEIPT_W}
                  scale={pageScale}
                  resetKey={`${pagesKey}:${count}`}
                  label={(i) => `${heading} preview, page ${i + 1} of ${count}`}
                  renderPage={(i) => receipt(undefined, { page: cuts[i] }, i === 0 ? { ...hung, markerStyle: print.extras } : onScreen)}
                  onDark={dark || paper === 'ink'}
                  firstStyle={print.paper}
                  extrasStyle={print.extras}
                  hang={{ first: shift, rest: lip }}
                  onFirstLayout={print.onPaperLayout}
                />
              ) : (
                // Hidden for the frame or two until the receipt is measured, so a long one never flashes whole.
                <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false} style={{ flex: 1, opacity: cuts ? 1 : 0 }} contentContainerStyle={{ alignItems: 'center', paddingBottom: 8 }}>
                  <Animated.View
                    key={`${pagesKey}|one`}
                    accessible
                    accessibilityRole="image"
                    accessibilityLabel={`${heading} preview`}
                    onLayout={print.onPaperLayout}
                    style={[{ marginTop: -shift }, print.paper]}>
                    <Scaled width={RECEIPT_W} scale={scale}>
                      {receipt(undefined, undefined, hung)}
                    </Scaled>
                  </Animated.View>
                </ScrollView>
              )}
              <SlotShade scale={scale} slot={slot} printerLeft={printerLeft} />
            </View>
          </>
        )}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
        <Text variant="body">Paper</Text>
        <Segmented options={['Paper', 'Ink'] as const} value={paper === 'paper' ? 'Paper' : 'Ink'} small onChange={pick((v) => setPaper(v === 'Paper' ? 'paper' : 'ink'))} />
      </View>

      {long && !empty && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
          <Text variant="body">Long receipt</Text>
          <Segmented options={['Split', 'One image'] as const} value={split ? 'Split' : 'One image'} small onChange={pick((v) => setPrefs({ receiptSplit: v === 'Split' }))} />
        </View>
      )}
    </Sheet>
  );
}
