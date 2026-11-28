import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { FloatCard, MascotStage, StageBack, StageResult } from '@/components/mascot-stage';
import { QuietLink } from '@/components/onboarding';
import { connectGmail } from '@/data/gmail';
import { markConnected, nextAfter } from '@/data/onboarding';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

/**
 * MO05b Gmail didn't connect: the sad mascot with the Gmail account floating above it, tagged "Not connected",
 * one line of why, then "Try again" or carry on without it. Same family as Rescan (M25).
 */
export default function GmailFailed() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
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
    <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top + 4, paddingHorizontal: space.gutter, gap: 8 }}>
      <StageBack onPress={() => goBack('/onboarding/gmail')} />
      <MascotStage state="sad" top={100}>
        <FloatCard
          lead={
            <View style={{ width: 36, height: 36, borderRadius: radius.tile, borderCurve: 'continuous', backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
              <Icon ios="envelope" android="mail" size={20} color={c.ink} />
            </View>
          }
          name="Gmail"
          line="Google account"
          tag={{ text: 'Not connected', bg: c.dangerSoft, fg: c.danger }}
          at={{ left: 8, right: 8, top: 28 }}
          width="auto"
          rotate="-3deg"
          label="Gmail, not connected"
        />
      </MascotStage>
      <StageResult title="Gmail didn’t connect" line="Google closed before it finished." />

      <View style={{ position: 'absolute', left: space.gutter, right: space.gutter, bottom: insets.bottom + 16, gap: 8, alignItems: 'center' }}>
        <View style={{ alignSelf: 'stretch' }}>
          <Button label={busy ? 'Connecting…' : 'Try again'} onPress={retry} disabled={busy} />
        </View>
        <QuietLink label="Skip Gmail" onPress={() => router.replace(nextAfter('gmail'))} />
      </View>
    </View>
  );
}
