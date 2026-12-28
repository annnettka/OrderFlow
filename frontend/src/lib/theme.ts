import { createContext, useContext } from 'react'

export type ThemeMode = 'dark' | 'light' | 'system'
export const themeStorageKey = 'orderflow.theme'
export function savedTheme(): ThemeMode {
  try {
    const value = localStorage.getItem(themeStorageKey)
    return value === 'light' || value === 'system' ? value : 'dark'
  } catch {
    return 'dark'
  }
}
export const ThemeContext = createContext<{
  mode: ThemeMode
  resolved: 'dark' | 'light'
  persistent: boolean
  change: (mode: ThemeMode) => void
}>({ mode: 'dark', resolved: 'dark', persistent: true, change: () => {} })
export const useTheme = () => useContext(ThemeContext)
