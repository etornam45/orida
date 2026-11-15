/**
 * Orida Design Tokens (React-free, usable in React Native & Vite web)
 * Palette: Harmattan indigo (brand) + Kente gold (money only)
 */

export const palette = {
  // Orida Blue Brand (#54A6FF)
  brand50: '#F0F7FF',
  brand100: '#E0F0FE',
  brand200: '#BAE0FD',
  brand300: '#7DC4FC',
  brand400: '#54A6FF',
  brand500: '#2687F5',
  brand600: '#1568D9',
  brand700: '#1152AE',
  brand800: '#13468E',
  brand900: '#153C73',

  // Kente Gold (Money & Prices only)
  gold50: '#FEFCE8',
  gold100: '#FEF9C3',
  gold200: '#FEF08A',
  gold400: '#FACC15',
  gold500: '#EAB308',
  gold600: '#CA8A04',
  gold900: '#713F12',

  // Cool Slate Neutrals
  slate50: '#F8FAFC',
  slate100: '#F1F5F9',
  slate200: '#E2E8F0',
  slate300: '#CBD5E1',
  slate400: '#94A3B8',
  slate500: '#64748B',
  slate600: '#475569',
  slate700: '#334155',
  slate800: '#1E293B',
  slate900: '#0F172A',
  slate950: '#020617',

  // Status (Green, Red, Orange)
  green50: '#F0FDF4',
  green500: '#22C55E',
  green600: '#16A34A',
  green700: '#15803D',

  red50: '#FEF2F2',
  red500: '#EF4444',
  red600: '#DC2626',
  red700: '#B91C1C',

  amber50: '#FFFBEB',
  amber500: '#F59E0B',
  amber600: '#D97706',

  white: '#FFFFFF',
  black: '#000000',
} as const

export const space = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  14: 56,
  16: 64,
} as const

export const radius = {
  none: 0,
  sm: 8,
  md: 12, // controls: 12
  lg: 16, // cards: 16
  xl: 20,
  sheet: 28, // sheets: 28
  full: 9999, // pills: full
} as const

export const hit = {
  minTouch: 48,
  ctaHeight: 56,
} as const

export const motion = {
  fast: 150,
  normal: 250,
  slow: 350,
} as const

export const fontFamily = {
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semiBold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
  extraBold: 'Outfit_800ExtraBold',
  display: 'Outfit_700Bold',
  body: 'Outfit_400Regular',
  bodyMedium: 'Outfit_500Medium',
  bodySemiBold: 'Outfit_600SemiBold',
  bodyBold: 'Outfit_700Bold',
} as const

export const type = {
  display: {
    fontFamily: fontFamily.extraBold,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800' as const,
    letterSpacing: -0.6,
  },
  title: {
    fontFamily: fontFamily.bold,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  heading: {
    fontFamily: fontFamily.bold,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  headline: {
    fontFamily: fontFamily.semiBold,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600' as const,
  },
  body: {
    fontFamily: fontFamily.regular,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
  },
  small: {
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400' as const,
  },
  caption: {
    fontFamily: fontFamily.semiBold,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600' as const,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.8,
  },
  button: {
    fontFamily: fontFamily.bold,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '700' as const,
  },
  price: {
    fontFamily: fontFamily.bold,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '700' as const,
    fontVariant: ['tabular-nums' as const],
  },
  priceXl: {
    fontFamily: fontFamily.extraBold,
    fontSize: 32,
    lineHeight: 36,
    fontWeight: '800' as const,
    fontVariant: ['tabular-nums' as const],
  },
  code: {
    fontFamily: fontFamily.bold,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '700' as const,
    letterSpacing: 6,
    fontVariant: ['tabular-nums' as const],
  },
} as const

export const shadow = {
  card: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  lifted: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
} as const
