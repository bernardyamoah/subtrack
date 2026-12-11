import { AppStack, transition } from '@/navigation/app-stack';
import { useTheme } from '@/theme/theme';
import { palette } from '@/theme/tokens';

export default function NewLayout() {
  const { c } = useTheme();
  return (
    <AppStack screenOptions={transition('push', c.aCanvas) as never}>
      {/* The camera stays dark in both themes, like every camera app. */}
      <AppStack.Screen name="scan" options={transition('fade', palette.dark.aCanvas) as never} />
    </AppStack>
  );
}
