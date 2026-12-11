import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { connectGmail } from '@/data/gmail';
import { markConnected, nextAfter } from '@/data/onboarding';
import { goBack } from '@/navigation/go-back';
import { Envelope } from '@/features/onboarding/art';
import { Pop } from '@/features/onboarding/motion';
import { OnbScreen } from '@/features/onboarding/screen';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';

const BADGE_MS = 250;

/** G07 Gmail didn't connect: the envelope with a red cross popping onto it, then "Try again" or carry on without it. */
export default function GmailFailed() {
  const { c } = useTheme();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    // The buzz lands with the cross.
    const t = setTimeout(haptic.error, BADGE_MS);
    return () => clearTimeout(t);
  }, []);
  const retry = async () => {
    if (busy) return;
    setBusy(true);
    const r = await connectGmail();
    setBusy(false);
    if (typeof r !== 'object') return;
    markConnected('gmail');
    router.replace(nextAfter('gmail'));
  };

  return (
    <OnbScreen
      tone="wash"
      back
      onBack={() => goBack('/onboarding/gmail')}
      stageLabel="Gmail didn't connect"
      stage={
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Envelope color={c.aText3}>
            <Pop delay={BADGE_MS} from={{ scale: 0.4 }} style={{ position: 'absolute', right: -24, top: -24 }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, borderWidth: 4, borderColor: c.aRaised, backgroundColor: c.aDanger, alignItems: 'center', justifyContent: 'center' }}>
                <Icon ios="xmark" android="close" size={22} color={c.aOnInk} />
              </View>
            </Pop>
          </Envelope>
        </View>
      }
      title="Gmail didn't connect"
      primary={{ label: busy ? 'Connecting…' : 'Try again', onPress: retry, disabled: busy }}
      secondary={{ label: 'Skip', onPress: () => router.replace(nextAfter('gmail')) }}
    />
  );
}
