import { useTranslation } from '@biofigure-lab/i18n/react'
import { useEffect, useState } from 'react'

import { cachedIconTexts, loadIconTexts, type IconTexts } from '../editor/icon-texts'

export function useIconTexts(): IconTexts | undefined {
  const { i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'en'
  const [loaded, setLoaded] = useState<{ language: string; texts: IconTexts | undefined }>()
  useEffect(() => {
    let current = true
    void loadIconTexts(language).then((texts) => {
      if (current) setLoaded({ language, texts })
    })
    return () => {
      current = false
    }
  }, [language])
  return cachedIconTexts(language) ?? (loaded?.language === language ? loaded.texts : undefined)
}
