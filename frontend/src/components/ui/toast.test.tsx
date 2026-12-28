import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/ui/toast'
import { useToast } from '@/lib/toast'
import i18n from '@/lib/i18n'

const message = 'Order created successfully.'

function Trigger() {
  const notify = useToast()
  return <button onClick={() => notify(message)}>Notify</button>
}

function renderToast() {
  return render(
    <ToastProvider>
      <Trigger />
    </ToastProvider>,
  )
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('toast notifications', () => {
  it('translates a visible notification without resetting its lifetime', async () => {
    renderToast()
    fireEvent.click(screen.getByRole('button', { name: 'Notify' }))
    act(() => vi.advanceTimersByTime(5000))
    await act(async () => {
      await i18n.changeLanguage('fr')
    })
    expect(screen.getByRole('status')).toHaveTextContent(
      'Commande créée avec succès.',
    )
    expect(
      screen.getByRole('button', { name: 'Fermer la notification' }),
    ).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })
  it('gives each identical notification a fresh six-second lifetime', () => {
    renderToast()
    fireEvent.click(screen.getByRole('button', { name: 'Notify' }))
    act(() => vi.advanceTimersByTime(5000))
    fireEvent.click(screen.getByRole('button', { name: 'Notify' }))
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.getByText(message)).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(4999))
    expect(screen.getByText(message)).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(1))
    expect(screen.queryByText(message)).not.toBeInTheDocument()
  })

  it('inserts new content into a persistent atomic live region for repeated messages', () => {
    renderToast()
    const liveRegion = screen.getByRole('status')
    expect(liveRegion).toBeEmptyDOMElement()
    expect(liveRegion).toHaveAttribute('aria-live', 'polite')
    expect(liveRegion).toHaveAttribute('aria-atomic', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Notify' }))
    const first = within(liveRegion).getByText(message)
    fireEvent.click(screen.getByRole('button', { name: 'Notify' }))
    expect(first).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toBe(liveRegion)
    expect(within(liveRegion).getByText(message)).toBeInTheDocument()
  })

  it('supports manual dismissal and clears pending timers on unmount', () => {
    const { unmount } = renderToast()
    fireEvent.click(screen.getByRole('button', { name: 'Notify' }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Dismiss notification' }),
    )
    expect(screen.queryByText(message)).not.toBeInTheDocument()
    expect(vi.getTimerCount()).toBe(0)
    fireEvent.click(screen.getByRole('button', { name: 'Notify' }))
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
