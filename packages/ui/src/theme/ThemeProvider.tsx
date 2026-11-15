import React, { createContext, useContext, useMemo } from 'react'
import { useColorScheme } from 'react-native'
import {
  useFonts,
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  Outfit_800ExtraBold,
} from '@expo-google-fonts/outfit'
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
  fontsLoaded: boolean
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
  const [fontsLoaded] = useFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
    Outfit_800ExtraBold,
  })

  const systemScheme = useColorScheme()
  const isDark = preference === 'system' ? systemScheme === 'dark' : preference === 'dark'
  const colors = isDark ? darkColors : lightColors

  const hostProps = useMemo(
    () => ({
      colorScheme: isDark ? ('dark' as const) : ('light' as const),
      seedColor: palette.brand400,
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
      fontsLoaded,
      hostProps,
    }),
    [colors, isDark, preference, fontsLoaded, hostProps],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    return {
      colors: lightColors,
      isDark: false,
      preference: 'system',
      space,
      radius,
      type,
      shadow,
      fontsLoaded: true,
      hostProps: { colorScheme: 'light', seedColor: palette.brand400 },
    }
  }
  return ctx
}

export function useStyles<T>(factory: (theme: ThemeContextValue) => T): T {
  const theme = useTheme()
  return useMemo(() => factory(theme), [theme, factory])
}
