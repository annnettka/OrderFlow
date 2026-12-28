import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '@/App'
import i18n, {
  languages,
  languageStorageKey,
  localeResources,
  savedLanguage,
} from '@/lib/i18n'
import { formatMoney, formatDate } from '@/lib/format'

const order = {
  id: 'f7a89daf-03dc-4e86-9adc-230a7691c001',
  customerName: 'Ada Industries',
  totalAmount: '9007199254740993.01',
  currency: 'EUR',
  status: 'Pending',
  createdAtUtc: '2026-12-01T12:00:00Z',
  updatedAtUtc: null,
}
const clients: QueryClient[] = []
afterEach(() => {
  clients.forEach((client) => client.clear())
  clients.length = 0
})
function Location() {
  return (
    <output data-testid="location">
      {useLocation().pathname}
      {useLocation().search}
    </output>
  )
}
function renderApp(route = '/orders', failure = false) {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (input: string) =>
        new Response(
          JSON.stringify(
            input.includes('/health/')
              ? {
                  status: 'Healthy',
                  checks: { sqlserver: 'Healthy', rabbitmq: 'Healthy' },
                }
              : failure
                ? { title: 'Private backend detail' }
                : input.includes('/api/orders/')
                  ? order
                  : {
                      items: [order],
                      page: 1,
                      pageSize: 10,
                      totalCount: 1,
                      totalPages: 1,
                      hasPreviousPage: false,
                      hasNextPage: false,
                    },
          ),
          { status: failure && !input.includes('/health/') ? 500 : 200 },
        ),
    ),
  )
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  })
  clients.push(client)
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <App />
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
async function chooseLanguage(name: string) {
  await userEvent.click(screen.getByRole('button', { name: 'Language' }))
  await userEvent.click(screen.getByRole('menuitemradio', { name }))
}

