import React, { createContext, useContext, useMemo } from 'react'
import { useColorScheme } from 'react-native'
import { darkColors, lightColors, type ColorTheme } from './themes'
import { palette, radius, shadow, space, type } from './tokens'

export type SchemePreference = 'system' | 'light' | 'dark'

interface ThemeContextValue {
  colors: ColorTheme
  isDark: boolean
  preference: SchemePreference
  space: typeof space
  radius: typeof radius
  type: typeof type
  shadow: typeof shadow
  hostProps: {
    colorScheme: 'light' | 'dark'
    seedColor: string
  }
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export interface ThemeProviderProps {
  children: React.ReactNode
  preference?: SchemePreference
}

export function ThemeProvider({ children, preference = 'system' }: ThemeProviderProps) {
  const systemScheme = useColorScheme()
  const isDark = preference === 'system' ? systemScheme === 'dark' : preference === 'dark'
  const colors = isDark ? darkColors : lightColors

  const hostProps = useMemo(
    () => ({
      colorScheme: isDark ? ('dark' as const) : ('light' as const),
      seedColor: palette.indigo600,
    }),
    [isDark],
  )

  const value = useMemo(
    () => ({
      colors,
      isDark,
      preference,
      space,
      radius,
      type,
      shadow,
      hostProps,
    }),
    [colors, isDark, preference, hostProps],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    // Default fallback if rendered without provider (e.g. testing)
    return {
      colors: lightColors,
      isDark: false,
      preference: 'system',
      space,
      radius,
      type,
      shadow,
      hostProps: { colorScheme: 'light', seedColor: palette.indigo600 },
    }
  }
  return ctx
}

export function useStyles<T>(factory: (theme: ThemeContextValue) => T): T {
  const theme = useTheme()
  return useMemo(() => factory(theme), [theme, factory])
}
