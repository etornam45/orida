import { Toaster as SonnerToaster, toast } from 'sonner-native'
import { colors, fonts, radius } from './theme'

export { toast }

/** App-wide toast host. Mount once in the root layout. */
export function Toaster() {
  return (
    <SonnerToaster
      position="top-center"
      theme="light"
      richColors
      swipeToDismissDirection="up"
      toastOptions={{
        style: {
          borderRadius: radius,
          backgroundColor: colors.paper,
          borderWidth: 1,
          borderColor: colors.hairline,
        },
        titleStyle: {
          fontFamily: fonts.medium,
          color: colors.ink,
          fontSize: 15,
        },
        descriptionStyle: {
          fontFamily: fonts.regular,
          color: colors.muted,
          fontSize: 13,
        },
        success: {
          backgroundColor: colors.primarySoft,
          borderColor: colors.primary,
        },
        error: {
          backgroundColor: colors.dangerSoft,
          borderColor: colors.danger,
        },
        info: {
          backgroundColor: colors.white,
          borderColor: colors.hairline,
        },
      }}
    />
  )
}
