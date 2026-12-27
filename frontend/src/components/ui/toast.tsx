import { useEffect, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { ToastContext } from '@/lib/toast'

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null)
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), 6000)
    return () => clearTimeout(timer)
  }, [message])
  return (
    <ToastContext value={setMessage}>
      {children}
      {message && (
        <div
          role="status"
          className="fixed right-4 bottom-4 z-50 flex max-w-sm items-center gap-4 rounded-xl border border-emerald-200 bg-card p-4 text-sm shadow-lg"
        >
          <span className="text-emerald-700" aria-hidden="true">
            ✓
          </span>
          <span>{message}</span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Dismiss notification"
            onClick={() => setMessage(null)}
          >
            ×
          </Button>
        </div>
      )}
    </ToastContext>
  )
}
