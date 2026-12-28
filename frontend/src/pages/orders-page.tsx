import * as m from 'motion/react-m'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useReducedMotion } from 'motion/react'
import { Button } from '@/components/ui/button'
import { entrance } from '@/lib/motion'
import { formatNumber } from '@/lib/format'
import { Icon } from '@/components/icon'
import { Input, Select } from '@/components/ui/input'
import {
  EmptyOrders,
  ErrorState,
  OrdersLoading,
  PageHeader,
} from '@/components/order-ui'
import { getOrders } from '@/lib/api'
import { orderStatuses } from '@/lib/contracts'
import { orderKeys } from '@/lib/order-queries'
import {
  defaultView,
  copyOrderIds,
  downloadOrdersCsv,
  numberedPages,
  ordersCsv,
  readOrderFilters,
  readTableSettings,
  tableStorageKey,
  viewFilters,
  viewParameters,
  writeLocal,
  type TableSettings,
  type ViewFilters,
} from '@/lib/workspace'
import { useToast } from '@/lib/toast'
import { SavedViews } from '@/components/saved-views'
import { ColumnSettings } from '@/components/column-settings'
import { WorkspaceFilters } from '@/components/workspace-filters'
import { OrderWorkspaceTable } from '@/components/order-workspace-table'

export function OrdersPage() {
  const { t } = useTranslation()
  const notify = useToast()
  const reduced = useReducedMotion()
  const [parameters, setParameters] = useSearchParams()
  const filters = readOrderFilters(parameters)
  const snapshot = viewFilters(filters)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filterTrigger = useRef<HTMLButtonElement>(null)
  const [settings, setSettings] = useState(readTableSettings)
  const scope = JSON.stringify(filters)
  const [selection, setSelection] = useState<{
    scope: string
    ids: Set<string>
  }>({ scope: '', ids: new Set() })
  const orders = useQuery({
    queryKey: orderKeys.list(filters),
    queryFn: ({ signal }) => getOrders(filters, signal),
    placeholderData: keepPreviousData,
  })
  function change(name: string, value: string, resetPage = true) {
    const next = new URLSearchParams(parameters)
    if (value) next.set(name, value)
    else next.delete(name)
    if (resetPage) next.delete('page')
    setParameters(next, { replace: name === 'search' })
  }
  function apply(value: ViewFilters) {
    setParameters(viewParameters(value))
  }
  function changeSettings(value: TableSettings) {
    setSettings(value)
    if (!writeLocal(tableStorageKey, value)) notify(t('workspace.storageError'))
  }
  const data = orders.data
  const filterNames = [
    'search',
    'status',
    'currency',
    'createdFrom',
    'createdTo',
  ] as const
  const filtered = filterNames.some((name) => Boolean(filters[name]))
  const selectedItems =
    selection.scope === scope && !orders.isPlaceholderData
      ? (data?.items.filter((order) => selection.ids.has(order.id)) ?? [])
      : []
  const selected = new Set(selectedItems.map((order) => order.id))
  const pages = numberedPages(data?.page ?? 1, data?.totalPages ?? 0)
  async function copyIds() {
    try {
      await copyOrderIds(selectedItems.map((order) => order.id).join('\n'))
      notify(t('workspace.copied', { count: selectedItems.length }))
    } catch {
      notify(t('workspace.copyError'))
    }
  }
  function exportSelected() {
    try {
      downloadOrdersCsv(
        ordersCsv(
          selectedItems,
          [
            'id',
            'customer',
            'amount',
            'currency',
            'status',
            'created',
            'updated',
          ].map((key) => t('common.' + key)),
        ),
      )
      notify(t('workspace.exported', { count: selectedItems.length }))
    } catch {
      notify(t('workspace.exportError'))
    }
  }
  const filterLabel = (name: (typeof filterNames)[number]) =>
    t(
      name === 'search'
        ? 'orders.search'
        : name === 'status'
          ? 'common.status'
          : name === 'currency'
            ? 'common.currency'
            : 'workspace.' + name,
    )
  return (
    <div className="orders-workspace">
      <PageHeader
        title={t('nav.orders')}
        description={t('workspace.description')}
        action={
          <Button asChild>
            <Link to="/orders/new">{t('common.new')}</Link>
          </Button>
        }
      />
      <SavedViews filters={snapshot} apply={apply} />
      <section className="orders-panel" aria-label={t('orders.workspace')}>
        <div className="workspace-query-bar">
          <div className="filter-search">
            <label className="sr-only" htmlFor="order-search">
              {t('orders.search')}
            </label>
            <div className="search-wrap">
              <Icon name="search" />
              <Input
                id="order-search"
                type="search"
                maxLength={200}
                placeholder={t('orders.placeholder')}
                value={filters.search}
                onChange={(event) => change('search', event.target.value)}
              />
            </div>
          </div>
          <div className="quick-filter">
            <label className="sr-only" htmlFor="status-filter">
              {t('common.status')}
            </label>
            <Select
              id="status-filter"
              value={filters.status}
              onChange={(event) => change('status', event.target.value)}
            >
              <option value="">{t('orders.allStatus')}</option>
              {orderStatuses.map((value) => (
                <option key={value} value={value}>
                  {t('status.' + value)}
                </option>
              ))}
            </Select>
          </div>
          <div className="quick-filter">
            <label className="sr-only" htmlFor="sort-orders">
              {t('orders.sort')}
            </label>
            <Select
              id="sort-orders"
              value={filters.sort}
              onChange={(event) => change('sort', event.target.value)}
            >
              <option value="newest">{t('orders.newest')}</option>
              <option value="oldest">{t('orders.oldest')}</option>
            </Select>
          </div>
          <Button
            ref={filterTrigger}
            variant="outline"
            onClick={() => setFiltersOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={filtersOpen}
          >
            <Icon name="filter" />
            {t('orders.filters')}
            {[filters.currency, filters.createdFrom, filters.createdTo].filter(
              Boolean,
            ).length > 0 && (
              <span className="count-badge">
                {
                  [
                    filters.currency,
                    filters.createdFrom,
                    filters.createdTo,
                  ].filter(Boolean).length
                }
              </span>
            )}
          </Button>
        </div>
        {filtered && (
          <m.div className="active-filters" {...entrance(reduced, 0.14)}>
            <span className="filter-label">{t('workspace.activeFilters')}</span>
            {filterNames
              .filter((name) => Boolean(filters[name]))
              .map((name) => (
                <span className="filter-chip" key={name}>
                  <span>
                    {filterLabel(name)}:{' '}
                    {name === 'status'
                      ? t('status.' + filters.status)
                      : filters[name]}
                  </span>
                  <button
                    aria-label={t('workspace.removeFilter', {
                      name: filterLabel(name),
                    })}
                    onClick={() => change(name, '')}
                  >
                    <Icon name="close" />
                  </button>
                </span>
              ))}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => apply(defaultView)}
            >
              {t('orders.clear')}
            </Button>
          </m.div>
        )}
        <div className="table-toolbar">
          <span className="collection-total" aria-live="polite">
            {data ? t('common.count', { count: data.totalCount }) : '—'}
          </span>
          <div className="table-preferences">
            <div className="preference-field">
              <label htmlFor="group-orders">{t('workspace.groupBy')}</label>
              <Select
                id="group-orders"
                value={settings.group}
                onChange={(event) =>
                  changeSettings({
                    ...settings,
                    group: event.target.value as TableSettings['group'],
                  })
                }
              >
                <option value="none">{t('workspace.noGrouping')}</option>
                <option value="status">{t('common.status')}</option>
                <option value="currency">{t('common.currency')}</option>
              </Select>
            </div>
            <div className="preference-field">
              <label htmlFor="table-density">{t('workspace.density')}</label>
              <Select
                id="table-density"
                value={settings.density}
                onChange={(event) =>
                  changeSettings({
                    ...settings,
                    density: event.target.value as TableSettings['density'],
                  })
                }
              >
                <option value="compact">{t('workspace.compact')}</option>
                <option value="comfortable">
                  {t('workspace.comfortable')}
                </option>
              </Select>
            </div>
            <ColumnSettings settings={settings} change={changeSettings} />
          </div>
        </div>
        {settings.group !== 'none' && (
          <p role="status" className="group-scope">
            <Icon name="group" />
            {t('workspace.pageGrouping')}
          </p>
        )}
        {selectedItems.length > 0 && (
          <m.div className="selection-toolbar" {...entrance(reduced, 0.14)}>
            <span role="status">
              {t('workspace.selected', { count: selectedItems.length })}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={orders.isFetching}
              onClick={() => void copyIds()}
            >
              <Icon name="copy" />
              {t('workspace.copyIds')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={orders.isFetching}
              onClick={exportSelected}
            >
              <Icon name="download" />
              {t('workspace.exportCsv')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelection({ scope, ids: new Set() })}
            >
              {t('workspace.clearSelection')}
            </Button>
          </m.div>
        )}
        <div aria-busy={orders.isFetching}>
          {orders.isPending ? (
            <OrdersLoading />
          ) : orders.isError ? (
            <ErrorState
              title={t('errors.orders')}
              error={orders.error}
              retry={() => void orders.refetch()}
            />
          ) : (
            data &&
            (data.items.length ? (
              <OrderWorkspaceTable
                items={data.items}
                settings={settings}
                selected={selected}
                select={(ids) => setSelection({ scope, ids })}
                disabled={orders.isFetching || orders.isPlaceholderData}
              />
            ) : (
              <EmptyOrders filtered={filtered} />
            ))
          )}
        </div>
        {data && !orders.isError && (
          <div className="pagination">
            <p aria-live="polite">
              {orders.isFetching
                ? t('orders.updating')
                : data.items.length
                  ? t('orders.showing', {
                      from: formatNumber((data.page - 1) * data.pageSize + 1),
                      to: formatNumber(
                        Math.min(data.page * data.pageSize, data.totalCount),
                      ),
                      count: data.totalCount,
                    })
                  : t('common.count', { count: 0 })}
            </p>
            <div className="pagination-controls">
              <label htmlFor="page-size">{t('orders.rows')}</label>
              <Select
                id="page-size"
                value={filters.pageSize}
                onChange={(event) => change('pageSize', event.target.value)}
              >
                {[...new Set([5, 10, 20, 50, 100, filters.pageSize])]
                  .sort((a, b) => a - b)
                  .map((size) => (
                    <option key={size} value={size}>
                      {formatNumber(size)}
                    </option>
                  ))}
              </Select>
              <Button
                variant="outline"
                size="sm"
                className="previous"
                disabled={!data.hasPreviousPage || orders.isFetching}
                onClick={() => change('page', String(filters.page - 1), false)}
              >
                {t('orders.previous')}
              </Button>
              <nav
                className="page-numbers"
                aria-label={t('workspace.pagination')}
              >
                {pages.map((page, index) => (
                  <span key={page}>
                    {index > 0 && page - pages[index - 1]! > 1 && (
                      <span className="page-gap" aria-hidden="true">
                        …
                      </span>
                    )}
                    <button
                      className="page-number"
                      aria-current={page === data.page ? 'page' : undefined}
                      aria-label={t('workspace.goToPage', {
                        page: formatNumber(page),
                      })}
                      disabled={orders.isFetching}
                      onClick={() => change('page', String(page), false)}
                    >
                      {formatNumber(page)}
                    </button>
                  </span>
                ))}
              </nav>
              <Button
                variant="outline"
                size="sm"
                disabled={!data.hasNextPage || orders.isFetching}
                onClick={() => change('page', String(filters.page + 1), false)}
              >
                {t('orders.next')}
              </Button>
              <span className="pagination-pages">
                {t('orders.page', {
                  page: formatNumber(data.page),
                  total: formatNumber(Math.max(1, data.totalPages)),
                })}
              </span>
            </div>
          </div>
        )}
      </section>
      <WorkspaceFilters
        key={scope}
        open={filtersOpen}
        filters={snapshot}
        apply={apply}
        close={() => setFiltersOpen(false)}
        trigger={filterTrigger}
      />
    </div>
  )
}
