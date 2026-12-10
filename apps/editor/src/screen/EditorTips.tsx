import { useTranslation } from '@biofigure-lab/i18n/react'
import { FeatureTips, type FeatureTip } from '@biofigure-lab/ui/components/feature-tips/FeatureTips'
import { useState } from 'react'

export const SEEN_TIPS_KEY = 'biofigure-lab:seen-tips'

const TEXT_TIPS = ['new-figure-dialog', 'icon-collections', 'add-frame', 'more-graphs', 'chart-data', 'blocks', 'sequences'] as const
type TextTip = (typeof TEXT_TIPS)[number]
export type TipId = TextTip | 'new-figure'
const FOLLOWS: Partial<Record<TipId, TipId>> = { sequences: 'blocks' }
const OPENS_ITSELF: readonly TipId[] = ['new-figure-dialog', 'sequences']
const OPEN_DELAY: Partial<Record<TipId, number>> = { 'new-figure-dialog': 2000 }
const hasText = (id: TipId): id is TextTip => (TEXT_TIPS as readonly string[]).includes(id)

export function loadSeenTips(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SEEN_TIPS_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

function saveSeenTips(seen: readonly string[]) {
  try {
    localStorage.setItem(SEEN_TIPS_KEY, JSON.stringify(seen))
  } catch {
    return
  }
}

export function EditorTips({ ids }: { ids: readonly TipId[] }) {
  const { t } = useTranslation()
  const [seen, setSeen] = useState(loadSeenTips)
  const tips: FeatureTip[] = ids
    .filter((id) => {
      const before = FOLLOWS[id]
      return before === undefined || seen.includes(before)
    })
    .map((id) => (hasText(id) ? { id, title: t(`tips.${id}.title`), body: t(`tips.${id}.body`), opensItself: OPENS_ITSELF.includes(id), openDelay: OPEN_DELAY[id] } : { id }))
  return (
    <FeatureTips
      tips={tips}
      seen={seen}
      onSeen={(id) => {
        const next = [...loadSeenTips().filter((each) => each !== id), id]
        saveSeenTips(next)
        setSeen(next)
      }}
    />
  )
}
