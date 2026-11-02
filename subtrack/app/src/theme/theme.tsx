import { createContext, use, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { setPrefs, usePrefs, type ThemePref } from '@/data/prefs';

import { accent, palette, type Mode, type Palette } from './tokens';

export type { ThemePref };

/** Settings → Theme. Saved on the device by the prefs store. */
export const setThemePref = (theme: ThemePref) => setPrefs({ theme });

type Theme = { mode: Mode; pref: ThemePref; c: Palette & typeof accent };

const ThemeContext = createContext<Theme>({ mode: 'light', pref: 'system', c: { ...palette.light, ...accent } });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const p = usePrefs((s) => s.theme);
  const mode: Mode = p === 'system' ? (system === 'dark' ? 'dark' : 'light') : p;
  return <ThemeContext value={{ mode, pref: p, c: { ...palette[mode], ...accent } }}>{children}</ThemeContext>;
}

export function useTheme() {
  return use(ThemeContext);
}
