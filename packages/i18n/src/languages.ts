/** Languages people can pick. Add a code here and a folder in `locales/` to add a language. */
export const SUPPORTED_LANGUAGES = ['en', 'de', 'es', 'fr', 'pt', 'ru', 'uk'] as const
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number]

export const DEFAULT_LANGUAGE: SupportedLanguage = 'en'

/**
 * The made-up language for checking that nothing is left untranslated and that longer texts still fit:
 * English with accents, about a third longer, in brackets. Never offered to people; only `?lang=pseudo`
 * and the debug panel switch to it, and only in development. "en-XA" is the standard code for it, and it
 * keeps English plural rules.
 */
export const PSEUDO_LANGUAGE = 'en-XA'

/** The first of the browser's languages we support (`de-AT` matches `de`), else English. */
export function pickLanguage(browserLanguages: readonly string[] | undefined): SupportedLanguage {
  for (const tag of browserLanguages ?? []) {
    const base = tag.toLowerCase().split('-')[0]
    const found = SUPPORTED_LANGUAGES.find((code) => code === base)
    if (found) return found
  }
  return DEFAULT_LANGUAGE
}

export function isDevelopment(): boolean {
  return (import.meta as { env?: { DEV?: boolean } }).env?.DEV === true
}

const page = globalThis as { location?: { search: string }; navigator?: { languages?: readonly string[] }; localStorage?: Pick<Storage, 'getItem' | 'setItem'> }

/** Where this device remembers the language someone picked in the language menu. */
export const LANGUAGE_KEY = 'biofigure-lab:language'

/** The language picked on this device earlier, if any and still supported. Storage can be blocked, so the access is guarded. */
export function savedLanguage(): SupportedLanguage | undefined {
  try {
    const saved = page.localStorage?.getItem(LANGUAGE_KEY)
    return SUPPORTED_LANGUAGES.find((code) => code === saved)
  } catch {
    return undefined
  }
}

/** Remembers the picked language on this device. Storage blocked: it just isn't remembered. */
export function saveLanguage(language: SupportedLanguage) {
  try {
    page.localStorage?.setItem(LANGUAGE_KEY, language)
  } catch {
  }
}

/** The language to start in: `?lang=pseudo` (development only), else the one picked earlier on this device, else the browser's choice. */
export function initialLanguage(): SupportedLanguage | typeof PSEUDO_LANGUAGE {
  if (page.location && isDevelopment()) {
    const asked = new URLSearchParams(page.location.search).get('lang')
    if (asked === 'pseudo' || asked === PSEUDO_LANGUAGE) return PSEUDO_LANGUAGE
  }
  return savedLanguage() ?? pickLanguage(page.navigator?.languages)
}
