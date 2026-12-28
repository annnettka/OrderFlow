import * as m from 'motion/react-m'
import { Fragment, useEffect, useRef, type InputHTMLAttributes } from 'react'
import { Link } from 'react-router-dom'
import { useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import type { Order } from '@/lib/contracts'
import type { TableSettings } from '@/lib/workspace'
import { formatDate, formatMoney } from '@/lib/format'
import { entrance } from '@/lib/motion'
import { StatusBadge } from '@/components/order-ui'
import { Icon } from '@/components/icon'

export function SelectionCheckbox({
  mixed = false,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { mixed?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = mixed
  }, [mixed])
  return (
    <input
      {...props}
      ref={ref}
      type="checkbox"
      className="selection-checkbox"
      aria-checked={mixed ? 'mixed' : props.checked}
    />
  )
}

export function OrderWorkspaceTable({
  items,
  settings,
  selected,
  select,
  disabled,
}: {
  items: Order[]
  settings: TableSettings
  selected: ReadonlySet<string>
  select: (ids: Set<string>) => void
  disabled: boolean
}) {
  const { t } = useTranslation()
  const reduced = useReducedMotion()
  const all = items.length > 0 && items.every((order) => selected.has(order.id))
  const some = items.some((order) => selected.has(order.id))
  const columns = ['customer', ...settings.columns] as const
  const groups = new Map<string, Order[]>()
  for (const order of items) {
    const key =
      settings.group === 'status'
        ? order.status
        : settings.group === 'currency'
          ? order.currency
          : ''
    groups.set(key, [...(groups.get(key) ?? []), order])
  }
  function toggle(id: string, checked: boolean) {
    const next = new Set(selected)
    if (checked) next.add(id)
    else next.delete(id)
    select(next)
  }
  const cell = (order: Order, key: (typeof columns)[number]) => {
    switch (key) {
      case 'customer':
        return (
          <Link className="customer-order-link" to={'/orders/' + order.id}>
            {order.customerName}
          </Link>
        )
      case 'id':
        return (
          <span className="order-id" title={order.id}>
            {order.id.slice(0, 8)}
          </span>
        )
      case 'amount':
        return (
          <>
            <span>{formatMoney(order.totalAmount, order.currency)}</span>
            {!settings.columns.includes('currency') && (
              <small className="amount-currency">{order.currency}</small>
            )}
          </>
        )
      case 'currency':
        return order.currency
      case 'status':
        return <StatusBadge status={order.status} />
      case 'created':
        return (
          <time dateTime={order.createdAtUtc}>
            {formatDate(order.createdAtUtc)}
          </time>
        )
      case 'updated':
        return order.updatedAtUtc ? (
          <time dateTime={order.updatedAtUtc}>
            {formatDate(order.updatedAtUtc)}
          </time>
        ) : (
          t('common.noUpdates')
        )
    }
  }
  return (
    <>
      <p className="mobile-table-hint">{t('workspace.scrollTable')}</p>
      <div
        className="advanced-table-scroll"
        role="region"
        aria-label={t('workspace.tableRegion')}
        tabIndex={0}
      >
        <table
          className="advanced-table"
          aria-label={t('nav.orders')}
          data-density={settings.density}
        >
          <thead>
            <tr>
              <th scope="col" className="selection-cell">
                <SelectionCheckbox
                  aria-label={t('workspace.selectPage')}
                  checked={all}
                  mixed={some && !all}
                  disabled={disabled || !items.length}
                  onChange={(event) =>
                    select(
                      event.target.checked
                        ? new Set(items.map((order) => order.id))
                        : new Set(),
                    )
                  }
                />
              </th>
              {columns.map((key) => (
                <th
                  scope="col"
                  key={key}
                  className={key === 'amount' ? 'amount' : ''}
                >
                  {t('common.' + key)}
                </th>
              ))}
              <th scope="col" className="row-action">
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          {[...groups].map(([group, orders]) => (
            <tbody key={group}>
              {settings.group !== 'none' && (
                <tr className="group-heading">
                  <th scope="rowgroup" colSpan={columns.length + 2}>
                    {settings.group === 'status' ? t('status.' + group) : group}
                    <span>
                      {t('workspace.groupCount', { count: orders.length })}
                    </span>
                  </th>
                </tr>
              )}
              {orders.map((order) => (
                <Fragment key={order.id}>
                  <m.tr
                    data-selected={selected.has(order.id)}
                    {...entrance(reduced, 0.16)}
                  >
                    <td className="selection-cell">
                      <SelectionCheckbox
                        aria-label={t('workspace.selectOrder', {
                          id: order.id,
                        })}
                        checked={selected.has(order.id)}
                        disabled={disabled}
                        onChange={(event) =>
                          toggle(order.id, event.target.checked)
                        }
                      />
                    </td>
                    {columns.map((key) => (
                      <td
                        key={key}
                        className={
                          key === 'amount'
                            ? 'amount'
                            : key === 'customer'
                              ? 'customer'
                              : key === 'created' || key === 'updated'
                                ? 'date'
                                : ''
                        }
                      >
                        {cell(order, key)}
                      </td>
                    ))}
                    <td className="row-action">
                      <Link
                        to={'/orders/' + order.id}
                        className="order-action"
                        aria-label={t('a11y.viewOrder', {
                          id: order.id.slice(0, 8),
                        })}
                        title={t('common.view')}
                      >
                        <Icon name="arrow" />
                      </Link>
                    </td>
                  </m.tr>
                </Fragment>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </>
  )
}
