import { useTranslation } from 'react-i18next'
import { Menu, Dropdown } from '@/components/ui/menu'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/icon'
import {
  optionalColumns,
  defaultTableSettings,
  type TableSettings,
} from '@/lib/workspace'

export function ColumnSettings({
  settings,
  change,
}: {
  settings: TableSettings
  change: (value: TableSettings) => void
}) {
  const { t } = useTranslation()
  return (
    <Menu
      label={t('workspace.columns')}
      trigger={
        <Button variant="outline" size="sm">
          <Icon name="columns" />
          {t('workspace.columns')}
        </Button>
      }
    >
      <Dropdown.Label className="menu-label">
        {t('workspace.columns')}
      </Dropdown.Label>
      <p className="menu-note">{t('workspace.customerAlways')}</p>
      {optionalColumns.map((column) => (
        <Dropdown.CheckboxItem
          key={column}
          className="menu-item"
          checked={settings.columns.includes(column)}
          onSelect={(event) => event.preventDefault()}
          onCheckedChange={(checked) =>
            change({
              ...settings,
              columns: checked
                ? optionalColumns.filter(
                    (c) => c === column || settings.columns.includes(c),
                  )
                : settings.columns.filter((c) => c !== column),
            })
          }
        >
          <span>{t('common.' + column)}</span>
          <Dropdown.ItemIndicator className="menu-indicator">
            <Icon name="check" />
          </Dropdown.ItemIndicator>
        </Dropdown.CheckboxItem>
      ))}
      <Dropdown.Separator className="menu-separator" />
      <Dropdown.Item
        className="menu-item"
        onSelect={() =>
          change({ ...settings, columns: [...defaultTableSettings.columns] })
        }
      >
        {t('workspace.resetColumns')}
      </Dropdown.Item>
    </Menu>
  )
}
