export const colors = {
  background: '#F7F7F4',
  surface: '#FFFFFF',
  surfaceMuted: '#EFEFEA',
  text: '#151A17',
  textMuted: '#68706B',
  border: '#DDDED7',
  primary: '#155C42',
  primaryText: '#FFFFFF',
  primarySoft: '#E2F0E8',
  accent: '#F4B740',
  danger: '#B42318',
  dangerSoft: '#FDECEA',
  mapPin: '#155C42',
} as const

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  pill: 999,
} as const

export const type = {
  title: { fontSize: 30, fontWeight: '700' as const, color: colors.text, letterSpacing: -0.6 },
  heading: { fontSize: 22, fontWeight: '700' as const, color: colors.text, letterSpacing: -0.3 },
  body: { fontSize: 16, color: colors.text },
  small: { fontSize: 13, color: colors.textMuted },
  label: {
    fontSize: 12,
    fontWeight: '700' as const,
    color: colors.textMuted,
    letterSpacing: 0.6,
    textTransform: 'uppercase' as const,
  },
} as const