describe('localization', () => {
  it.each([
    ['en', 'English', 'Orders', 'Pending'],
    ['uk', 'Українська', 'Замовлення', 'Очікує'],
    ['de', 'Deutsch', 'Bestellungen', 'Ausstehend'],
    ['pl', 'Polski', 'Zamówienia', 'Oczekujące'],
    ['es', 'Español', 'Pedidos', 'Pendiente'],
    ['fr', 'Français', 'Commandes', 'En attente'],
  ])(
    'switches navigation, headings, statuses and document language to %s',
    async (code, name, heading, status) => {
      renderApp()
      await screen.findByText('Ada Industries')
      await chooseLanguage(name!)
      expect(
        screen.getByRole('heading', { name: heading!, level: 1 }),
      ).toBeInTheDocument()
      expect(
        within(screen.getByRole('table', { name: heading! })).getByText(
          status!,
        ),
      ).toBeInTheDocument()
      expect(document.documentElement.lang).toBe(code)
      expect(localStorage.getItem(languageStorageKey)).toBe(code)
      expect(savedLanguage()).toBe(code)
      expect(screen.getByTestId('location')).toHaveTextContent('/orders')
    },
  )
  it('preserves active filters and backend enum values during language switching', async () => {
    renderApp('/orders?status=Pending&search=Ada&sort=oldest&pageSize=20')
    await screen.findByText('Ada Industries')
    await chooseLanguage('Deutsch')
    expect(screen.getByLabelText('Status')).toHaveValue('Pending')
    expect(screen.getByLabelText('Nach Kundenname suchen')).toHaveValue('Ada')
    expect(screen.getByLabelText('Sortieren nach')).toHaveValue('oldest')
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/orders?status=Pending&search=Ada&sort=oldest&pageSize=20',
    )
  })
  it('preserves form values, focuses invalid fields and immediately translates existing validation', async () => {
    renderApp('/orders/new')
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Create order' }))
    expect(screen.getByLabelText('Customer name')).toHaveFocus()
    await user.type(
      screen.getByLabelText('Total amount'),
      '9007199254740993.01',
    )
    await chooseLanguage('Українська')
    expect(screen.getByLabelText('Загальна сума')).toHaveValue(
      '9007199254740993.01',
    )
    const summary = screen.getByRole('alert', {
      name: 'Перевірте дані замовлення',
    })
    expect(summary).toHaveTextContent(
      'Введіть ім’я замовника від 1 до 200 символів.',
    )
    await user.click(
      screen.getByRole('button', { name: 'Створити замовлення' }),
    )
    expect(screen.getByLabelText('Ім’я замовника')).toHaveFocus()
    expect(screen.getByLabelText('Ім’я замовника')).toHaveAccessibleDescription(
      'Введіть ім’я замовника від 1 до 200 символів.',
    )
  })
  it('uses localized safe fallback messages for unknown server errors', async () => {
    renderApp('/orders', true)
    await screen.findByRole('alert')
    await chooseLanguage('Français')
    expect(screen.getByRole('alert')).toHaveTextContent(
      'La demande n’a pas pu aboutir. Veuillez réessayer.',
    )
    expect(screen.queryByText('Private backend detail')).not.toBeInTheDocument()
  })
  it('persists a supported preference and falls back from unknown or unavailable storage', () => {
    localStorage.setItem(languageStorageKey, 'pl')
    expect(savedLanguage()).toBe('pl')
    localStorage.setItem(languageStorageKey, 'unsupported')
    expect(savedLanguage()).toBe('en')
    const storage = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('disabled')
      })
    expect(savedLanguage()).toBe('en')
    storage.mockRestore()
  })
  it.each(languages.map((language) => language.code))(
    'has complete nonempty resources for %s',
    (code) => {
      const resource = localeResources[code]
      for (const [section, values] of Object.entries(localeResources.en)) {
        for (const key of Object.keys(values)) {
          const translated = Reflect.get(
            Reflect.get(resource, section),
            key,
          ) as unknown
          expect(typeof translated).toBe('string')
          expect(translated).not.toBe('')
        }
      }
    },
  )
  it.each([
    ['en', 1, '1 order'],
    ['en', 2, '2 orders'],
    ['uk', 2, '2 замовлення'],
    ['uk', 5, '5 замовлень'],
    ['pl', 3, '3 zamówienia'],
    ['pl', 12, '12 zamówień'],
    ['fr', 1, '1 commande'],
    ['es', 0, '0 pedidos'],
  ])('uses plural rules for %s and %s', (locale, count, expected) => {
    expect(
      i18n.getFixedT(String(locale))('common.count', { count: Number(count) }),
    ).toBe(expected)
  })
  it('formats exact decimal strings with locale-specific grouping, fractions and currency placement', () => {
    expect(i18n.getFixedT('de')('common.count', { count: 1234 })).toBe(
      '1.234 Bestellungen',
    )
    expect(
      i18n.getFixedT('en')('orders.showing', { from: 1, to: 1, count: 1 }),
    ).toBe('Showing 1–1 of 1 order')
    expect(formatMoney(order.totalAmount, 'EUR', 'de')).toBe(
      '9.007.199.254.740.993,01 €',
    )
    expect(formatMoney(order.totalAmount, 'USD', 'en')).toBe(
      '$9,007,199,254,740,993.01',
    )
    expect(formatMoney('0.01', 'EUR', 'fr')).toBe('0,01 €')
    expect(formatMoney('9999999999999999.99', 'PLN', 'pl')).toBe(
      '9 999 999 999 999 999,99 zł',
    )
    expect(formatDate('2026-12-01T12:00:00Z', 'de')).toContain(
      '01.12.2026, 12:00',
    )
  })
  it('updates money and dates without remounting the order page', async () => {
    renderApp(`/orders/${order.id}`)
    await screen.findByText('€9,007,199,254,740,993.01')
    await act(async () => {
      await i18n.changeLanguage('de')
    })
    expect(
      screen.getByText(/9\.007\.199\.254\.740\.993,01\s€/),
    ).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(
      `/orders/${order.id}`,
    )
  })
})
