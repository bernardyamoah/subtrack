import { getSettings, subscribeSettings } from '@/data/settings';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { widgetsDirectory } from 'expo-widgets';
import { useEffect } from 'react';

import { brandImages, type BrandSlug } from '@/data/brand-images';
import { usePrefs } from '@/data/prefs';
import { reminderFor, useData } from '@/data/store';
import { useSpending } from '@/data/spending';
import { cedi, cediShort, monthlyEquivalent } from '@/domain/money';
import { linkPlanPayments } from '@/domain/month-feed';
import { monthLeftSnapshot } from '@/domain/month-left';
import { safeToSpend } from '@/domain/safe';
import { counted } from '@/domain/spending';
import { planReminders } from '@/domain/reminder-plan';
import { weekdayDate } from '@/domain/today';
import { getToday, useTodayStore } from '@/data/today';
import NextCharge from '@/widgets/next-charge';
import { MonthLeftMediumWidget, MonthLeftSmallWidget } from '@/widgets/month-left';
import ThisMonth from '@/widgets/this-month';

const CHANNEL = 'reminders';

// Reminders show as a banner even with the app open: they're the reason the app exists.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});


/**
 * The widgets read pre-formatted strings; amounts follow the hide-amounts setting via cedi().
 * Android widgets can't schedule their own updates (timelines are iOS-only) and only change when
 * the app runs, so they show the charge date, never a countdown like "in 2 days" that would go stale.
 */
let widgetRun = 0;
async function updateWidgets() {
  // Logo copies are awaited: a run that a newer one overtook drops its now-stale snapshots.
  const run = ++widgetRun;
  const subs = useData.getState().subscriptions;
  const today = getToday();
  const upcoming = subs.filter((s) => s.nextCharge >= today).sort((a, b) => a.nextCharge.localeCompare(b.nextCharge));
  const next = upcoming[0];
  const rows = upcoming.slice(0, 3);
  const [nextLogo, ...rowLogos] = await Promise.all([next ? widgetLogo(next.brand) : undefined, ...rows.map((s) => widgetLogo(s.brand))]);
  if (run !== widgetRun) return;
  // Android can't take `undefined`: a plan without a logo (one you named yourself) leaves the key out.
  NextCharge.updateSnapshot(next ? { name: next.name, amount: cedi(next.amount), when: weekdayDate(next.nextCharge), ...(nextLogo ? { logo: nextLogo } : {}) } : { name: null });
  ThisMonth.updateSnapshot({
    total: cedi(subs.reduce((n, s) => n + monthlyEquivalent(s), 0)),
    count: subs.length ? `${subs.length} subscription${subs.length > 1 ? 's' : ''}` : 'Nothing tracked',
    upcoming: rows.map((s, i) => ({ day: weekdayDate(s.nextCharge).replace(/ \w+$/, ''), name: s.name, amount: cediShort(s.amount), ...(rowLogos[i] ? { logo: rowLogos[i] } : {}) })),
  });
  // Left this month: Safe today as useSafe() works it out (accounts left out aren't counted; no payday, no figure).
  const { balances, leftOut = [], expenses } = useSpending.getState();
  const payday = getSettings().payday;
  const out = new Set(leftOut);
  const safe = payday ? safeToSpend({ balances: balances.filter((b) => !out.has(b.source)), subs, payday, today, expenses: counted(expenses), raw: expenses }) : null;
  // The widget's ring agrees with Home's: a plan paid early (a linked payment) isn't left to pay.
  const { tomorrow, ...left } = monthLeftSnapshot(subs, today, safe, linkPlanPayments(counted(expenses), subs, today));
  const tomorrowLogo = tomorrow && (await widgetLogo(tomorrow.brand));
  if (run !== widgetRun) return;
  const monthLeft = { ...left, ...(tomorrow ? { tomorrow: { name: tomorrow.name, amount: tomorrow.amount, ...(tomorrowLogo ? { logo: tomorrowLogo } : {}) } } : {}) };
  MonthLeftSmallWidget.updateSnapshot(monthLeft);
  MonthLeftMediumWidget.updateSnapshot(monthLeft);
}

/**
 * The widget runtime can only read files, not bundled assets, so a brand's artwork is copied
 * into expo-widgets' folder once and passed as a file URI. undefined = no artwork (or the copy
 * failed): the widget shows the plan's initial instead, never a broken image.
 */
async function widgetLogo(slug: string) {
  if (!(slug in brandImages)) return undefined;
  try {
    const target = new File(widgetsDirectory, `brand-${slug}.png`);
    if (!target.exists) {
      const asset = await Asset.fromModule(brandImages[slug as BrandSlug]).downloadAsync();
      if (!asset.localUri) return undefined;
      new File(asset.localUri).copy(target);
    }
    return target.uri;
  } catch {
    return undefined;
  }
}

/** Clears and re-plans every reminder. Cheap: one per tracked plan, at most two. */
async function scheduleReminders() {
  if ((await Notifications.getPermissionsAsync()).status !== 'granted') return;
  const { subscriptions, reminders } = useData.getState();
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const r of planReminders(subscriptions, (id) => reminderFor(reminders, id), new Date(), cedi, getSettings().trials)) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.key,
      content: { title: r.title, body: r.body, data: { url: `/sub/${r.subId}` } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    });
  }
}

export function startPhoneSync() {
  // eslint-disable-next-line import/namespace -- Android-only export; ESLint resolves the web build
  Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Charge reminders', description: 'A nudge before a subscription charges', importance: Notifications.AndroidImportance.HIGH, lightColor: '#FFD23F' });
  let timer: ReturnType<typeof setTimeout> | undefined;
  let widgetTimer: ReturnType<typeof setTimeout> | undefined;
  // Saves often come in bursts (a scan adds many plans at once), so wait for them to settle.
  const sync = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      updateWidgets();
      scheduleReminders();
    }, 400);
  };
  // Spending only moves Safe today: the widgets, not the reminders.
  const syncWidgets = () => {
    clearTimeout(widgetTimer);
    widgetTimer = setTimeout(updateWidgets, 400);
  };
  sync();
  const offData = useData.subscribe(sync);
  const offPrefs = usePrefs.subscribe((p, prev) => p.hideAmounts !== prev.hideAmounts && sync());
  const offDay = useTodayStore.subscribe(sync); // a new day: the next charge may have moved on
  const offMoney = subscribeSettings((s, prev) => (s.showIn !== prev.showIn || s.trials !== prev.trials || s.payday !== prev.payday) && sync()); // cedis ↔ dollars, trial reminders, Safe today
  const offSpending = useSpending.subscribe(syncWidgets); // balances and today's spending move Safe today
  return () => {
    clearTimeout(timer);
    clearTimeout(widgetTimer);
    offData();
    offMoney();
    offSpending();
    offPrefs();
    offDay();
  };
}

export async function askForReminders() {
  const current = await Notifications.getPermissionsAsync();
  const granted = current.status === 'granted' || (current.canAskAgain && (await Notifications.requestPermissionsAsync()).status === 'granted');
  if (granted) scheduleReminders();
  return granted;
}

export function useReminderTaps() {
  const last = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = last?.notification.request.content.data?.url;
    if (typeof url === 'string' && last?.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
      router.push(url as never);
      Notifications.clearLastNotificationResponse();
    }
  }, [last]);
}
