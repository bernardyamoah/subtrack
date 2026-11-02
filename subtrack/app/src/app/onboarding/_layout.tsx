import { AppStack, transition } from '@/navigation/app-stack';
import { useTheme } from '@/theme/theme';

export default function OnboardingLayout() {
  const { c } = useTheme();
  return <AppStack screenOptions={transition('push', c.paper) as never} />;
}
