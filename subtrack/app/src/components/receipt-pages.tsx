import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, ScrollView, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { useReducedMotion, type useAnimatedStyle } from 'react-native-reanimated';

import type { DocShape, Measure } from '@/components/receipt';
import { Scaled } from '@/components/scaled';
import { PAGE_BUDGET, paginate, type ReceiptMeasure } from '@/domain/receipt-pages';
import { useTheme } from '@/theme/theme';

type Store = { sizes: Map<string, number>; shape: DocShape | null; timer: ReturnType<typeof setTimeout> | null };

// K64 Long receipts split into pages: the measuring hook and the K65 preview pager.

/**
 * Measures a receipt from its real layout and cuts it into pages. Render the receipt once, whole and out of sight,
 * with `measure`; it reports its shape and every piece's height as it lays out. `cuts` stays null until every piece
 * has reported, then holds the pages (one page when the receipt fits). Each drawn page reports its real height to
 * `onPageHeight`; one that comes out over the budget tightens the budget by the overflow and cuts again.
 * A new `resetKey` (another receipt, style or data) starts a fresh measurement; give the measuring copy the same key.
 */
export function useReceiptPages(resetKey: string) {
  // One store per measurement, kept in a ref and only touched from layout callbacks.
  const stores = useRef(new Map<string, Store>());
  const [measured, setMeasured] = useState<{ key: string; m: ReceiptMeasure } | null>(null);
  const [shrink, setShrink] = useState<{ key: string; px: number }>({ key: resetKey, px: 0 });
  // The key on screen: a copy still unmounting reports to its own key and is ignored.
  const current = useRef(resetKey);
  useEffect(() => {
    current.current = resetKey;
  }, [resetKey]);

  const measure = useMemo<Measure>(() => {
    const storeOf = () => {
      let st = stores.current.get(resetKey);
      if (!st) {
        // Keep a few: a copy still unmounting may report to its old key, and must not wipe the new one.
        if (stores.current.size >= 8) stores.current.delete(stores.current.keys().next().value as string);
        st = { sizes: new Map(), shape: null, timer: null };
        stores.current.set(resetKey, st);
      }
      return st;
    };
    const compute = () => {
      if (current.current !== resetKey) return;
      const store = storeOf();
      const { sizes, shape } = store;
      if (!shape) return;
      const get = (k: string) => sizes.get(k);
      const single = get('single');
      const head = get('head');
      const cols = get('cols');
      const stub = shape.stub ? get('stub') : 0;
      if (single == null || head == null || cols == null || stub == null) return;
      const end: number[] = [];
      for (let e = 0; e < shape.end; e++) {
        const eh = get(`e:${e}`);
        if (eh == null) return;
        end.push(eh);
      }
      const sections: ReceiptMeasure['sections'] = [];
      for (let s = 0; s < shape.sections.length; s++) {
        const sec = shape.sections[s];
        const h = sec.head ? get(`h:${s}`) : 0;
        if (h == null) return;
        const rows: number[] = [];
        for (let r = 0; r < sec.rows; r++) {
          const rh = get(`r:${s}:${r}`);
          if (rh == null) return;
          rows.push(rh);
        }
        sections.push({ head: h, gap: sec.gap, rows });
      }
      const m: ReceiptMeasure = { kind: shape.kind, single, head, cols, sections, end, stub };
      const sig = JSON.stringify(m);
      // Back on a receipt measured before (Spending, then Subscriptions again): its sizes are unchanged, but it is
      // not the one on show, so it must still be set. The same measurement on show keeps its state.
      setMeasured((prev) => (prev?.key === resetKey && JSON.stringify(prev.m) === sig ? prev : { key: resetKey, m }));
    };
    const schedule = () => {
      const st = storeOf();
      if (st.timer) clearTimeout(st.timer);
      st.timer = setTimeout(compute, 16);
    };
    return {
      shape: (s) => {
        storeOf().shape = s;
        schedule();
      },
      report: (k, h) => {
        const { sizes } = storeOf();
        if (sizes.get(k) === h) return;
        sizes.set(k, h);
        schedule();
      },
    };
  }, [resetKey]);

  useEffect(() => {
    const all = stores.current;
    return () => all.forEach((st) => st.timer && clearTimeout(st.timer));
  }, []);

  const m = measured?.key === resetKey ? measured.m : null;
  const px = shrink.key === resetKey ? shrink.px : 0;
  const cuts = useMemo(() => (m ? paginate(m, PAGE_BUDGET - px) : null), [m, px]);

  const onPageHeight = (h: number) => {
    // Half a dp of slack for fractional layout; anything more is a real overflow.
    if (h <= PAGE_BUDGET + 0.5) return;
    setShrink((now) => ({ key: resetKey, px: (now.key === resetKey ? now.px : 0) + Math.ceil(h - PAGE_BUDGET) }));
  };

  return { measure, cuts, onPageHeight };
}

