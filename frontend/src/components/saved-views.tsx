import * as m from 'motion/react-m'
import { useRef, useState, type FormEvent } from 'react'
import { useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { orderStatuses } from '@/lib/contracts'
import {
  defaultView,
  filterErrors,
  readViews,
  viewStorageKey,
  writeLocal,
  type SavedView,
  type ViewFilters,
} from '@/lib/workspace'
import { useToast } from '@/lib/toast'
import { Icon } from '@/components/icon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Menu, Dropdown } from '@/components/ui/menu'
import { WorkspaceDialog } from '@/components/ui/dialog'

type ViewDialog =
  { kind: 'save' | 'manage' } | { kind: 'rename' | 'delete'; id: string }

function ViewNameForm({
  initial,
  otherNames,
  submit,
  cancel,
}: {
  initial: string
  otherNames: string[]
  submit: (name: string) => void
  cancel: () => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState(initial)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  function save(event: FormEvent) {
    event.preventDefault()
    const trimmed = name.trim()
    const invalid =
      !trimmed || trimmed.length > 60
        ? 'views.nameError'
        : otherNames.some(
              (other) =>
                other.toLocaleLowerCase() === trimmed.toLocaleLowerCase(),
            )
          ? 'views.duplicate'
          : ''
    if (invalid) {
      setError(invalid)
      input.current?.focus()
      return
    }
    submit(trimmed)
  }
  return (
    <form onSubmit={save} noValidate>
      <div className="form-field">
        <label htmlFor="view-name">{t('views.name')}</label>
        <Input
          autoFocus
          ref={input}
          id="view-name"
          maxLength={60}
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setError('')
          }}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'view-name-error' : undefined}
        />
        {error && (
          <p id="view-name-error" className="field-error" role="alert">
            {t(error)}
          </p>
        )}
      </div>
      <div className="dialog-actions">
        <Button variant="outline" type="button" onClick={cancel}>
          {t('common.cancel')}
        </Button>
        <Button type="submit">{t('views.save')}</Button>
      </div>
    </form>
  )
}

