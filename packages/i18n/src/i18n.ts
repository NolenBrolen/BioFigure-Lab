import i18next, { type ParseKeys, type ResourceNamespaceMap } from 'i18next'
import { initReactI18next } from 'react-i18next'

import { DEFAULT_LANGUAGE, initialLanguage, isDevelopment, PSEUDO_LANGUAGE, saveLanguage, SUPPORTED_LANGUAGES, type SupportedLanguage } from './languages'
import { pseudoizeAll, type Texts } from './pseudo'
import { resources } from './resources'

/** The one i18next instance: the editor, the website and the UI components all use it. */
export const i18n = i18next.createInstance()

export type Language = SupportedLanguage | typeof PSEUDO_LANGUAGE

const english: Record<string, Texts> = {}
let pseudoOn = false
let started = false

function addPseudo(namespace: string) {
  const texts = english[namespace]
  if (texts) i18n.addResourceBundle(PSEUDO_LANGUAGE, namespace, pseudoizeAll(texts), true, true)
}

/**
 * Adds a namespace's texts. The shared namespaces (`editor`, `ui`) are registered by this package itself;
 * text that belongs to private code (the website, accounts, sync) is registered by that code, from a file
 * in a private folder, so it never ends up in the public release.
 */
export function registerTexts(namespace: string, byLanguage: Partial<Record<SupportedLanguage, Texts>>) {
  initI18n(DEFAULT_LANGUAGE)
  for (const [language, texts] of Object.entries(byLanguage)) {
    i18n.addResourceBundle(language, namespace, texts, true, true)
    if (language === DEFAULT_LANGUAGE) english[namespace] = texts
  }
  if (pseudoOn) addPseudo(namespace)
}

/** Starts i18next once (safe to call again). Texts are bundled, so it is ready straight away. */
export function initI18n(language: Language = initialLanguage()) {
  if (started) return i18n
  started = true
  void i18n.use(initReactI18next).init({
    lng: DEFAULT_LANGUAGE,
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: [...SUPPORTED_LANGUAGES, PSEUDO_LANGUAGE],
    defaultNS: 'editor',
    ns: Object.keys(resources.en),
    resources,
    initAsync: false,
    interpolation: { escapeValue: false }, // React escapes already
    react: { useSuspense: false },
  })
  for (const [namespace, texts] of Object.entries(resources.en)) english[namespace] = texts
  if (language !== DEFAULT_LANGUAGE) void setLanguage(language)
  return i18n
}

/** Switches the language at runtime, no reload needed: every component using `useTranslation` redraws. */
export function setLanguage(language: Language) {
  initI18n(DEFAULT_LANGUAGE)
  if (language === PSEUDO_LANGUAGE) {
    if (!isDevelopment()) return Promise.resolve()
    pseudoOn = true
    for (const namespace of Object.keys(english)) addPseudo(namespace)
  }
  return i18n.changeLanguage(language)
}

/** The language menu's choice: switches at once and remembers it on this device for the next visit. */
export function chooseLanguage(language: SupportedLanguage) {
  saveLanguage(language)
  return setLanguage(language)
}

export const currentLanguage = (): Language => (i18n.resolvedLanguage ?? DEFAULT_LANGUAGE) as Language

/** The language code to give `Intl` and `toLocale...String`. */
export const currentLocale = (): string => (currentLanguage() === PSEUDO_LANGUAGE ? DEFAULT_LANGUAGE : currentLanguage())

/**
 * A `t` fixed to one namespace, for plain TypeScript and Astro frontmatter: `const t = tFor('site')`.
 * With a language it answers in that language whatever the global one is (the website's build draws German pages
 * and English pages from the same process).
 */
export function tFor<N extends keyof ResourceNamespaceMap>(namespace: N, language?: SupportedLanguage) {
  return (key: ParseKeys<N>, options?: Record<string, unknown>): string =>
    (i18n.t as unknown as (key: string, options: object) => string)(String(key), { ns: namespace, ...(language ? { lng: language } : {}), ...options })
}

const fixedInstances: Partial<Record<SupportedLanguage, typeof i18n>> = {}
/** An i18next instance fixed to one language (it shares the texts), for `I18nextProvider`: a page drawn at build time keeps its language. */
export function i18nFor(language: SupportedLanguage) {
  initI18n(DEFAULT_LANGUAGE)
  return (fixedInstances[language] ??= i18n.cloneInstance({ lng: language }))
}

/** Translate outside React (plain TypeScript). Inside components use `useTranslation`. */
export const t: typeof i18n.t = i18n.t.bind(i18n)
