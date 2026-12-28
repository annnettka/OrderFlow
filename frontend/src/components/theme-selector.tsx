import { useTranslation } from 'react-i18next'
import { Menu, Dropdown } from '@/components/ui/menu'
import { Icon } from '@/components/icon'
import { useTheme, type ThemeMode } from '@/lib/theme'

export function ThemeSelector() {
  const { t } = useTranslation()
  const { mode, change, persistent } = useTheme()
  return (
    <>
      <Menu
        label={t('theme.title')}
        trigger={
          <button
            className="theme-trigger"
            aria-label={t('theme.title')}
            title={t('theme.title')}
          >
            <Icon
              name={
                mode === 'system' ? 'monitor' : mode === 'dark' ? 'moon' : 'sun'
              }
            />
            <span className="theme-name">{t('theme.' + mode)}</span>
          </button>
        }
      >
        <Dropdown.Label className="menu-label">
          {t('theme.title')}
        </Dropdown.Label>
        <Dropdown.RadioGroup
          value={mode}
          onValueChange={(value) => change(value as ThemeMode)}
        >
          {(['dark', 'light', 'system'] as const).map((value) => (
            <Dropdown.RadioItem key={value} value={value} className="menu-item">
              <Icon
                name={
                  value === 'system'
                    ? 'monitor'
                    : value === 'dark'
                      ? 'moon'
                      : 'sun'
                }
              />
              <span>{t('theme.' + value)}</span>
              <Dropdown.ItemIndicator className="menu-indicator">
                <Icon name="check" />
              </Dropdown.ItemIndicator>
            </Dropdown.RadioItem>
          ))}
        </Dropdown.RadioGroup>
      </Menu>
      {!persistent && (
        <span role="status" className="sr-only">
          {t('workspace.storageError')}
        </span>
      )}
    </>
  )
}
