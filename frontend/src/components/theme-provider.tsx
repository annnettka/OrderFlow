import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react'

import {
  ThemeContext,
  savedTheme,
  themeStorageKey,
  type ThemeMode,
} from '@/lib/theme'

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(savedTheme)
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
  )
  const [persistent, setPersistent] = useState(true)
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const changed = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    media.addEventListener('change', changed)
    return () => media.removeEventListener('change', changed)
  }, [])
  const resolved = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = resolved
    document.documentElement.dataset.themeMode = mode
    document.documentElement.style.colorScheme = resolved
  }, [mode, resolved])
  const change = useCallback((value: ThemeMode) => {
    setMode(value)
    try {
      localStorage.setItem(themeStorageKey, value)
      setPersistent(true)
    } catch {
      setPersistent(false)
    }
  }, [])
  return (
    <ThemeContext value={{ mode, resolved, persistent, change }}>
      {children}
    </ThemeContext>
  )
}
