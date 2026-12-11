// First: taps that land before navigation is ready wait instead of crashing.
import '@/navigation/early-taps';
import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold } from '@expo-google-fonts/geist';
import { GeistMono_400Regular, GeistMono_500Medium, GeistMono_600SemiBold } from '@expo-google-fonts/geist-mono';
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
import { startUpdateWatch } from '@/data/ota';
import { Toaster } from '@/components/toast';
import { AppStack, transition } from '@/navigation/app-stack';
import { SHEETS } from '@/navigation/sheets';
import { setThemeColor } from '@/navigation/web-shell';
import { ThemeProvider, useTheme } from '@/theme/theme';

SplashScreen.preventAutoHideAsync();
// The native splash and the first in-app frame are the same picture (BRIEF.md › O), so nothing fades between them.
SplashScreen.setOptions({ duration: 0 });

/** Follows the theme: every screen, Home included, is on a light or dark canvas. Its own component so theme changes re-render only this. */
function ThemedStatusBar() {
  const { mode } = useTheme();
  return <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />;
}

function Navigator() {
  const { c } = useTheme();
  // Cedis ↔ dollars changes every figure: redraw every screen once (a rare switch).
  const { showIn } = useSettings();
  useEffect(() => setThemeColor(c.canvas), [c.canvas]);
  // Widgets and charge reminders follow the saved data; a tapped reminder opens its subscription.
  useEffect(() => startDayWatch(), []);
  useEffect(() => startPhoneSync(), []);
  useEffect(() => startLiveSync(), []);
  useEffect(() => startUpdateWatch(), []);
  useReminderTaps();
  return (
    <>
      <ThemedStatusBar />
      <AppStack key={showIn} screenOptions={transition('push', c.canvas) as never}>
        <AppStack.Screen name="(tabs)" />
        <AppStack.Screen name="sub/[id]" />
        <AppStack.Screen name="cancelled/[id]" options={{ ...transition('fade', c.canvas), gestureEnabled: false } as never} />
        <AppStack.Screen name="review" options={transition('modal', c.canvas) as never} />
        <AppStack.Screen name="spend/log" options={transition('modal', c.canvas) as never} />
        <AppStack.Screen name="spend/sort" options={transition('modal', c.canvas) as never} />
        {/* Quick, focused edits open as bottom sheets over the page they came from. */}
        {SHEETS.map((name) => (
          <AppStack.Screen key={name} name={name} options={transition('sheet', c.canvas) as never} />
        ))}
      </AppStack>
    </>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
    GeistMono_400Regular,
    GeistMono_500Medium,
    GeistMono_600SemiBold,
  });

  if (!loaded) return null;

  return (
    // Hidden once the first screen is laid out, so the native splash hands straight to its in-app twin
    // (Welcome's mark on first run, Home after) with no blank frame between.
    <GestureHandlerRootView style={{ flex: 1 }} onLayout={() => SplashScreen.hide()}>
      <ThemeProvider>
        <Navigator />
        <Toaster />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
