import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from 'react'
import { useTranslation } from 'react-i18next'
import { WorkspaceDialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { filterErrors, type ViewFilters } from '@/lib/workspace'

export function WorkspaceFilters({
  open,
  filters,
  apply,
  close,
  trigger,
}: {
  open: boolean
  filters: ViewFilters
  apply: (filters: ViewFilters) => void
  close: () => void
  trigger: RefObject<HTMLElement | null>
}) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(filters)
  const [attempt, setAttempt] = useState(0)
  const form = useRef<HTMLFormElement>(null)
  const errors = filterErrors(draft)
  const invalid = Object.values(errors).some(Boolean)
  function dismiss() {
    setDraft(filters)
    setAttempt(0)
    close()
  }
  useEffect(() => {
    if (attempt)
      form.current
        ?.querySelector<HTMLInputElement>('[aria-invalid="true"]')
        ?.focus()
  }, [attempt])
  function submit(event: FormEvent) {
    event.preventDefault()
    if (invalid) {
      setAttempt((value) => value + 1)
      return
    }
    apply(draft)
    close()
  }
  return (
    <WorkspaceDialog
      open={open}
      close={dismiss}
      title={t('orders.filters')}
      description={t('workspace.globalFilters')}
      returnFocus={trigger}
      drawer
    >
      <form ref={form} onSubmit={submit} noValidate>
        {attempt > 0 && invalid && (
          <div role="alert" className="error-state">
            {t('workspace.filterError')}
          </div>
        )}
        <div className="form-field">
          <label htmlFor="currency-filter">{t('common.currency')}</label>
          <Input
            id="currency-filter"
            maxLength={3}
            placeholder={t('workspace.allCurrencies')}
            value={draft.currency}
            onChange={(event) =>
              setDraft({ ...draft, currency: event.target.value.toUpperCase() })
            }
            aria-invalid={attempt > 0 && errors.currency}
            aria-describedby="currency-filter-note"
          />
          <p id="currency-filter-note">
            {attempt > 0 && errors.currency
              ? t('validation.currency')
              : t('workspace.currencyHint')}
          </p>
        </div>
        <div className="form-field">
          <label htmlFor="created-from">{t('workspace.createdFrom')}</label>
          <Input
            id="created-from"
            type="date"
            value={draft.createdFrom}
            onChange={(event) =>
              setDraft({ ...draft, createdFrom: event.target.value })
            }
            aria-invalid={attempt > 0 && errors.createdFrom}
            aria-describedby="date-range-note"
          />
        </div>
        <div className="form-field">
          <label htmlFor="created-to">{t('workspace.createdTo')}</label>
          <Input
            id="created-to"
            type="date"
            value={draft.createdTo}
            onChange={(event) =>
              setDraft({ ...draft, createdTo: event.target.value })
            }
            aria-invalid={attempt > 0 && errors.createdTo}
            aria-describedby="date-range-note"
          />
          <p id="date-range-note">
            {attempt > 0 && (errors.createdFrom || errors.createdTo)
              ? t('workspace.dateError')
              : t('workspace.dateHint')}
          </p>
        </div>
        <button
          type="button"
          className="text-link"
          onClick={() => {
            setDraft({ ...draft, currency: '', createdFrom: '', createdTo: '' })
            setAttempt(0)
          }}
        >
          {t('workspace.clearAdvanced')}
        </button>
        <div className="dialog-actions">
          <Button type="button" variant="outline" onClick={dismiss}>
            {t('common.cancel')}
          </Button>
          <Button type="submit">{t('workspace.applyFilters')}</Button>
        </div>
      </form>
    </WorkspaceDialog>
  )
}
