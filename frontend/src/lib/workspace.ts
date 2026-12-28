import {
  orderStatuses,
  type Order,
  type OrderFilters,
  type OrderStatus,
} from '@/lib/contracts'

export const viewStorageKey = 'orderflow.views.v1'
export const tableStorageKey = 'orderflow.table.v1'
export const optionalColumns = [
  'id',
  'amount',
  'currency',
  'status',
  'created',
  'updated',
] as const
export type OptionalColumn = (typeof optionalColumns)[number]
export type TableSettings = {
  columns: OptionalColumn[]
  density: 'compact' | 'comfortable'
  group: 'none' | 'status' | 'currency'
}
export const defaultTableSettings: TableSettings = {
  columns: ['id', 'amount', 'status', 'created'],
  density: 'comfortable',
  group: 'none',
}
export type ViewFilters = Omit<Required<OrderFilters>, 'page'>
export type SavedView = {
  id: string
  name: string
  favorite: boolean
  filters: ViewFilters
}
export const defaultView: ViewFilters = {
  pageSize: 10,
  search: '',
  status: '',
  sort: 'newest',
  currency: '',
  createdFrom: '',
  createdTo: '',
}

export function dateIsValid(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000'))
    return false
  const date = new Date(value + 'T00:00:00Z')
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  )
}
export function filterErrors(
  filters: Pick<ViewFilters, 'currency' | 'createdFrom' | 'createdTo'>,
) {
  return {
    currency: Boolean(filters.currency && !/^[A-Z]{3}$/.test(filters.currency)),
    createdFrom: Boolean(
      filters.createdFrom && !dateIsValid(filters.createdFrom),
    ),
    createdTo: Boolean(
      filters.createdTo &&
      (!dateIsValid(filters.createdTo) ||
        (filters.createdFrom && filters.createdTo < filters.createdFrom)),
    ),
  }
}
export function readOrderFilters(
  parameters: URLSearchParams,
): Required<OrderFilters> {
  const page = Number(parameters.get('page'))
  const pageSize = Number(parameters.get('pageSize'))
  const status = parameters.get('status') ?? ''
  return {
    ...defaultView,
    page: Number.isInteger(page) && page >= 1 && page <= 1_000_000 ? page : 1,
    pageSize:
      Number.isInteger(pageSize) && pageSize >= 1 && pageSize <= 100
        ? pageSize
        : 10,
    search: parameters.get('search') ?? '',
    status: orderStatuses.includes(status as OrderStatus)
      ? (status as OrderStatus)
      : '',
    sort: parameters.get('sort') === 'oldest' ? 'oldest' : 'newest',
    currency: (parameters.get('currency') ?? '').toUpperCase(),
    createdFrom: parameters.get('createdFrom') ?? '',
    createdTo: parameters.get('createdTo') ?? '',
  }
}
export function viewFilters(filters: OrderFilters): ViewFilters {
  return {
    pageSize: filters.pageSize,
    search: filters.search,
    status: filters.status,
    sort: filters.sort,
    currency: filters.currency ?? '',
    createdFrom: filters.createdFrom ?? '',
    createdTo: filters.createdTo ?? '',
  }
}
export function viewParameters(filters: ViewFilters) {
  const result = new URLSearchParams()
  for (const key of Object.keys(defaultView) as (keyof ViewFilters)[]) {
    if (filters[key] !== defaultView[key] && filters[key] !== '')
      result.set(key, String(filters[key]))
  }
  return result
}
function isViewFilters(value: unknown): value is ViewFilters {
  if (!value || typeof value !== 'object') return false
  const v = value as Partial<ViewFilters>
  return (
    Number.isInteger(v.pageSize) &&
    v.pageSize! >= 1 &&
    v.pageSize! <= 100 &&
    typeof v.search === 'string' &&
    v.search.length <= 200 &&
    (v.status === '' || orderStatuses.includes(v.status as OrderStatus)) &&
    (v.sort === 'newest' || v.sort === 'oldest') &&
    typeof v.currency === 'string' &&
    typeof v.createdFrom === 'string' &&
    typeof v.createdTo === 'string' &&
    !Object.values(filterErrors(v as ViewFilters)).some(Boolean)
  )
}
export function readViews(): SavedView[] {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(viewStorageKey) ?? '[]',
    )
    if (!Array.isArray(parsed)) return []
    const ids = new Set<string>()
    return parsed
      .filter((v): v is SavedView => {
        if (
          !v ||
          typeof v !== 'object' ||
          typeof v.id !== 'string' ||
          ids.has(v.id) ||
          typeof v.name !== 'string' ||
          !v.name.trim() ||
          v.name.length > 60 ||
          typeof v.favorite !== 'boolean' ||
          !isViewFilters(v.filters)
        )
          return false
        ids.add(v.id)
        return true
      })
      .slice(0, 25)
  } catch {
    return []
  }
}
export function readTableSettings(): TableSettings {
  try {
    const v: unknown = JSON.parse(
      localStorage.getItem(tableStorageKey) ?? 'null',
    )
    if (!v || typeof v !== 'object') return { ...defaultTableSettings }
    const s = v as Partial<TableSettings>
    return {
      columns: Array.isArray(s.columns)
        ? optionalColumns.filter((column) => s.columns!.includes(column))
        : [...defaultTableSettings.columns],
      density: s.density === 'compact' ? 'compact' : 'comfortable',
      group: s.group === 'status' || s.group === 'currency' ? s.group : 'none',
    }
  } catch {
    return { ...defaultTableSettings }
  }
}
export function writeLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
export function numberedPages(current: number, total: number) {
  return [...new Set([1, current - 1, current, current + 1, total])]
    .filter((page) => page >= 1 && page <= total)
    .sort((a, b) => a - b)
}

