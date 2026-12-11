import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import GH from 'country-flag-icons/string/3x2/GH';
import NG from 'country-flag-icons/string/3x2/NG';
import KE from 'country-flag-icons/string/3x2/KE';
import TZ from 'country-flag-icons/string/3x2/TZ';
import UG from 'country-flag-icons/string/3x2/UG';
import RW from 'country-flag-icons/string/3x2/RW';
import ZM from 'country-flag-icons/string/3x2/ZM';
import CM from 'country-flag-icons/string/3x2/CM';
import CG from 'country-flag-icons/string/3x2/CG';
import BF from 'country-flag-icons/string/3x2/BF';
import TG from 'country-flag-icons/string/3x2/TG';
import GN from 'country-flag-icons/string/3x2/GN';
import GB from 'country-flag-icons/string/3x2/GB';
import US from 'country-flag-icons/string/3x2/US';
import FR from 'country-flag-icons/string/3x2/FR';
import DE from 'country-flag-icons/string/3x2/DE';
import IE from 'country-flag-icons/string/3x2/IE';
import NL from 'country-flag-icons/string/3x2/NL';
import BE from 'country-flag-icons/string/3x2/BE';
import ES from 'country-flag-icons/string/3x2/ES';
import IT from 'country-flag-icons/string/3x2/IT';
import CI from 'country-flag-icons/string/3x2/CI';
import SN from 'country-flag-icons/string/3x2/SN';
import ZA from 'country-flag-icons/string/3x2/ZA';
import CA from 'country-flag-icons/string/3x2/CA';
import AU from 'country-flag-icons/string/3x2/AU';
import IN from 'country-flag-icons/string/3x2/IN';
import EU from 'country-flag-icons/string/3x2/EU';

import { useTheme } from '@/theme/theme';

// Real flags (country-flag-icons, MIT, 3x2 SVG strings), only the ones the app lists, so the rest stay out of the
// bundle. Add a country to COUNTRIES and its import here.
const FLAGS: Record<string, string> = { GH, NG, KE, TZ, UG, RW, ZM, CM, CG, BF, TG, GN, GB, US, FR, DE, IE, NL, BE, ES, IT, CI, SN, ZA, CA, AU, IN, EU };

/**
 * A country's flag: a 3:2 rect with 4pt corners (`size` tall, default 20) in rows, or a `round` circle crop (`size`
 * across) in chips. A hairline inside the edge so white flags hold on white. No flag for the code: nothing.
 */
export function Flag({ code, size = 20, round }: { code: string; size?: number; round?: boolean }) {
  const { c } = useTheme();
  const xml = FLAGS[code];
  if (!xml) return null;
  const w = round ? size : Math.round(size * 1.4);
  const r = round ? size / 2 : 4;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: w, height: size, borderRadius: r, borderCurve: 'continuous', overflow: 'hidden' }}>
      <SvgXml xml={xml} width={w} height={size} preserveAspectRatio="xMidYMid slice" />
      <View pointerEvents="none" style={{ position: 'absolute', inset: 0, borderRadius: r, borderCurve: 'continuous', borderWidth: 1, borderColor: c.logoLine }} />
    </View>
  );
}
