import { describe, expect, it } from 'vitest'
import { formatMoney } from '@/lib/format'
import { normalizeOrder, validateOrder } from '@/lib/order-validation'

describe('decimal amount handling', () => {
  it('preserves cents beyond the JavaScript safe integer range', () => {
    const input = {
      customerName: ' Ada ',
      totalAmount: '9007199254740993.01',
      currency: 'usd',
    }
    expect(validateOrder(input)).toEqual({})
    expect(normalizeOrder(input)).toEqual({
      customerName: 'Ada',
      totalAmount: '9007199254740993.01',
      currency: 'USD',
    })
    expect(formatMoney(input.totalAmount, 'USD')).toBe(
      '$9,007,199,254,740,993.01',
    )
  })
  it.each(['0', '-1', '1.001', '10000000000000000', 'NaN', '1e3'])(
    'rejects invalid amount %s',
    (amount) => {
      expect(
        validateOrder({
          customerName: 'Ada',
          totalAmount: amount,
          currency: 'USD',
        }).totalAmount,
      ).toBeDefined()
    },
  )
})
