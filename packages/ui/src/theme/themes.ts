import { palette } from './tokens'

export interface ColorTheme {
  bg: string
  surface: string
  surfaceMuted: string
  border: string
  borderStrong: string

  text: string
  textMuted: string
  textSubtle: string
  textInverse: string

  brand: string
  brandMuted: string
  brandText: string

  money: string
  moneyMuted: string
  moneyText: string

  success: string
  successMuted: string
  successText: string

  danger: string
  dangerMuted: string
  dangerText: string

  warning: string
  warningMuted: string
  warningText: string

  overlay: string

  tabBg: string
  tabBorder: string
  tabActive: string
  tabInactive: string

  disabledBg: string
  disabledText: string
}

export const lightColors: ColorTheme = {
  bg: palette.slate50,
  surface: palette.white,
  surfaceMuted: palette.slate100,
  border: palette.slate200,
  borderStrong: palette.slate300,

  text: palette.slate900,
  textMuted: palette.slate500,
  textSubtle: palette.slate400,
  textInverse: palette.white,

  brand: palette.brand400, // #54A6FF
  brandMuted: palette.brand100,
  brandText: palette.brand700,

  money: palette.gold400,
  moneyMuted: palette.gold100,
  moneyText: palette.gold900,

  success: palette.green600,
  successMuted: palette.green50,
  successText: palette.green700,

  danger: palette.red600,
  dangerMuted: palette.red50,
  dangerText: palette.red700,

  warning: palette.amber500,
  warningMuted: palette.amber50,
  warningText: palette.amber600,

  overlay: 'rgba(15, 23, 42, 0.5)',

  tabBg: palette.white,
  tabBorder: palette.slate200,
  tabActive: palette.brand400,
  tabInactive: palette.slate400,

  disabledBg: palette.slate100,
  disabledText: palette.slate400,
}

export const darkColors: ColorTheme = {
  bg: palette.slate950,
  surface: palette.slate900,
  surfaceMuted: palette.slate800,
  border: palette.slate800,
  borderStrong: palette.slate700,

  text: palette.slate50,
  textMuted: palette.slate400,
  textSubtle: palette.slate500,
  textInverse: palette.slate900,

  brand: palette.brand400, // #54A6FF
  brandMuted: 'rgba(84, 166, 255, 0.2)',
  brandText: palette.brand200,

  money: palette.gold400,
  moneyMuted: 'rgba(250, 204, 21, 0.15)',
  moneyText: palette.gold100,

  success: palette.green500,
  successMuted: 'rgba(34, 197, 94, 0.15)',
  successText: palette.green50,

  danger: palette.red500,
  dangerMuted: 'rgba(239, 68, 68, 0.15)',
  dangerText: palette.red50,

  warning: palette.amber500,
  warningMuted: 'rgba(245, 158, 11, 0.15)',
  warningText: palette.amber50,

  overlay: 'rgba(2, 6, 23, 0.75)',

  tabBg: palette.slate900,
  tabBorder: palette.slate800,
  tabActive: palette.brand400,
  tabInactive: palette.slate500,

  disabledBg: palette.slate900,
  disabledText: palette.slate600,
}
