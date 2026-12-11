// Ink card system. Rules and the full table live in app/DESIGN.md; the Pencil frames are "K… · Ink" in design/subtrack.pen.
//

const light = {
  canvas: '#F2F2F0',
  surface: '#FFFFFF',
  fill: '#E9E9E6',
  hairline: '#E4E4E1',
  ink: '#111113',
  inkSoft: '#68686D',
  inkFaint: '#A1A1A6',
  hero: '#151517',
  heroLine: '#15151700',
  heroInk: '#F5F5F2',
  heroSoft: '#A1A1A6',
  heroFill: '#26262A',
  // The receipt printer's screen and paper slot (BRIEF.md › P): a step darker than `hero`.
  mouth: '#0A0A0B',
  heroDanger: '#FF7A7E',
  danger: '#C3373B',
  dangerSoft: '#FCE8E8',
  success: '#1C7C4C',
  successSoft: '#E2F4EA',
  logoLine: '#1111131F',
  floatShadow: '0 8px 24px rgba(17,17,19,0.08)',
  // Onboarding only (BRIEF.md › O): the grey cards behind the ink card, nearest first, and the text on them.
  stack1: '#8F8F8E',
  stack2: '#B5B5B3',
  stack3: '#CFCFCD',
  stack4: '#E0E0DD',
  onStackNear: '#111113',
  onStackFar: '#111113',
  // Mesh behind onboarding and the mascot screens, over `canvas`.
  meshHi: '#FCFCFB',
  meshLo: '#ECECE9',
  meshSun: '#F6EBC2',
  // Aave (DESIGN.md top block; Pencil "App · Aave"): Home and the tab bar so far. Other screens keep the keys above.
  aCanvas: '#FFFFFF',
  aSurface: '#F6F7F4',
  aRaised: '#FFFFFF',
  aHairline: '#ECEBE8',
  aBorder: '#BCBBBB',
  aText: '#221D1D',
  aText2: '#636161',
  aText3: '#858387',
  aInk: '#0F0F10',
  aOnInk: '#FFFFFF',
  aFill: '#EEEFEA',
  aViolet: '#998EFF',
  aOnViolet: '#0F0F10',
  aVioletSoft: '#ECE6FF',
  aVioletText: '#5B4CE0',
  aBand: '#221D1D',
  aBandFill: '#332D2D',
  aBandText: '#FFFFFF',
  aBandText2: '#BCBBBB',
  aDanger: '#C9372C',
  aDangerSoft: '#FCEBEA',
  aSuccess: '#1E8A55',
};

const dark: typeof light = {
  canvas: '#0E0E10',
  surface: '#18181B',
  fill: '#232327',
  hairline: '#27272B',
  ink: '#F5F5F2',
  inkSoft: '#A1A1A6',
  inkFaint: '#6E6E73',
  hero: '#1F1F23',
  heroLine: '#2E2E33',
  heroInk: '#F5F5F2',
  heroSoft: '#A1A1A6',
  heroFill: '#2C2C31',
  mouth: '#050506',
  heroDanger: '#FF7A7E',
  danger: '#FF6369',
  dangerSoft: '#3A1C1E',
  success: '#4CC38A',
  successSoft: '#15291F',
  logoLine: '#FFFFFF2E',
  floatShadow: 'none',
  stack1: '#B0B0AE',
  stack2: '#8A8A88',
  stack3: '#4F4F4F',
  stack4: '#2C2C30',
  onStackNear: '#111113',
  onStackFar: '#F5F5F2',
  meshHi: '#1D1D22',
  meshLo: '#08080A',
  meshSun: '#2E2816',
  aCanvas: '#0F0F10',
  aSurface: '#1B1818',
  aRaised: '#221D1D',
  aHairline: '#2A2525',
  aBorder: '#3D3737',
  aText: '#FFFFFF',
  aText2: '#BCBBBB',
  aText3: '#858387',
  aInk: '#FFFFFF',
  aOnInk: '#0F0F10',
  aFill: '#2A2525',
  aViolet: '#998EFF',
  aOnViolet: '#0F0F10',
  aVioletSoft: '#2B2648',
  aVioletText: '#B9B1FF',
  aBand: '#1B1818',
  aBandFill: '#332D2D',
  aBandText: '#FFFFFF',
  aBandText2: '#BCBBBB',
  aDanger: '#FF7A72',
  aDangerSoft: '#3A1F1E',
  aSuccess: '#4CC38A',
};

export const palette = {
  light,
  dark,
} as const;

// Accents are the same in both modes. Yellow is the only accent: the +, one attention chip per ink card, progress
// fills, today.
export const accent = {
  sun: '#FFD23F',
  onSun: '#111113',
  onAccent: '#111113',
} as const;

export const fonts = {
  regular: 'Geist_400Regular',
  body: 'Geist_500Medium',
  bodySemi: 'Geist_600SemiBold',
  bodyStrong: 'Geist_600SemiBold',
  display: 'Geist_600SemiBold',
  bold: 'Geist_700Bold',
  monoRegular: 'GeistMono_400Regular',
  mono: 'GeistMono_500Medium',
  monoStrong: 'GeistMono_600SemiBold',
} as const;

// card: the ink card on the mobile layout (DESIGN.md › Mobile layout); tile: a 44 px glyph tile.
export const radius = { sm: 10, tile: 12, md: 14, lg: 20, xl: 24, card: 28, pill: 999 } as const;
export const border = { width: 1, soft: 1 } as const;
// Lists and cards sit 16 from the screen edge; titles and section headings 20 (gutter + 4) (DESIGN.md › Mobile layout).
export const space = { gutter: 16, section: 24, item: 12 } as const;

// Phone-first layouts stop growing here and centre on tablets and wide web windows.
export const layout = { maxWidth: 560 } as const;

/** Minimum touch target on Android. A 40 px control gets hitSlop to reach it. */
export const touch = { min: 48 } as const;

export const motion = {
  press: 120,
  release: 160,
  fast: 150,
  base: 200,
  move: 240,
  surface: 300,
  pressScale: 0.97,
  easing: {
    out: [0.23, 1, 0.32, 1],
    inOut: [0.77, 0, 0.175, 1],
    drawer: [0.32, 0.72, 0, 1],
    pop: [0.23, 1, 0.32, 1],
  },
} as const;

export type Mode = keyof typeof palette;
export type Palette = (typeof palette)[Mode];
