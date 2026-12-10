import { BR, DE, ES, FR, GB, RU, UA } from 'country-flag-icons/react/3x2'

import { cn } from '../../lib/cn'

export type LanguageCode = 'en' | 'de' | 'es' | 'fr' | 'pt' | 'ru' | 'uk'

export type MenuLanguage = {
  code: LanguageCode
  flag: typeof GB
  /** Listed but not available yet. */
  soon?: boolean
}

export const LANGUAGES: readonly MenuLanguage[] = [
  { code: 'en', flag: GB },
  { code: 'de', flag: DE },
  { code: 'es', flag: ES },
  { code: 'fr', flag: FR },
  { code: 'pt', flag: BR },
  { code: 'ru', flag: RU },
  { code: 'uk', flag: UA },
]

export function Flag({ language }: { language: MenuLanguage }) {
  const Svg = language.flag
  return <Svg aria-hidden="true" className={cn('h-3.5! w-5! shrink-0 rounded-[3px] ring-1 ring-foreground/15')} />
}
