import * as m from 'motion/react-m'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useTranslation } from 'react-i18next'
import { useReducedMotion } from 'motion/react'
import { entrance } from '@/lib/motion'
import { validationMessage } from '@/lib/i18n'
import { formatMoney } from '@/lib/format'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/order-ui'
import { Icon } from '@/components/icon'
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
  const { t, i18n } = useTranslation()
  const reduced = useReducedMotion()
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

  const validAmount =
    !validateOrder(input).totalAmount &&
    /^[A-Z]{3}$/.test(input.currency.trim().toUpperCase())
  const preview = validAmount
    ? formatMoney(
        normalizeOrder(input).totalAmount,
        input.currency.trim().toUpperCase(),
      )
    : '—'
  return (
    <div className="focused-page">
      <PageHeader
        title={t('nav.create')}
        description={t('create.description')}
      />
      <div className="form-layout">
        <form ref={form} onSubmit={submit} noValidate className="order-form">
          <div className="form-heading">
            <h2>{t('create.information')}</h2>
            <p>{t('create.required')}</p>
          </div>
          {mutation.isError && (
            <div role="alert" className="error-state">
              <p>
                {i18n.language === 'en'
                  ? mutation.error.message
                  : t(
                      mutation.error instanceof ApiError &&
                        mutation.error.status === 400
                        ? 'errors.validation'
                        : mutation.error instanceof ApiError &&
                            mutation.error.status === 0
                          ? 'errors.network'
                          : 'errors.request',
                    )}
              </p>
            </div>
          )}
          {Object.keys(errors).length > 0 && (
            <m.div
              key={validationAttempt}
              role="alert"
              aria-labelledby="validation-heading"
              className="error-state"
              {...entrance(reduced, 0.14)}
            >
              <h3 id="validation-heading">{t('create.validation')}</h3>
              <ul className="list-disc space-y-1 pl-5">
                {Object.entries(errors).map(([name, message]) => (
                  <li key={name}>{validationMessage(name, message)}</li>
                ))}
              </ul>
            </m.div>
          )}
          <div className="form-field">
            <label htmlFor="customer-name">{t('create.name')}</label>
            <Input
              id="customer-name"
              name="customerName"
              autoComplete="name"
              maxLength={200}
              placeholder={t('create.namePlaceholder')}
              value={input.customerName}
              onChange={(event) => field('customerName', event.target.value)}
              aria-required="true"
              aria-invalid={Boolean(errors.customerName)}
              aria-describedby={
                errors.customerName ? 'customer-error' : undefined
              }
              disabled={mutation.isPending}
            />
            {errors.customerName && (
              <p id="customer-error" className="field-error">
                {validationMessage('customerName', errors.customerName)}
              </p>
            )}
          </div>
          <div className="amount-fields">
            <div className="form-field">
              <label htmlFor="total-amount">{t('common.amount')}</label>
              <Input
                id="total-amount"
                name="totalAmount"
                inputMode="decimal"
                maxLength={24}
                placeholder="0.00"
                value={input.totalAmount}
                onChange={(event) => field('totalAmount', event.target.value)}
                aria-required="true"
                aria-invalid={Boolean(errors.totalAmount)}
                aria-describedby={
                  errors.totalAmount
                    ? 'amount-error decimal-hint'
                    : 'amount-hint decimal-hint'
                }
                disabled={mutation.isPending}
              />
              {errors.totalAmount ? (
                <p id="amount-error" className="field-error">
                  {validationMessage('totalAmount', errors.totalAmount)}
                </p>
              ) : (
                <p id="amount-hint">{t('create.amountHint')}</p>
              )}
              <p id="decimal-hint">{t('create.decimalHint')}</p>
            </div>
            <div className="form-field">
              <label htmlFor="currency">{t('common.currency')}</label>
              <Input
                id="currency"
                name="currency"
                list="currency-codes"
                maxLength={3}
                value={input.currency}
                onChange={(event) =>
                  field('currency', event.target.value.toUpperCase())
                }
                aria-required="true"
                aria-invalid={Boolean(errors.currency)}
                aria-describedby={
                  errors.currency ? 'currency-error' : undefined
                }
                disabled={mutation.isPending}
              />
              <datalist id="currency-codes">
                {['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY'].map((currency) => (
                  <option key={currency} value={currency} />
                ))}
              </datalist>
              {errors.currency && (
                <p id="currency-error" className="field-error">
                  {validationMessage('currency', errors.currency)}
                </p>
              )}
            </div>
          </div>
          {mutation.isPending && (
            <p
              role="status"
              className="text-xs leading-6 text-muted-foreground"
            >
              {t('create.pendingNote')}
            </p>
          )}
          <div className="form-actions">
            <Button asChild variant="outline">
              <Link to="/orders">
                {t(mutation.isPending ? 'common.back' : 'common.cancel')}
              </Link>
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {t(mutation.isPending ? 'create.pending' : 'common.create')}
            </Button>
          </div>
        </form>
        <aside className="form-aside">
          <h2>{t('create.summary')}</h2>
          <p className="preview-total">{preview}</p>
          <div className="summary-customer">
            <span>{t('common.customer')}</span>
            <strong>{input.customerName.trim() || '—'}</strong>
          </div>
          <div className="summary-note">
            <Icon name="check" />
            <p>{t('create.summaryNote')}</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
