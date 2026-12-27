import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { ToastContext } from '@/lib/toast'

export function ToastProvider({ children }: { children: ReactNode }) {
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
          <div
            key={notification.id}
            className="fixed right-4 bottom-4 z-50 flex max-w-sm items-center gap-4 rounded-xl border border-emerald-200 bg-card p-4 text-sm shadow-lg"
          >
            <span className="text-emerald-700" aria-hidden="true">
              ✓
            </span>
            <span>{notification.message}</span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Dismiss notification"
              onClick={() => setNotification(null)}
            >
              ×
            </Button>
          </div>
        )}
      </div>
    </ToastContext>
  )
}
