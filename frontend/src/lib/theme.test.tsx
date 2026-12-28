import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LazyMotion, domAnimation } from 'motion/react'
import { afterEach, expect, it, vi } from 'vitest'
import { savedTheme, themeStorageKey, useTheme } from '@/lib/theme'
import { ThemeProvider } from '@/components/theme-provider'
import { ThemeSelector } from '@/components/theme-selector'

afterEach(() => vi.restoreAllMocks())
function ThemeState() {
  const { mode, resolved } = useTheme()
  return <output>{mode + ':' + resolved}</output>
}
function renderTheme() {
  return render(
    <ThemeProvider>
      <LazyMotion features={domAnimation}>
        <ThemeSelector />
        <ThemeState />
      </LazyMotion>
    </ThemeProvider>,
  )
}

it('defaults to dark and persists an accessible light selection across remounts', async () => {
  const first = renderTheme()
  expect(screen.getByText('dark:dark')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Appearance' }))
  await userEvent.click(screen.getByRole('menuitemradio', { name: 'Light' }))
  expect(document.documentElement).toHaveAttribute('data-theme', 'light')
  expect(localStorage.getItem(themeStorageKey)).toBe('light')
  first.unmount()
  renderTheme()
  expect(screen.getByText('light:light')).toBeInTheDocument()
})

it('follows live system changes in System mode and removes its listener on unmount', async () => {
  let changed: ((event: MediaQueryListEvent) => void) | undefined
  const remove = vi.fn()
  vi.spyOn(window, 'matchMedia').mockImplementation((media) => ({
    matches: true,
    media,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: (_type: string, listener: unknown) => {
      changed = listener as typeof changed
    },
    removeEventListener: remove,
    dispatchEvent: () => true,
  }))
  localStorage.setItem(themeStorageKey, 'system')
  const result = renderTheme()
  expect(screen.getByText('system:dark')).toBeInTheDocument()
  await act(async () => changed?.({ matches: false } as MediaQueryListEvent))
  expect(screen.getByText('system:light')).toBeInTheDocument()
  expect(document.documentElement.style.colorScheme).toBe('light')
  result.unmount()
  expect(remove).toHaveBeenCalledWith('change', expect.any(Function))
})

it('keeps explicit Dark independent of system changes and tolerates unavailable storage', async () => {
  const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('disabled')
  })
  expect(savedTheme()).toBe('dark')
  get.mockRestore()
  const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('disabled')
  })
  renderTheme()
  await userEvent.click(screen.getByRole('button', { name: 'Appearance' }))
  await userEvent.click(screen.getByRole('menuitemradio', { name: 'Light' }))
  expect(screen.getByText('light:light')).toBeInTheDocument()
  expect(
    screen.getByText(
      'Browser storage is unavailable. Changes may not survive a reload.',
    ),
  ).toHaveTextContent('Browser storage is unavailable')
  set.mockRestore()
})
