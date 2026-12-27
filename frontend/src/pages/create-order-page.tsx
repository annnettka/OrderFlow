import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/order-ui'
import { ApiError, createOrder } from '@/lib/api'
import type { CreateOrderInput } from '@/lib/contracts'
import { orderKeys } from '@/lib/order-queries'
import {
  normalizeOrder,
  validateOrder,
  type OrderFormErrors,
} from '@/lib/order-validation'
import { useToast } from '@/lib/toast'

export function CreateOrderPage() {
  const [input, setInput] = useState<CreateOrderInput>({
    customerName: '',
    totalAmount: '',
    currency: 'USD',
  })
  const [errors, setErrors] = useState<OrderFormErrors>({})
  const [validationAttempt, setValidationAttempt] = useState(0)
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (validationAttempt > 0)
      form.current
        ?.querySelector<HTMLInputElement>('[aria-invalid="true"]')
        ?.focus()
  }, [validationAttempt])
  const client = useQueryClient()
  const navigate = useNavigate()
  const notify = useToast()
  const mutation = useMutation({
    mutationFn: (value: CreateOrderInput) => createOrder(value),
    onSuccess: async (order) => {
      await client.invalidateQueries({ queryKey: orderKeys.all })
      client.setQueryData(orderKeys.detail(order.id), order)
      notify('Order created successfully.')
    },
    onError: (error) => {
      if (!(error instanceof ApiError)) return
      const serverErrors: OrderFormErrors = {}
      for (const field of [
        'customerName',
        'totalAmount',
        'currency',
      ] as const) {
        const entry = Object.entries(error.errors).find(([name]) =>
          name.toLowerCase().replace('$.', '').endsWith(field.toLowerCase()),
        )
        if (entry?.[1][0]) serverErrors[field] = entry[1][0]
      }
      setErrors(serverErrors)
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mutation.isPending) return
    const validation = validateOrder(input)
    setErrors(validation)
    mutation.reset()
    if (Object.keys(validation).length) {
      setValidationAttempt((attempt) => attempt + 1)
      return
    }
    mutation.mutate(normalizeOrder(input), {
      // Observer callbacks run only while this initiating form is still mounted.
      // Cache invalidation above must also run after navigation away.
      onSuccess: (order) => navigate(`/orders/${order.id}`),
    })
  }

  function field(name: keyof CreateOrderInput, value: string) {
    setInput((current) => ({ ...current, [name]: value }))
    setErrors((current) => {
      const next = { ...current }
      delete next[name]
      return next
    })
  }

  return (
    <div className="space-y-7">
      <PageHeader
        title="Create Order"
        description="Add a customer order with an exact amount and currency."
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
        <Card className="p-6 sm:p-8">
          <form ref={form} onSubmit={submit} noValidate className="space-y-6">
            <div className="border-b border-border pb-5">
              <h2 className="font-semibold">Order information</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                All fields are required.
              </p>
            </div>
            {mutation.isError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
              >
                {mutation.error.message}
              </div>
            )}
            {Object.keys(errors).length > 0 && (
              <div
                key={validationAttempt}
                role="alert"
                aria-labelledby="validation-heading"
                className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
              >
                <p id="validation-heading" className="font-medium">
                  Check your order details
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {Object.entries(errors).map(([name, message]) => (
                    <li key={name}>{message}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="space-y-2">
              <label htmlFor="customer-name" className="text-sm font-medium">
                Customer name
              </label>
              <Input
                id="customer-name"
                name="customerName"
                autoComplete="name"
                maxLength={200}
                placeholder="Customer or company name"
                value={input.customerName}
                onChange={(event) => field('customerName', event.target.value)}
                aria-invalid={Boolean(errors.customerName)}
                aria-describedby={
                  errors.customerName ? 'customer-error' : undefined
                }
                disabled={mutation.isPending}
              />
              {errors.customerName && (
                <p id="customer-error" className="text-sm text-destructive">
                  {errors.customerName}
                </p>
              )}
            </div>
            <div className="grid gap-5 sm:grid-cols-[minmax(0,2fr)_minmax(100px,1fr)]">
              <div className="space-y-2">
                <label htmlFor="total-amount" className="text-sm font-medium">
                  Total amount
                </label>
                <Input
                  id="total-amount"
                  name="totalAmount"
                  inputMode="decimal"
                  maxLength={24}
                  placeholder="0.00"
                  value={input.totalAmount}
                  onChange={(event) => field('totalAmount', event.target.value)}
                  aria-invalid={Boolean(errors.totalAmount)}
                  aria-describedby={
                    errors.totalAmount ? 'amount-error' : 'amount-hint'
                  }
                  disabled={mutation.isPending}
                />
                {errors.totalAmount ? (
                  <p id="amount-error" className="text-sm text-destructive">
                    {errors.totalAmount}
                  </p>
                ) : (
                  <p id="amount-hint" className="text-xs text-muted-foreground">
                    Positive amount, up to two decimal places.
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <label htmlFor="currency" className="text-sm font-medium">
                  Currency
                </label>
                <Input
                  id="currency"
                  name="currency"
                  list="currency-codes"
                  maxLength={3}
                  value={input.currency}
                  onChange={(event) =>
                    field('currency', event.target.value.toUpperCase())
                  }
                  aria-invalid={Boolean(errors.currency)}
                  aria-describedby={
                    errors.currency ? 'currency-error' : undefined
                  }
                  disabled={mutation.isPending}
                />
                <datalist id="currency-codes">
                  {['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY'].map(
                    (currency) => (
                      <option key={currency} value={currency} />
                    ),
                  )}
                </datalist>
                {errors.currency && (
                  <p id="currency-error" className="text-sm text-destructive">
                    {errors.currency}
                  </p>
                )}
              </div>
            </div>
            {mutation.isPending && (
              <p role="status" className="text-sm text-muted-foreground">
                Your order is being submitted. You can leave this page;
                submission will continue.
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-6">
              <Button asChild variant="outline">
                <Link to="/orders">
                  {mutation.isPending ? 'Back to orders' : 'Cancel'}
                </Link>
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? 'Creating order…' : 'Create order'}
              </Button>
            </div>
          </form>
        </Card>
        <Card className="space-y-4 p-6">
          <div
            className="flex size-10 items-center justify-center rounded-lg bg-teal-50 text-primary"
            aria-hidden="true"
          >
            ✓
          </div>
          <h2 className="font-semibold">What happens next</h2>
          <p className="text-sm leading-6 text-muted-foreground">
            Your order is saved immediately with a unique ID and Pending status.
          </p>
          <p className="text-sm leading-6 text-muted-foreground">
            A simulated notification is recorded in the background. No email or
            SMS is sent.
          </p>
        </Card>
      </div>
    </div>
  )
}
