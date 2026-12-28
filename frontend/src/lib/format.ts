import i18n from '@/lib/i18n'

export function formatMoney(
  amount: string,
  currency: string,
  locale = i18n.language || 'en',
) {
  const [whole = '0', fraction = ''] = amount.split('.')
  const parts = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).formatToParts(BigInt(whole))
  return parts
    .map((part) =>
      part.type === 'fraction' ? fraction.padEnd(2, '0') : part.value,
    )
    .join('')
}

export function formatDate(value: string, locale = i18n.language || 'en') {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(new Date(value))
}

export function formatNumber(value: number, locale = i18n.language || 'en') {
  return new Intl.NumberFormat(locale).format(value)
}
