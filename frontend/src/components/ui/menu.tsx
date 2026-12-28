import * as Dropdown from '@radix-ui/react-dropdown-menu'
import * as m from 'motion/react-m'
import { AnimatePresence, useReducedMotion } from 'motion/react'
import { useState, type ReactNode, type ReactElement } from 'react'
import { entrance } from '@/lib/motion'

export { Dropdown }
export function Menu({
  trigger,
  label,
  children,
  className = '',
}: {
  trigger: ReactElement
  label: string
  children: ReactNode
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const reduced = useReducedMotion()
  return (
    <Dropdown.Root open={open} onOpenChange={setOpen} modal={false}>
      <Dropdown.Trigger asChild>{trigger}</Dropdown.Trigger>
      <AnimatePresence>
        {open && (
          <Dropdown.Portal forceMount>
            <Dropdown.Content
              forceMount
              asChild
              align="end"
              sideOffset={8}
              collisionPadding={12}
              aria-label={label}
            >
              <m.div
                className={'workspace-menu ' + className}
                {...entrance(reduced, 0.14)}
                exit={{
                  opacity: 0,
                  transition: { duration: reduced ? 0 : 0.1 },
                }}
              >
                {children}
              </m.div>
            </Dropdown.Content>
          </Dropdown.Portal>
        )}
      </AnimatePresence>
    </Dropdown.Root>
  )
}