/**
 * K65 preview pager: the pages side by side at one scale, the current page centred and the next one peeking, page
 * dots under them (current a 16 x 6 pill in `ink`, the rest 6 x 6 in `inkFaint`; `heroInk` and half `heroSoft` on a dark panel). One page: no dots.
 */
export function PagePager({
  count,
  width,
  height,
  pageWidth,
  scale,
  resetKey,
  label,
  renderPage,
  onDark,
  firstStyle,
  extrasStyle,
  hang,
  onFirstLayout,
}: {
  count: number;
  /** P printer: the first page's feed, and the fade of what comes after it (the next page's peek and the dots). */
  firstStyle?: ReturnType<typeof useAnimatedStyle>;
  extrasStyle?: ReturnType<typeof useAnimatedStyle>;
  /**
   * P printer: the pager starts at the printer's slot. The first page hangs from it (`first` above the top: its clear
   * margin) and the others sit `rest` lower, under the printer's foot.
   */
  hang?: { first: number; rest: number };
  /** The first page's layout, for the print's feed distance. */
  onFirstLayout?: (e: LayoutChangeEvent) => void;
  /** The panel behind the pages is dark (Ink paper, or the dark theme): the dots switch to light. */
  onDark?: boolean;
  /** The panel's width. */
  width: number;
  /** The panel's height, dots included. */
  height: number;
  /** A page's unscaled width (360). */
  pageWidth: number;
  scale: number;
  /** Back to page 1 when this changes. */
  resetKey: string;
  label: (i: number) => string;
  renderPage: (i: number) => ReactNode;
}) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const w = pageWidth * scale;
  // The captured page carries its own page-colour margin (30 a side on Till roll), so the drawn gap stays small.
  const gap = 8;
  const side = Math.max(0, (width - w) / 2);
  const step = w + gap;

  const [shown, setShown] = useState({ key: resetKey, count });
  if (shown.key !== resetKey || shown.count !== count) {
    setShown({ key: resetKey, count });
    setIndex(0);
  }
  // Back to page 1 on a new receipt, and again when the page count settles after measuring: Android keeps the
  // old offset while pages are added, which opened the sheet on the last page.
  useEffect(() => {
    scroller.current?.scrollTo({ x: 0, animated: !reduce });
  }, [resetKey, reduce]);
  useEffect(() => {
    scroller.current?.scrollTo({ x: 0, animated: false });
  }, [count]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.max(0, Math.min(count - 1, Math.round(e.nativeEvent.contentOffset.x / step)));
    if (i !== index) setIndex(i);
  };

  // Web has no snapToInterval: CSS scroll snap does the same.
  const webSnap = Platform.OS === 'web' ? ({ scrollSnapType: 'x mandatory' } as object) : null;
  const webItem = Platform.OS === 'web' ? ({ scrollSnapAlign: 'center' } as object) : null;

  return (
    // Pages hang from the top, 12 in, so pages of different heights line up; the dots sit under the tallest.
    <View style={{ height, paddingTop: hang ? 0 : 12 }}>
      <ScrollView
        ref={scroller}
        horizontal
        contentOffset={{ x: 0, y: 0 }}
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum
        onScroll={onScroll}
        scrollEventThrottle={32}
        style={[{ flexGrow: 0 }, webSnap]}
        contentContainerStyle={{ paddingHorizontal: side, gap, alignItems: 'flex-start' }}>
        {Array.from({ length: count }, (_, i) => (
          <Animated.View
            key={`${resetKey}:${i}`}
            accessible
            accessibilityRole="image"
            accessibilityLabel={label(i)}
            onLayout={i === 0 ? onFirstLayout : undefined}
            style={[{ width: w, marginTop: hang ? (i === 0 ? -hang.first : hang.rest) : 0 }, webItem, i === 0 ? firstStyle : extrasStyle]}>
            <Scaled width={pageWidth} scale={scale}>
              {renderPage(i)}
            </Scaled>
          </Animated.View>
        ))}
      </ScrollView>
      {count > 1 ? (
        <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingTop: 12 }, extrasStyle]}>
          {Array.from({ length: count }, (_, i) => (
            <View key={i} style={{ width: i === index ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i === index ? (onDark ? c.heroInk : c.ink) : onDark ? c.heroSoft : c.inkFaint, opacity: i === index || !onDark ? 1 : 0.5 }} />
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}
