import * as m from 'motion/react-m'
import { useState } from 'react'
import * as Dropdown from '@radix-ui/react-dropdown-menu'
import { AnimatePresence, useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { languages } from '@/lib/i18n'
import { entrance } from '@/lib/motion'
import { Icon } from '@/components/icon'

export function LanguageSelector() {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const reduced = useReducedMotion()
  const selected =
    languages.find((language) => language.code === i18n.language) ??
    languages[0]
  return (
    <Dropdown.Root open={open} onOpenChange={setOpen} modal={false}>
      <Dropdown.Trigger asChild>
        <button className="language-trigger" aria-label={t('a11y.language')}>
          <Icon name="globe" />
          <span className="language-name">{selected.name}</span>
          <span className="language-code">{selected.code.toUpperCase()}</span>
          <Icon name="chevron" className="language-chevron" />
        </button>
      </Dropdown.Trigger>
      <AnimatePresence>
        {open && (
          <Dropdown.Portal forceMount>
            <Dropdown.Content
              forceMount
              asChild
              align="end"
              sideOffset={10}
              collisionPadding={16}
            >
              <m.div
                className="language-menu"
                {...entrance(reduced, 0.14)}
                exit={{
                  opacity: 0,
                  transition: { duration: reduced ? 0 : 0.1 },
                }}
              >
                <Dropdown.Label className="eyebrow language-label">
                  {t('a11y.language')}
                </Dropdown.Label>
                <Dropdown.RadioGroup
                  value={i18n.language}
                  onValueChange={(language) => {
                    void i18n.changeLanguage(language)
                  }}
                >
                  {languages.map((language) => (
                    <Dropdown.RadioItem
                      key={language.code}
                      value={language.code}
                      className="language-option"
                    >
                      <span lang={language.code}>{language.name}</span>
                      <Dropdown.ItemIndicator>
                        <Icon name="check" width="16" height="16" />
                      </Dropdown.ItemIndicator>
                    </Dropdown.RadioItem>
                  ))}
                </Dropdown.RadioGroup>
              </m.div>
            </Dropdown.Content>
          </Dropdown.Portal>
        )}
      </AnimatePresence>
    </Dropdown.Root>
  )
}
