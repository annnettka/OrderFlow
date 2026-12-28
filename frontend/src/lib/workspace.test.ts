import { describe, expect, it, vi } from 'vitest'
import {
  csvCell,
  copyOrderIds,
  dateIsValid,
  defaultView,
  filterErrors,
  numberedPages,
  ordersCsv,
  readOrderFilters,
  readTableSettings,
  readViews,
  tableStorageKey,
  viewFilters,
  viewParameters,
  viewStorageKey,
  writeLocal,
} from '@/lib/workspace'

describe('workspace query and browser preferences', () => {
  it('round-trips global filters and sorting without carrying pagination into saved views', () => {
    const filters = readOrderFilters(
      new URLSearchParams(
        'page=4&pageSize=2&search=Ada&status=Completed&currency=eur&createdFrom=2026-02-01&createdTo=2026-02-28&sort=oldest',
      ),
    )
    expect(filters).toMatchObject({
      page: 4,
      pageSize: 2,
      currency: 'EUR',
      status: 'Completed',
      createdFrom: '2026-02-01',
      createdTo: '2026-02-28',
    })
    const params = viewParameters(viewFilters(filters))
    expect(params.has('page')).toBe(false)
    expect(readOrderFilters(params)).toEqual({ ...filters, page: 1 })
    expect(viewParameters(defaultView).toString()).toBe('')
  })
  it('uses safe pagination defaults and validates inclusive calendar ranges', () => {
    expect(
      readOrderFilters(
        new URLSearchParams('page=Infinity&pageSize=101&status=Unknown'),
      ),
    ).toMatchObject({ page: 1, pageSize: 10, status: '' })
    expect(dateIsValid('2026-02-30')).toBe(false)
    expect(dateIsValid('2024-02-29')).toBe(true)
    expect(dateIsValid('0000-01-01')).toBe(false)
    expect(
      filterErrors({
        currency: 'E1R',
        createdFrom: '2026-12-02',
        createdTo: '2026-12-01',
      }),
    ).toMatchObject({ currency: true, createdTo: true })
    expect(
      filterErrors({
        currency: 'EUR',
        createdFrom: '2026-12-02',
        createdTo: '2026-12-02',
      }),
    ).toEqual({ currency: false, createdFrom: false, createdTo: false })
  })
  it('builds bounded numbered pages with first/last access', () => {
    expect(numberedPages(50, 100)).toEqual([1, 49, 50, 51, 100])
    expect(numberedPages(1, 1)).toEqual([1])
    expect(numberedPages(1, 0)).toEqual([])
  })
  it('rejects malformed saved views and preserves valid personal data', () => {
    const view = {
      id: 'personal',
      name: 'EUR pending',
      favorite: true,
      filters: { ...defaultView, currency: 'EUR', status: 'Pending' },
    }
    localStorage.setItem(
      viewStorageKey,
      JSON.stringify([
        view,
        view,
        {
          ...view,
          id: 'bad',
          filters: { ...defaultView, createdTo: '2026-02-30' },
        },
        { id: 'fake', name: '', filters: defaultView },
      ]),
    )
    expect(readViews()).toEqual([view])
    localStorage.setItem(viewStorageKey, 'not-json')
    expect(readViews()).toEqual([])
  })
  it('validates stored column, density and grouping choices', () => {
    localStorage.setItem(
      tableStorageKey,
      JSON.stringify({
        columns: ['status', 'unknown', 'status'],
        density: 'compact',
        group: 'currency',
      }),
    )
    expect(readTableSettings()).toEqual({
      columns: ['status'],
      density: 'compact',
      group: 'currency',
    })
  })
  it('reports failed storage writes instead of pretending to persist', () => {
    const storage = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('quota')
      })
    expect(writeLocal(viewStorageKey, [])).toBe(false)
    storage.mockRestore()
  })
})

describe('safe exact CSV export', () => {
  it.each([
    '=HYPERLINK("https://example.invalid")',
    '+1+1',
    '-1+1',
    '@SUM(A1)',
    ' \t=1+1',
    '\r=1+1',
    '\n@SUM(A1)',
    '\u0000=1+1',
    '\u200B=1+1',
    '\tCustomer',
  ])('neutralizes spreadsheet formula/control prefixes: %s', (value) => {
    expect(csvCell(value)).toBe('"\'' + value.replaceAll('"', '""') + '"')
  })
  it('quotes commas, quotes, line breaks and Unicode while retaining exact decimal strings', () => {
    const csv = ordersCsv(
      [
        {
          id: 'test',
          customerName: '=1+1, "Клієнт"\nParis',
          totalAmount: '9007199254740993.01',
          currency: 'EUR',
          status: 'Pending',
          createdAtUtc: '2026-12-01T12:00:00.1234567Z',
          updatedAtUtc: null,
        },
      ],
      ['ID', 'Customer', 'Amount', 'Currency', 'Status', 'Created', 'Updated'],
    )
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('"\'=1+1, ""Клієнт""\nParis"')
    expect(csv).toContain(
      '"9007199254740993.01","EUR","Pending","2026-12-01T12:00:00.1234567Z",""',
    )
    expect(csv.endsWith('\r\n')).toBe(true)
  })
})

it('bounds a pending clipboard permission request and cleans up the selection fallback', async () => {
  vi.useFakeTimers()
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: () => new Promise(() => {}) },
  })
  const command = vi.fn().mockReturnValue(true)
  const clearTimer = vi.spyOn(window, 'clearTimeout')
  Object.defineProperty(document, 'execCommand', {
    configurable: true,
    value: command,
  })
  const button = document.createElement('button')
  document.body.append(button)
  button.focus()
  try {
    const copy = copyOrderIds('id-one\nid-two')
    await vi.advanceTimersByTimeAsync(1500)
    await copy
    expect(command).toHaveBeenCalledWith('copy')
    expect(document.querySelector('textarea')).not.toBeInTheDocument()
    expect(button).toHaveFocus()
    expect(clearTimer).toHaveBeenCalledOnce()
  } finally {
    button.remove()
    Reflect.deleteProperty(document, 'execCommand')
    clearTimer.mockRestore()
    if (original) Object.defineProperty(navigator, 'clipboard', original)
    else Reflect.deleteProperty(navigator, 'clipboard')
    vi.useRealTimers()
  }
})
