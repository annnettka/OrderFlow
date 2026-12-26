const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')

export interface Readiness {
  status: 'Healthy' | 'Degraded' | 'Unhealthy'
  checks: Record<string, string>
}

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
    !['Healthy', 'Degraded', 'Unhealthy'].includes(String(body.status)) ||
    !('checks' in body) ||
    typeof body.checks !== 'object' ||
    body.checks === null
  ) {
    throw new Error('The API returned an unexpected health response.')
  }
  return body as Readiness
}
