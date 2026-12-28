import {
  orderStatuses,
  type CreateOrderInput,
  type Order,
  type OrderFilters,
  type PagedOrders,
} from '@/lib/contracts'

const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')

export interface Readiness {
  status: 'Healthy' | 'Degraded' | 'Unhealthy'
  checks: Record<string, string>
}

const healthStatuses = ['Healthy', 'Degraded', 'Unhealthy']

export async function getReadiness(signal?: AbortSignal): Promise<Readiness> {
  const response = await fetch(`${baseUrl}/health/ready`, {
    headers: { Accept: 'application/json' },
    ...(signal ? { signal } : {}),
  })
  if (!response.ok) {
    throw new Error('The API or one of its dependencies is unavailable.')
  }
  const body: unknown = await response.json()
  if (
    typeof body !== 'object' ||
    body === null ||
    !('status' in body) ||
    typeof body.status !== 'string' ||
    !healthStatuses.includes(body.status) ||
    !('checks' in body) ||
    typeof body.checks !== 'object' ||
    body.checks === null ||
    Array.isArray(body.checks) ||
    !Object.values(body.checks).every(
      (value) => typeof value === 'string' && healthStatuses.includes(value),
    )
  ) {
    throw new Error('The API returned an unexpected health response.')
  }
  return body as Readiness
}

export class ApiError extends Error {
  readonly status: number
  readonly errors: Record<string, string[]>
  constructor(
    status: number,
    message: string,
    errors: Record<string, string[]> = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

async function request(path: string, init: RequestInit = {}): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: { Accept: 'application/json', ...init.headers },
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error
    throw new ApiError(
      0,
      'Unable to reach the API. Check your connection and try again.',
    )
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null)
    let message =
      response.status === 404
        ? 'The order could not be found.'
        : 'The request could not be completed. Please try again.'
    const errors: Record<string, string[]> = {}
    if (typeof body === 'object' && body !== null) {
      if ('title' in body && typeof body.title === 'string')
        message = body.title
      if (
        'errors' in body &&
        typeof body.errors === 'object' &&
        body.errors !== null
      ) {
        for (const [field, messages] of Object.entries(body.errors)) {
          if (
            Array.isArray(messages) &&
            messages.every((value) => typeof value === 'string')
          )
            errors[field] = messages
        }
      }
    }
    throw new ApiError(response.status, message, errors)
  }
  try {
    return await response.json()
  } catch {
    throw new ApiError(502, 'The API returned an unexpected response.')
  }
}

function isUtcTimestamp(value: unknown): value is string {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,7})?Z$/.test(value)
  )
    return false
  const date = new Date(value)
  // Date.parse alone also accepts normalized impossible dates such as February 30.
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 19) === value.slice(0, 19)
  )
}

function isOrder(value: unknown): value is Order {
  if (typeof value !== 'object' || value === null) return false
  const order = value as Partial<Order>
  return (
    typeof order.id === 'string' &&
    typeof order.customerName === 'string' &&
    typeof order.totalAmount === 'string' &&
    /^\d+(\.\d{1,2})?$/.test(order.totalAmount) &&
    typeof order.currency === 'string' &&
    /^[A-Z]{3}$/.test(order.currency) &&
    orderStatuses.includes(order.status as (typeof orderStatuses)[number]) &&
    isUtcTimestamp(order.createdAtUtc) &&
    (order.updatedAtUtc === null || isUtcTimestamp(order.updatedAtUtc))
  )
}

export async function getOrders(
  filters: OrderFilters,
  signal?: AbortSignal,
): Promise<PagedOrders> {
  const query = new URLSearchParams({
    page: String(filters.page),
    pageSize: String(filters.pageSize),
    sort: filters.sort,
  })
  if (filters.search.trim()) query.set('search', filters.search.trim())
  if (filters.status) query.set('status', filters.status)
  if (filters.currency) query.set('currency', filters.currency)
  if (filters.createdFrom) query.set('createdFrom', filters.createdFrom)
  if (filters.createdTo) query.set('createdTo', filters.createdTo)
  const body = await request(`/api/orders?${query}`, signal ? { signal } : {})
  if (typeof body !== 'object' || body === null)
    throw new ApiError(502, 'The API returned an unexpected orders response.')
  const page = body as Partial<PagedOrders>
  if (
    !Array.isArray(page.items) ||
    !page.items.every(isOrder) ||
    !['page', 'pageSize', 'totalCount', 'totalPages'].every((key) =>
      Number.isInteger(Reflect.get(page, key)),
    ) ||
    typeof page.hasNextPage !== 'boolean' ||
    typeof page.hasPreviousPage !== 'boolean'
  )
    throw new ApiError(502, 'The API returned an unexpected orders response.')
  return page as PagedOrders
}

export async function getOrder(
  id: string,
  signal?: AbortSignal,
): Promise<Order> {
  const body = await request(
    `/api/orders/${encodeURIComponent(id)}`,
    signal ? { signal } : {},
  )
  if (!isOrder(body))
    throw new ApiError(502, 'The API returned an unexpected order response.')
  return body
}

export async function createOrder(
  input: CreateOrderInput,
  signal?: AbortSignal,
): Promise<Order> {
  const body = await request('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    ...(signal ? { signal } : {}),
  })
  if (!isOrder(body))
    throw new ApiError(502, 'The API returned an unexpected order response.')
  return body
}
