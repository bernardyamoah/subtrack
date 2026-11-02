import { AppStack, transition } from '@/navigation/app-stack';
import { useTheme } from '@/theme/theme';

export default function NewLayout() {
  const { c } = useTheme();
  return (
    <AppStack screenOptions={transition('push', c.paper) as never}>
      <AppStack.Screen name="scan" options={transition('fade', '#0E0D0C') as never} />
    </AppStack>
  );
}
