import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '@/locales/en.json'
import uk from '@/locales/uk.json'
import de from '@/locales/de.json'
import pl from '@/locales/pl.json'
import es from '@/locales/es.json'
import fr from '@/locales/fr.json'

export const languages = [
  { code: 'en', name: 'English' },
  { code: 'uk', name: 'Українська' },
  { code: 'de', name: 'Deutsch' },
  { code: 'pl', name: 'Polski' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
] as const
export const languageStorageKey = 'orderflow.language'
export function savedLanguage() {
  try {
    const saved = localStorage.getItem(languageStorageKey)
    return languages.find(({ code }) => code === saved)?.code ?? 'en'
  } catch {
    return 'en'
  }
}
export const localeResources = { en, uk, de, pl, es, fr }
void i18n.use(initReactI18next).init({
  resources: Object.fromEntries(
    Object.entries(localeResources).map(([code, translation]) => [
      code,
      { translation },
    ]),
  ),
  lng: savedLanguage(),
  fallbackLng: 'en',
  supportedLngs: languages.map(({ code }) => code),
  initAsync: false,
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
})
function applyLanguage(language: string) {
  document.documentElement.lang = language
  try {
    localStorage.setItem(languageStorageKey, language)
  } catch {
    /* Storage can be disabled. */
  }
}
i18n.on('languageChanged', applyLanguage)
document.documentElement.lang = i18n.language || 'en'
export default i18n

export function validationMessage(field: string, message: string) {
  const key = Object.entries(en.validation).find(
    ([, english]) => english === message,
  )?.[0]
  if (key) return i18n.t(`validation.${key}`)
  if (i18n.language === 'en') return message
  return i18n.t(`validation.${field === 'totalAmount' ? 'amount' : field}`)
}
export function notificationMessage(message: string) {
  return message === en.create.success || message === 'create.success'
    ? i18n.t('create.success')
    : message
}
