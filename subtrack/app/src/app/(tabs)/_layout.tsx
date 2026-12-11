import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/components/tab-bar';
import { isOnboarded } from '@/data/onboarding';
// Tabs are peers, not a hierarchy, and get switched dozens of times a session: they switch
// instantly, with only the bar's active colour moving. Pushed pages are what slide.

export default function TabsLayout() {
  // First run goes through onboarding (splash → welcome → setup → scan).
  if (!isOnboarded()) return <Redirect href="/onboarding" />;

  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, animation: 'none' }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="calendar" />
      <Tabs.Screen name="insights" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
