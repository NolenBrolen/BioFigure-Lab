import { chooseLanguage, SUPPORTED_LANGUAGES, type SupportedLanguage } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { ChevronDown, Globe } from 'lucide-react'

import { Button } from '../button/Button'
import { IconButton } from '../icon-button/IconButton'
import { DropdownMenu } from '../menu/Menu'
import { Flag, LANGUAGES, type LanguageCode } from './languages'

export function LanguageMenu({ look = 'icon' }: { look?: 'icon' | 'text' } = {}) {
  const { t, i18n } = useTranslation('language')
  const current: SupportedLanguage = SUPPORTED_LANGUAGES.find((code) => code === i18n.resolvedLanguage) ?? 'en'
  const name = (code: LanguageCode) => t(`names.${code}`, { lng: code })
  return (
    <DropdownMenu
      side="bottom"
      align="end"
      trigger={
        look === 'text' ? (
          <Button variant="ghost" className="gap-1 px-1.5 hover:bg-transparent">
            <Globe aria-hidden="true" className="size-[18px]" />
            <span className="sr-only">{t('menu.language')}</span>{' '}
            <span className="mr-0.5">{current.toUpperCase()}</span>
            <ChevronDown aria-hidden="true" className="size-3.5" />
          </Button>
        ) : (
          <IconButton icon={Globe} label={t('menu.language')} />
        )
      }
      sections={[
        {
          label: t('menu.language'),
          actions: LANGUAGES.map((language) => ({
            label: name(language.code),
            lead: <Flag language={language} />,
            current: language.code === current,
            disabled: language.soon,
            badge: language.soon ? t('comingSoon') : undefined,
            onClick: language.soon ? undefined : () => void chooseLanguage(language.code),
          })),
        },
      ]}
    />
  )
}
