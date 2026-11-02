// First: taps that land before navigation is ready wait instead of crashing.
import '@/navigation/early-taps';
import { DMSans_500Medium, DMSans_600SemiBold, DMSans_800ExtraBold } from '@expo-google-fonts/dm-sans';
import { Nunito_900Black } from '@expo-google-fonts/nunito';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import '@/data/privacy';
import { useSettings } from '@/data/settings';
import { startPhoneSync, useReminderTaps } from '@/data/phone-sync';
import { startLiveSync } from '@/data/live-sync';
import { startDayWatch } from '@/data/today';
import { Toaster } from '@/components/toast';
import { AppStack, transition } from '@/navigation/app-stack';
import { setThemeColor } from '@/navigation/web-shell';
import { ThemeProvider, useTheme } from '@/theme/theme';

SplashScreen.preventAutoHideAsync();

function Navigator() {
  const { c, mode } = useTheme();
  // Cedis ↔ dollars changes every figure: redraw every screen once (a rare switch).
  const { showIn } = useSettings();
  useEffect(() => setThemeColor(c.paper), [c.paper]);
  // Widgets and charge reminders follow the saved data; a tapped reminder opens its subscription.
  useEffect(() => startDayWatch(), []);
  useEffect(() => startPhoneSync(), []);
  useEffect(() => startLiveSync(), []);
  useReminderTaps();
  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <AppStack key={showIn} screenOptions={transition('push', c.paper) as never}>
        <AppStack.Screen name="(tabs)" />
        <AppStack.Screen name="sub/[id]" />
        <AppStack.Screen name="cancelled/[id]" options={{ ...transition('fade', c.paper), gestureEnabled: false } as never} />
        <AppStack.Screen name="review" options={transition('modal', c.paper) as never} />
        <AppStack.Screen name="spend/log" options={transition('modal', c.paper) as never} />
        <AppStack.Screen name="spend/sort" options={transition('modal', c.paper) as never} />
        {/* Quick, focused edits open as bottom sheets over the page they came from. */}
        {['add', 'reminder/[id]', 'settings/reminder', 'settings/currency'].map((name) => (
          <AppStack.Screen key={name} name={name} options={transition('sheet', c.paper) as never} />
        ))}
      </AppStack>
    </>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({ Nunito_900Black, DMSans_500Medium, DMSans_600SemiBold, DMSans_800ExtraBold });

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <Navigator />
        <Toaster />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
