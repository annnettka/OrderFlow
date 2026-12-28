import * as m from 'motion/react-m'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { notificationMessage } from '@/lib/i18n'
import { entrance } from '@/lib/motion'
import { Icon } from '@/components/icon'
import { ToastContext } from '@/lib/toast'

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const reduced = useReducedMotion()
  const [notification, setNotification] = useState<{
    id: number
    message: string
  } | null>(null)
  const nextId = useRef(0)
  const notify = useCallback((message: string) => {
    setNotification(message ? { id: ++nextId.current, message } : null)
  }, [])
  useEffect(() => {
    if (!notification) return
    const timer = setTimeout(() => setNotification(null), 6000)
    return () => clearTimeout(timer)
  }, [notification])
  return (
    <ToastContext value={notify}>
      {children}
      <div role="status" aria-live="polite" aria-atomic="true">
        {notification && (
          <m.div
            key={notification.id}
            className="toast"
            {...entrance(reduced, 0.16)}
          >
            <Icon name="check" />
            <span>{notificationMessage(notification.message)}</span>
            <button
              className="toast-dismiss"
              aria-label={t('a11y.dismiss')}
              onClick={() => setNotification(null)}
            >
              <Icon name="close" width="16" height="16" />
            </button>
          </m.div>
        )}
      </div>
    </ToastContext>
  )
}
