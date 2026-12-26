import { describe, expect, it, vi } from 'vitest'
import { getReadiness } from '@/lib/api'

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
})
