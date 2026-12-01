export const colors = {
  paper: '#F6F5F2',
  ink: '#141414',
  muted: '#5C5A56',
  inactive: '#6e6e6e',
  hairline: '#E4E1DB',
  danger: '#8C2F2F',
  dangerSoft: '#F7E6E6',
  primary: '#0077A8',
  primaryDark: '#005F86',
  primarySoft: '#E3F1F7',
  white: '#FFFFFF',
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
export const borderWidth = 1
export const iconSize = 24
export const emptyIconSize = 48

export const type = {
  display: { fontSize: 28, lineHeight: 32, fontWeight: '500' },
  title: { fontSize: 20, lineHeight: 24, fontWeight: '400' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  caption: { fontSize: 13, lineHeight: 16, fontWeight: '400' },
} as const

export type TypeVariant = keyof typeof type
export type Tone = 'ink' | 'muted' | 'danger' | 'paper' | 'primary'
