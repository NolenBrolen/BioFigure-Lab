import type { useTranslation } from '@biofigure-lab/i18n/react'

/** The `t` function of the `ui` namespace, for helpers that get it passed in (a name for a weight, a list of options). */
export type UiT = ReturnType<typeof useTranslation<'ui'>>['t']
