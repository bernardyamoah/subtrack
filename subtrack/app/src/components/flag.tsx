import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
// Square flags from country-flag-icons (MIT), as SVG strings: real flags, never emoji (DESIGN.md › M44).
import { AU, BE, BF, CA, CG, CI, CM, DE, ES, FR, GB, GH, GN, IE, IN, IT, KE, NG, NL, RW, SN, TG, TZ, UG, US, ZA, ZM } from 'country-flag-icons/string/1x1';

import { useTheme } from '@/theme/theme';

const FLAGS: Record<string, string> = { AU, BE, BF, CA, CG, CI, CM, DE, ES, FR, GB, GH, GN, IE, IN, IT, KE, NG, NL, RW, SN, TG, TZ, UG, US, ZA, ZM };

/** A country's flag in a circle (36 by default) with the 1 px logo line, as on M44 Country. A globe-grey disc when we have none. */
export function Flag({ code, size = 36 }: { code: string; size?: number }) {
  const { c } = useTheme();
  const xml = FLAGS[code.toUpperCase()];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: c.fill }}>
      {xml ? <SvgXml xml={xml} width={size} height={size} /> : null}
      <View pointerEvents="none" style={{ position: 'absolute', inset: 0, borderRadius: size / 2, borderWidth: 1, borderColor: c.logoLine }} />
    </View>
  );
}
