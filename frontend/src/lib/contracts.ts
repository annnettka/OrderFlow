export const orderStatuses = [
  'Pending',
  'Processing',
  'Completed',
  'Cancelled',
] as const
export type OrderStatus = (typeof orderStatuses)[number]

export interface Order {
  id: string
  customerName: string
  // Decimal amounts cross the HTTP boundary as strings to preserve cents beyond JavaScript's safe integer range.
  totalAmount: string
  currency: string
  status: OrderStatus
  createdAtUtc: string
  updatedAtUtc: string | null
}

export interface PagedOrders {
  items: Order[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
  hasPreviousPage: boolean
  hasNextPage: boolean
}

export interface OrderFilters {
  page: number
  pageSize: number
  search: string
  status: OrderStatus | ''
  sort: 'newest' | 'oldest'
  currency?: string
  createdFrom?: string
  createdTo?: string
}

export interface CreateOrderInput {
  customerName: string
  totalAmount: string
  currency: string
}