export function SavedViews({
  filters,
  apply,
}: {
  filters: ViewFilters
  apply: (value: ViewFilters) => void
}) {
  const { t } = useTranslation()
  const notify = useToast()
  const reduced = useReducedMotion()
  const [views, setViews] = useState(readViews)
  const [dialog, setDialog] = useState<ViewDialog | null>(null)
  const menuTrigger = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const [activeId, setActiveId] = useState('default')
  const current =
    dialog && 'id' in dialog
      ? views.find((view) => view.id === dialog.id)
      : undefined
  const equal = (value: ViewFilters) =>
    (Object.keys(defaultView) as (keyof ViewFilters)[]).every(
      (key) => value[key] === filters[key],
    )
  const activeFilters =
    activeId === 'default'
      ? defaultView
      : activeId.startsWith('preset-')
        ? { ...defaultView, status: activeId.slice(7) as ViewFilters['status'] }
        : views.find((view) => view.id === activeId)?.filters
  const active =
    activeFilters && equal(activeFilters)
      ? activeId
      : equal(defaultView)
        ? 'default'
        : (orderStatuses
            .map((status) => ({
              id: 'preset-' + status,
              filters: { ...defaultView, status },
            }))
            .find((view) => equal(view.filters))?.id ?? '')
  function open(value: ViewDialog) {
    returnFocus.current = menuTrigger.current
    setDialog(value)
  }
  function persist(next: SavedView[]) {
    if (!writeLocal(viewStorageKey, next)) {
      notify(t('workspace.storageError'))
      return false
    }
    setViews(next)
    return true
  }
  function choose(id: string, value: ViewFilters) {
    setActiveId(id)
    apply(value)
  }
  function save(name: string) {
    if (dialog?.kind === 'rename' && current) {
      if (
        persist(
          views.map((view) =>
            view.id === current.id ? { ...view, name } : view,
          ),
        )
      )
        setDialog(null)
      return
    }
    if (views.length >= 25) {
      notify(t('views.limit'))
      return
    }
    if (
      Object.values(filterErrors(filters)).some(Boolean) ||
      filters.search.length > 200
    ) {
      notify(t('workspace.filterError'))
      return
    }
    const view: SavedView = {
      id: crypto.randomUUID(),
      name,
      favorite: false,
      filters,
    }
    if (persist([...views, view])) {
      setActiveId(view.id)
      setDialog(null)
      notify(t('views.saved'))
    }
  }
  const tabs = [
    { id: 'default', name: t('views.default'), filters: defaultView },
    ...orderStatuses.map((status) => ({
      id: 'preset-' + status,
      name: t('status.' + status),
      filters: { ...defaultView, status },
    })),
    ...views.filter((view) => view.favorite),
  ]
  return (
    <>
      <div className="views-bar">
        <div
          className="view-tabs"
          role="group"
          aria-label={t('views.quickViews')}
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              className="view-tab"
              aria-pressed={active === tab.id}
              onClick={() => choose(tab.id, tab.filters)}
            >
              {active === tab.id && (
                <m.span
                  className="view-indicator"
                  layoutId="order-view-indicator"
                  transition={{ duration: reduced ? 0 : 0.18 }}
                  aria-hidden="true"
                />
              )}
              {'favorite' in tab && <Icon name="star" />}
              <span>{tab.name}</span>
            </button>
          ))}
        </div>
        <div className="view-actions">
          <Button
            variant="ghost"
            size="sm"
            onClick={(event) => {
              returnFocus.current = event.currentTarget
              setDialog({ kind: 'save' })
            }}
          >
            <Icon name="plus" />
            {t('views.saveView')}
          </Button>
          <Menu
            label={t('views.title')}
            trigger={
              <Button ref={menuTrigger} variant="outline" size="sm">
                <Icon name="bookmark" />
                {t('views.title')}
                <span className="count-badge">{views.length}</span>
              </Button>
            }
          >
            <Dropdown.Label className="menu-label">
              {t('views.personal')}
            </Dropdown.Label>
            <p className="menu-note">{t('views.localOnly')}</p>
            {!views.length && <p className="menu-note">{t('views.empty')}</p>}
            {[...views]
              .sort((a, b) => Number(b.favorite) - Number(a.favorite))
              .map((view) => (
                <Dropdown.Item
                  className="menu-item"
                  key={view.id}
                  onSelect={() => choose(view.id, view.filters)}
                >
                  {view.favorite && <Icon name="star" />}
                  <span>{view.name}</span>
                </Dropdown.Item>
              ))}
            <Dropdown.Separator className="menu-separator" />
            <Dropdown.Item
              className="menu-item"
              onSelect={() => open({ kind: 'manage' })}
            >
              {t('views.manage')}
            </Dropdown.Item>
            <Dropdown.Item
              className="menu-item"
              onSelect={() => choose('default', defaultView)}
            >
              {t('views.reset')}
            </Dropdown.Item>
          </Menu>
        </div>
      </div>
      <WorkspaceDialog
        open={Boolean(dialog)}
        close={() => setDialog(null)}
        returnFocus={returnFocus}
        title={t(
          dialog?.kind === 'manage'
            ? 'views.manage'
            : dialog?.kind === 'rename'
              ? 'views.rename'
              : dialog?.kind === 'delete'
                ? 'views.delete'
                : 'views.saveView',
        )}
        description={t('views.localOnly')}
      >
        {(dialog?.kind === 'save' || dialog?.kind === 'rename') && (
          <ViewNameForm
            key={dialog.kind + (current?.id ?? '')}
            initial={current?.name ?? ''}
            otherNames={views
              .filter((view) => view.id !== current?.id)
              .map((view) => view.name)}
            submit={save}
            cancel={() => setDialog(null)}
          />
        )}
        {dialog?.kind === 'manage' && (
          <div className="saved-view-manager">
            {!views.length && <p className="muted-copy">{t('views.empty')}</p>}
            <ul>
              {views.map((view) => (
                <li key={view.id}>
                  <div className="saved-view-info">
                    <strong>{view.name}</strong>
                    <span>
                      {view.filters.status
                        ? t('status.' + view.filters.status)
                        : t('orders.allStatus')}
                      {view.filters.currency
                        ? ' · ' + view.filters.currency
                        : ''}
                    </span>
                  </div>
                  <div className="saved-view-actions">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        choose(view.id, view.filters)
                        setDialog(null)
                      }}
                    >
                      {t('views.apply')}
                    </Button>
                    <button
                      className="icon-button"
                      aria-label={t(
                        view.favorite ? 'views.unfavorite' : 'views.favorite',
                        { name: view.name },
                      )}
                      title={t(
                        view.favorite ? 'views.unfavorite' : 'views.favorite',
                        { name: view.name },
                      )}
                      aria-pressed={view.favorite}
                      onClick={() =>
                        persist(
                          views.map((v) =>
                            v.id === view.id
                              ? { ...v, favorite: !v.favorite }
                              : v,
                          ),
                        )
                      }
                    >
                      <Icon name="star" />
                    </button>
                    <button
                      className="icon-button"
                      aria-label={t('views.renameNamed', { name: view.name })}
                      title={t('views.renameNamed', { name: view.name })}
                      onClick={() => setDialog({ kind: 'rename', id: view.id })}
                    >
                      <Icon name="edit" />
                    </button>
                    <button
                      className="icon-button danger-text"
                      aria-label={t('views.deleteNamed', { name: view.name })}
                      title={t('views.deleteNamed', { name: view.name })}
                      onClick={() => setDialog({ kind: 'delete', id: view.id })}
                    >
                      <Icon name="trash" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
        {dialog?.kind === 'delete' && current && (
          <>
            <p className="muted-copy">
              {t('views.deleteConfirm', { name: current.name })}
            </p>
            <div className="dialog-actions">
              <Button
                variant="outline"
                onClick={() => setDialog({ kind: 'manage' })}
              >
                {t('common.cancel')}
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  if (persist(views.filter((view) => view.id !== current.id))) {
                    setDialog({ kind: 'manage' })
                    if (activeId === current.id) setActiveId('')
                  }
                }}
              >
                {t('views.delete')}
              </Button>
            </div>
          </>
        )}
      </WorkspaceDialog>
    </>
  )
}
