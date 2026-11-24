import { useEffect } from 'react';
import { CardStyleInterpolators } from 'expo-router/js-stack';
import { Easing, View } from 'react-native';

import { MeshBackground, onboardingMesh, settleUnfold } from '@/components/mesh';
import { AppStack, transition } from '@/navigation/app-stack';
import { useTheme } from '@/theme/theme';
import { motion } from '@/theme/tokens';

const out = Easing.bezier(...motion.easing.out);
// Between steps the stack holds its place and the contents crossfade in 150 ms (BRIEF.md › O). The steps are
// transparent over one mesh drawn here, so only what changes moves.
const fadeSpec = { animation: 'timing' as const, config: { duration: motion.fast, easing: out } };
const steps =
  process.env.EXPO_OS === 'web'
    ? { ...transition('fade', 'transparent'), cardStyle: { backgroundColor: 'transparent' }, cardOverlayEnabled: false, cardStyleInterpolator: CardStyleInterpolators.forFadeFromCenter, transitionSpec: { open: fadeSpec, close: fadeSpec } }
    : { ...transition('fade', 'transparent'), animationDuration: motion.fast };

export default function OnboardingLayout() {
  const { c } = useTheme();
  // Children mount first: Welcome has claimed the unfold by now if it is playing; otherwise show the mesh.
  useEffect(() => settleUnfold(), []);
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <MeshBackground opacity={onboardingMesh} />
      <AppStack screenOptions={steps as never} />
    </View>
  );
}
