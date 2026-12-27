import { useQuery } from '@tanstack/react-query'
import { getReadiness } from '@/lib/api'
import type { OrderFilters } from '@/lib/contracts'

export const orderKeys = {
  all: ['orders'] as const,
  list: (filters: OrderFilters) => ['orders', 'list', filters] as const,
  detail: (id: string) => ['orders', 'detail', id] as const,
}

export function useReadiness() {
  return useQuery({
    queryKey: ['api', 'readiness'],
    queryFn: ({ signal }) => getReadiness(signal),
    refetchInterval: 30_000,
  })
}
