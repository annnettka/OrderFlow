import type { CreateOrderInput } from '@/lib/contracts'

export type OrderFormErrors = Partial<Record<keyof CreateOrderInput, string>>

export function validateOrder(input: CreateOrderInput): OrderFormErrors {
  const errors: OrderFormErrors = {}
  const name = input.customerName.trim()
  if (!name || name.length > 200)
    errors.customerName = 'Enter a customer name between 1 and 200 characters.'
  const amount = input.totalAmount.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(amount) || amount.length > 32) {
    errors.totalAmount =
      'Enter a positive amount with up to two decimal places.'
  } else {
    const [whole = '', fraction = ''] = amount.split('.')
    const cents = BigInt(whole + fraction.padEnd(2, '0'))
    if (cents <= 0n || cents > 999999999999999999n)
      errors.totalAmount =
        'Enter an amount between 0.01 and 9999999999999999.99.'
  }
  if (!/^[A-Z]{3}$/.test(input.currency.trim().toUpperCase()))
    errors.currency = 'Enter a three-letter currency code.'
  return errors
}

export function normalizeOrder(input: CreateOrderInput): CreateOrderInput {
  const [whole = '0', fraction = ''] = input.totalAmount.trim().split('.')
  return {
    customerName: input.customerName.trim(),
    currency: input.currency.trim().toUpperCase(),
    totalAmount: `${BigInt(whole)}.${fraction.padEnd(2, '0')}`,
  }
}
