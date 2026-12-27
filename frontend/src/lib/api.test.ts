import { describe, expect, it, vi } from 'vitest'
import { createOrder, getOrder, getOrders, getReadiness } from '@/lib/api'

const order = {
  id: 'f7a89daf-03dc-4e86-9adc-230a7691c001',
  customerName: 'Ada',
  totalAmount: '12.50',
  currency: 'USD',
  status: 'Pending',
  createdAtUtc: '2026-12-01T12:00:00.1234567Z',
  updatedAtUtc: null,
}

function respond(body: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async () => new Response(JSON.stringify(body))),
  )
}

describe('API boundary', () => {
  it('passes the cancellation signal to fetch', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'Healthy',
          checks: { sqlserver: 'Healthy' },
        }),
      ),
    )
    vi.stubGlobal('fetch', fetchMock)
    const controller = new AbortController()
    await expect(getReadiness(controller.signal)).resolves.toMatchObject({
      status: 'Healthy',
    })
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/health/ready'),
      expect.objectContaining({ signal: controller.signal }),
    )
  })

  it('rejects unsuccessful health checks', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('{}', { status: 503 })),
    )
    await expect(getReadiness()).rejects.toThrow('unavailable')
  })

  it('rejects unexpected JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('{"message":"unexpected"}')),
    )
    await expect(getReadiness()).rejects.toThrow('unexpected health response')
  })

  it.each([
    { status: ['Healthy'], checks: {} },
    { status: 'Healthy', checks: [] },
    { status: 'Healthy', checks: { sqlserver: {} } },
    { status: 'Healthy', checks: { sqlserver: null } },
    { status: 'Healthy', checks: { sqlserver: 1 } },
    { status: 'Healthy', checks: { sqlserver: ['Healthy'] } },
    { status: 'Healthy', checks: { sqlserver: 'unexpected' } },
  ])('rejects malformed readiness values: %j', async (body) => {
    respond(body)
    await expect(getReadiness()).rejects.toThrow('unexpected health response')
  })

  it('accepts all declared dependency health states', async () => {
    const body = {
      status: 'Degraded',
      checks: {
        sqlserver: 'Healthy',
        rabbitmq: 'Degraded',
        other: 'Unhealthy',
      },
    }
    respond(body)
    await expect(getReadiness()).resolves.toEqual(body)
  })

  it.each([
    { createdAtUtc: 'not-a-date' },
    { createdAtUtc: '2026-02-30T12:00:00Z' },
    { createdAtUtc: '2026-12-01' },
    { updatedAtUtc: '' },
    { updatedAtUtc: 'not-a-date' },
    { updatedAtUtc: '2026-13-01T12:00:00Z' },
    { updatedAtUtc: '2026-12-01T25:00:00Z' },
    { updatedAtUtc: '2026-02-29T12:00:00Z' },
    { updatedAtUtc: 123 },
  ])('rejects malformed order timestamps: %j', async (timestamps) => {
    respond({ ...order, ...timestamps })
    await expect(getOrder(order.id)).rejects.toMatchObject({ status: 502 })
  })

  it('accepts UTC timestamps with SQL precision, leap days, and nullable updates', async () => {
    respond(order)
    await expect(getOrder(order.id)).resolves.toEqual(order)
    const updated = {
      ...order,
      createdAtUtc: '2024-02-29T12:00:00Z',
      updatedAtUtc: '2026-12-01T12:00:01.1234567Z',
    }
    respond(updated)
    await expect(getOrder(order.id)).resolves.toEqual(updated)
  })

  it('applies timestamp guards to collection items and creation responses too', async () => {
    const invalid = { ...order, updatedAtUtc: 'invalid' }
    respond({
      items: [invalid],
      page: 1,
      pageSize: 10,
      totalCount: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    })
    await expect(
      getOrders({
        page: 1,
        pageSize: 10,
        search: '',
        status: '',
        sort: 'newest',
      }),
    ).rejects.toMatchObject({ status: 502 })
    respond(invalid)
    await expect(
      createOrder({
        customerName: 'Ada',
        totalAmount: '12.50',
        currency: 'USD',
      }),
    ).rejects.toMatchObject({ status: 502 })
  })
})
