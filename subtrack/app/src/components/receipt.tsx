import type { ComponentRef, ReactNode, Ref } from 'react';
import { Image, View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { Text } from '@/components/text';
import { shownAs, shownPlain as cedi } from '@/domain/money';
import type { Subscription } from '@/domain/types';

// Receipts are printed paper: the same in light and dark mode, so the saved image looks the same everywhere.
export const INK = '#1E1712';
export const PAPER = '#FFFDF7';
export const SOFT = '#1E171299';
export const FAINT = '#1E171280';
// subtrack's own coin mark, the app icon.
export const MARK = require('@/assets/images/icon.png');
/** "1 Nov 2026, 21:58": when the receipt was made. */
export const printed = () => new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
/** A row's figure in the shown currency without its symbol (the column header says it). */
export const money = (cedis: number) => cedi(cedis).replace(/^\S+\s/, '');
const W = 330;
const LINE = 2;

export type ReceiptRef = ComponentRef<typeof View>;

/** Half-circle bites out of each edge with a row of dots between: where you'd tear it. */
export function Perforation({ bg }: { bg: string }) {
  const notch = { position: 'absolute' as const, top: 0, width: 13, height: 24, backgroundColor: bg, borderColor: INK, borderTopWidth: LINE, borderBottomWidth: LINE };
  return (
    <View style={{ height: 24, justifyContent: 'center', paddingHorizontal: 22 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {Array.from({ length: 20 }, (_, i) => (
          <View key={i} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#1E171266' }} />
        ))}
      </View>
      {/* Sit over the ticket's own border so the edge reads as bitten out. */}
      <View style={[notch, { left: -LINE, borderRightWidth: LINE, borderTopRightRadius: 12, borderBottomRightRadius: 12 }]} />
      <View style={[notch, { right: -LINE, borderLeftWidth: LINE, borderTopLeftRadius: 12, borderBottomLeftRadius: 12 }]} />
    </View>
  );
}

/** Rounded teeth along the bottom, like the end of a till roll. */
function Scallop() {
  const n = 15;
  return (
    <View style={{ flexDirection: 'row', marginHorizontal: -LINE, marginBottom: -11 }}>
      {Array.from({ length: n }, (_, i) => (
        <View
          key={i}
          style={{ flex: 1, height: 11, backgroundColor: PAPER, borderColor: INK, borderBottomWidth: LINE, borderLeftWidth: i === 0 ? LINE : 0, borderRightWidth: i === n - 1 ? LINE : 0, borderBottomLeftRadius: 11, borderBottomRightRadius: 11 }}
        />
      ))}
    </View>
  );
}

/** A barcode drawn from the text, so each receipt's bars are its own (and stable). */
export function Barcode({ code }: { code: string }) {
  let h = 2166136261;
  const bars: number[] = [];
  for (let i = 0; i < 46; i++) {
    h = Math.imul(h ^ code.charCodeAt(i % code.length), 16777619) >>> 0;
    bars.push(1 + (h % 4));
  }
  return (
    <View style={{ alignItems: 'center', gap: 6, paddingTop: 6, paddingBottom: 12 }}>
      <View style={{ flexDirection: 'row', gap: 2, height: 44 }}>
        {bars.map((w, i) => (
          <View key={i} style={{ width: w, backgroundColor: INK }} />
        ))}
      </View>
      <Text variant="label" color={SOFT} style={{ fontSize: 10, letterSpacing: 2 }}>
        {code}
      </Text>
    </View>
  );
}

/** The paper itself: ink outline, rounded top, scalloped bottom. `bg` is what's behind it (for the notches). */
export function Ticket({ bg, children, ref }: { bg: string; children: ReactNode; ref?: Ref<ReceiptRef> }) {
  return (
    // The wrapper is what gets captured: the page colour around the ticket fills the notches and teeth.
    <View ref={ref} collapsable={false} style={{ padding: 16, paddingBottom: 28, backgroundColor: bg, alignSelf: 'center' }}>
      <View style={{ width: W, backgroundColor: PAPER, borderColor: INK, borderTopWidth: LINE, borderLeftWidth: LINE, borderRightWidth: LINE, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
        {children}
        <Scallop />
      </View>
    </View>
  );
}

const Row = ({ brand, name, yearly, amount }: { brand: string; name: string; yearly?: boolean; amount: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
    <BrandIcon slug={brand} label={name} size={16} />
    <Text variant="detail" color={INK} style={{ fontSize: 13, flexShrink: 1 }} numberOfLines={1}>
      {name}
    </Text>
    {yearly && (
      <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999, backgroundColor: '#1E171214' }}>
        <Text variant="label" color={SOFT} style={{ fontSize: 10 }}>
          yearly
        </Text>
      </View>
    )}
    {/* Dotted leader, like a till roll. */}
    <View style={{ flex: 1, borderBottomWidth: 1.5, borderStyle: 'dotted', borderColor: '#1E171240', marginTop: 6 }} />
    <Text variant="label" color={INK} style={{ fontSize: 13, fontVariant: ['tabular-nums'] }}>
      {amount}
    </Text>
  </View>
);

const perMonth = (s: Subscription) => (s.cycle === 'monthly' ? s.amount : s.cycle === 'yearly' ? s.amount / 12 : (s.amount * 52) / 12);

/** Every subscription as a till receipt, biggest first, with the monthly total. */
export function SummaryReceipt({ subs, who, month, bg, ref }: { subs: Subscription[]; who: string; month: string; bg: string; ref?: Ref<ReceiptRef> }) {
  const sorted = [...subs].sort((a, b) => perMonth(b) - perMonth(a));
  const total = subs.reduce((n, s) => n + perMonth(s), 0);
  return (
    <Ticket ref={ref} bg={bg}>
      <View style={{ alignItems: 'center', gap: 4, paddingTop: 22, paddingBottom: 14, paddingHorizontal: 22 }}>
        <Image source={MARK} style={{ width: 48, height: 48, borderRadius: 12 }} accessibilityLabel="subtrack" />
        <Text variant="heading" color={INK} style={{ fontSize: 20 }}>
          subtrack
        </Text>
        <Text variant="detail" color={SOFT} style={{ fontSize: 12 }}>
          {who} · {month}
        </Text>
        <Text variant="label" color={FAINT} style={{ fontSize: 10, letterSpacing: 0.4 }}>
          Printed {printed()}
        </Text>
      </View>
      <Perforation bg={bg} />
      <View style={{ gap: 7, paddingHorizontal: 22, paddingTop: 8, paddingBottom: 10 }}>
        {/* Says once what the figures are, so the rows can stay bare numbers. */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 2 }}>
          <Text variant="label" color={FAINT} style={{ fontSize: 10, letterSpacing: 0.8 }}>
            PLAN
          </Text>
          <Text variant="label" color={FAINT} style={{ fontSize: 10, letterSpacing: 0.8 }}>
            {`${shownAs().prefix.trim()} A MONTH`}
          </Text>
        </View>
        {sorted.map((s) => (
          <Row key={s.id} brand={s.brand} name={s.name} yearly={s.cycle === 'yearly'} amount={money(perMonth(s))} />
        ))}
      </View>
      <Perforation bg={bg} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 22, paddingTop: 6 }}>
        <Text variant="name" color={INK} style={{ fontSize: 13, letterSpacing: 1 }}>
          TOTAL / MONTH
        </Text>
        <Text variant="heading" color={INK} style={{ fontSize: 24 }}>
          {cedi(total)}
        </Text>
      </View>
      <Text variant="detail" color={SOFT} style={{ fontSize: 11, textAlign: 'center', paddingTop: 4 }}>
        {cedi(total * 12)} a year · {subs.length} subscriptions
      </Text>
      <Barcode code={`ST-${month.slice(0, 3).toUpperCase()}-${Math.round(total)}`} />
    </Ticket>
  );
}

const Field = ({ label, value, end }: { label: string; value: string; end?: boolean }) => (
  <View style={{ gap: 2, alignItems: end ? 'flex-end' : 'flex-start' }}>
    <Text variant="label" color={SOFT} style={{ fontSize: 10, letterSpacing: 0.8 }}>
      {label.toUpperCase()}
    </Text>
    <Text variant="name" color={INK} style={{ fontSize: 15 }}>
      {value}
    </Text>
  </View>
);

const per = { weekly: 'wk', monthly: 'mo', yearly: 'yr' } as const;
const short = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/** One subscription as a ticket: what it costs, when it charges next, where from. */
export function SubReceipt({ sub, since, paid, bg, ref }: { sub: Subscription; since: string; paid: number; bg: string; ref?: Ref<ReceiptRef> }) {
  return (
    <Ticket ref={ref} bg={bg}>
      <View style={{ alignItems: 'center', gap: 6, paddingTop: 22, paddingBottom: 14, paddingHorizontal: 22 }}>
        <BrandIcon slug={sub.brand} label={sub.name} size={52} outline={INK} />
        <Text variant="heading" color={INK} style={{ fontSize: 22 }}>
          {sub.name}
        </Text>
        <Text variant="detail" color={SOFT} style={{ fontSize: 12 }}>
          {sub.cycle[0].toUpperCase() + sub.cycle.slice(1)}
        </Text>
        <Text variant="label" color={FAINT} style={{ fontSize: 10, letterSpacing: 0.4 }}>
          Printed {printed()}
        </Text>
      </View>
      <Perforation bg={bg} />
      <View style={{ gap: 12, paddingHorizontal: 22, paddingTop: 8, paddingBottom: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Field label="Amount" value={`${cedi(sub.amount)} / ${per[sub.cycle]}`} />
          <Field label="Next charge" value={short(sub.nextCharge)} end />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Field label="Tracking since" value={since} />
          <Field label="Paid so far" value={cedi(paid)} end />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, backgroundColor: '#1E17120D' }}>
          <BrandIcon slug={sub.source} size={28} />
          <Text variant="name" color={INK} style={{ fontSize: 13 }}>
            {sub.sourceLabel}
          </Text>
        </View>
      </View>
      <Perforation bg={bg} />
      {/* Where it's from: the coin and the name, small, above the barcode. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingTop: 6 }}>
        <Image source={MARK} style={{ width: 16, height: 16, borderRadius: 4 }} />
        <Text variant="name" color={INK} style={{ fontSize: 12 }}>
          subtrack
        </Text>
      </View>
      <Barcode code={`ST-${sub.brand.toUpperCase().slice(0, 8)}-${sub.nextCharge.slice(8)}${sub.nextCharge.slice(5, 7)}`} />
    </Ticket>
  );
}
