import { createContext, useContext } from 'react'

const ShellInsetContext = createContext(false)

export const ShellInsetProvider = ShellInsetContext.Provider

export function useShellInset(): boolean {
  return useContext(ShellInsetContext)
}
