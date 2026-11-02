// Mood A · Tactile & Playful — mirrors the "A · Design System" board in design/subtrack.pen.

export const palette = {
  light: {
    paper: '#FFF4E0',
    paper2: '#FBE7C6',
    surface: '#FFFFFF',
    ink: '#1E1712',
    inkSoft: '#6B5E52',
    inkFaint: '#1E171240',
    line: '#1E1712',
    shadow: '#1E1712',
    solid: '#1E1712',
    tomatoSoft: '#FFE1D9',
    mintSoft: '#DDF7EA',
    tint1: '#FFF1BF',
    tint2: '#FFE380',
    tint3: '#FFD23F',
  },
  dark: {
    paper: '#121214',
    paper2: '#26262B',
    surface: '#1C1C1F',
    ink: '#F5F5F2',
    inkSoft: '#C2C2CA',
    inkFaint: '#F5F5F240',
    line: '#3A3A40',
    shadow: '#000000',
    solid: '#0B0B0D',
    tomatoSoft: '#3A1F1F',
    mintSoft: '#15302A',
    tint1: '#2E2A1C',
    tint2: '#4A3F18',
    tint3: '#7A6414',
  },
} as const;

// Accents are the same in both modes.
export const accent = {
  sun: '#FFD23F',
  tomato: '#FF5A36',
  mint: '#3DDC97',
  grape: '#8B5CF6',
  sky: '#5BC0EB',
  bubble: '#FF9EC7',
  onAccent: '#1E1712',
  lineOnAccent: '#1E1712',
} as const;

export const fonts = {
  display: 'Nunito_900Black',
  body: 'DMSans_500Medium',
  bodySemi: 'DMSans_600SemiBold',
  bodyStrong: 'DMSans_800ExtraBold',
} as const;

export const radius = { sm: 14, md: 20, lg: 26, pill: 999 } as const;
export const border = { width: 2, soft: 1.5 } as const;
export const space = { gutter: 20, section: 24, item: 12 } as const;

// Phone-first layouts stop growing here and centre on tablets and wide web windows.
export const layout = { maxWidth: 560 } as const;

// One hard shadow offset across the app; press drops the element onto it.
export const elevation = { offset: 4 } as const;

export const motion = {
  press: 120,
  release: 160,
  fast: 150,
  base: 200,
  move: 240,
  surface: 360,
  easing: {
    out: [0.23, 1, 0.32, 1],
    inOut: [0.77, 0, 0.175, 1],
    drawer: [0.32, 0.72, 0, 1],
    pop: [0.34, 1.56, 0.64, 1],
  },
} as const;

export type Mode = keyof typeof palette;
export type Palette = (typeof palette)[Mode];
