import './types'

import { initI18n } from './i18n'

export { chooseLanguage, currentLanguage, currentLocale, i18n, i18nFor, initI18n, registerTexts, setLanguage, t, tFor, type Language } from './i18n'
export { formatDate, formatNumber, parseNumber } from './format'
export { DEFAULT_LANGUAGE, initialLanguage, LANGUAGE_KEY, pickLanguage, PSEUDO_LANGUAGE, savedLanguage, SUPPORTED_LANGUAGES, type SupportedLanguage } from './languages'
export { pseudoize, pseudoizeAll, type Texts } from './pseudo'
export { resources } from './resources'

initI18n()
