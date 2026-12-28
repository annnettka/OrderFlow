import * as Dialog from '@radix-ui/react-dialog'
import * as m from 'motion/react-m'
import { AnimatePresence, useReducedMotion } from 'motion/react'
import type { ReactNode, RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/icon'

export function WorkspaceDialog({
  open,
  close,
  title,
  description,
  children,
  returnFocus,
  drawer = false,
}: {
  open: boolean
  close: () => void
  title: string
  description: string
  children: ReactNode
  returnFocus: RefObject<HTMLElement | null>
  drawer?: boolean
}) {
  const { t } = useTranslation()
  const reduced = useReducedMotion()
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!value) close()
      }}
    >
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay forceMount asChild>
              <m.div
                className="workspace-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.16 }}
              />
            </Dialog.Overlay>
            <Dialog.Content
              forceMount
              asChild
              onCloseAutoFocus={(event) => {
                event.preventDefault()
                returnFocus.current?.focus()
              }}
            >
              <m.section
                className={
                  drawer ? 'workspace-dialog filter-drawer' : 'workspace-dialog'
                }
                initial={
                  reduced
                    ? false
                    : { opacity: 0, ...(drawer ? { x: 20 } : { y: 8 }) }
                }
                animate={{ opacity: 1, x: 0, y: 0 }}
                exit={{
                  opacity: 0,
                  ...(drawer ? { x: reduced ? 0 : 20 } : {}),
                }}
                transition={{ duration: reduced ? 0 : 0.18 }}
              >
                <div className="dialog-heading">
                  <Dialog.Title>{title}</Dialog.Title>
                  <Dialog.Description>{description}</Dialog.Description>
                </div>
                {children}
                <Dialog.Close asChild>
                  <button
                    className="dialog-close"
                    aria-label={t('common.close')}
                  >
                    <Icon name="close" />
                  </button>
                </Dialog.Close>
              </m.section>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}
