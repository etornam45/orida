export const colors = {
  paper: '#ffffff',
  ink: '#141414',
  muted: '#5C5A56',
  inactive: '#6e6e6e',
  hairline: '#E4E1DB',
  danger: '#8C2F2F',
  dangerSoft: '#F7E6E6',
  dangerHairline: '#E6C2C2',
  primary: '#34B36B',
  primaryDark: '#005C29',
  primarySoft: '#E3F5EA',
  white: '#F1F1F1',
} as const

export const space = {
  4: 4,
  8: 8,
  16: 16,
  24: 24,
  32: 32,
  48: 48,
} as const

export type Space = keyof typeof space

export const inset = space[24]
export const controlHeight = space[48]
export const rowHeight = 56
export const radius = 8
export const borderWidth = 2
export const iconSize = 24
export const emptyIconSize = 48

export const fonts = {
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semibold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
} as const

export function fontForWeight(weight?: string | number): string {
  const value = typeof weight === 'number' ? String(weight) : weight
  switch (value) {
    case '700':
    case '800':
    case '900':
    case 'bold':
      return fonts.bold
    case '600':
      return fonts.semibold
    case '500':
      return fonts.medium
    default:
      return fonts.regular
  }
}

export const type = {
  display: { fontSize: 28, lineHeight: 32, fontWeight: '500' },
  title: { fontSize: 20, lineHeight: 24, fontWeight: '400' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  caption: { fontSize: 13, lineHeight: 16, fontWeight: '400' },
} as const

export type TypeVariant = keyof typeof type
export type Tone = 'ink' | 'muted' | 'danger' | 'paper' | 'primary'