// Quote every cell and neutralize formula prefixes, including whitespace/control-character bypasses.
export function csvCell(value: string) {
  const first = Array.from(value).find(
    (character) =>
      character.charCodeAt(0) > 32 &&
      !/[\s\u200B-\u200D\uFEFF]/u.test(character),
  )
  const safe =
    (first !== undefined && '=+-@'.includes(first)) || /^[\t\r\n]/.test(value)
      ? "'" + value
      : value
  return '"' + safe.replaceAll('"', '""') + '"'
}
export function ordersCsv(
  orders: readonly Order[],
  headings: readonly string[],
) {
  return (
    '\uFEFF' +
    [
      headings,
      ...orders.map((o) => [
        o.id,
        o.customerName,
        o.totalAmount,
        o.currency,
        o.status,
        o.createdAtUtc,
        o.updatedAtUtc ?? '',
      ]),
    ]
      .map((row) => row.map(csvCell).join(','))
      .join('\r\n') +
    '\r\n'
  )
}
export function downloadOrdersCsv(content: string) {
  const url = URL.createObjectURL(
    new Blob([content], { type: 'text/csv;charset=utf-8' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = 'orderflow-selected-orders.csv'
  const revoke = URL.revokeObjectURL.bind(URL)
  try {
    document.body.append(link)
    link.click()
  } finally {
    link.remove()
    window.setTimeout(() => revoke(url), 1000)
  }
}

export async function copyOrderIds(text: string) {
  let timer: number | undefined
  try {
    if (!navigator.clipboard?.writeText)
      throw new Error('Clipboard unavailable')
    await Promise.race([
      navigator.clipboard.writeText(text),
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(
          () => reject(new Error('Clipboard permission timeout')),
          1500,
        )
      }),
    ])
  } catch {
    // Some embedded browsers leave clipboard permission pending. The user-initiated
    // selection fallback either copies synchronously or reports failure to the caller.
    const focused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    const field = document.createElement('textarea')
    field.value = text
    field.readOnly = true
    field.tabIndex = -1
    field.setAttribute('aria-hidden', 'true')
    field.style.cssText =
      'position:fixed;left:0;top:0;opacity:0;pointer-events:none'
    try {
      document.body.append(field)
      field.select()
      if (!document.execCommand('copy'))
        throw new Error('Clipboard unavailable')
    } finally {
      field.remove()
      focused?.focus({ preventScroll: true })
    }
  } finally {
    window.clearTimeout(timer)
  }
}
