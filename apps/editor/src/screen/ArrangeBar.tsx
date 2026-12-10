import { useTranslation } from '@biofigure-lab/i18n/react'
import { IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { DropdownMenu } from '@biofigure-lab/ui/components/menu/Menu'
import { MoreHorizontal } from 'lucide-react'
import { Fragment } from 'react'

import { alignBarActions, type Commands } from '../editor/canvas-actions'
import type { SelectionInfo } from '../editor/FigureCanvas'

export function ArrangeBar({ selection, commands }: { selection: SelectionInfo; commands: Commands }) {
  const { t } = useTranslation()
  const actions = alignBarActions(selection, commands)
  return (
    <div role="group" aria-label={t('arrange.align')} className="flex items-center gap-1">
      {[actions.slice(0, 3), actions.slice(3, 6), actions.slice(6)].map((group, index) => (
        <Fragment key={index}>
          {index > 0 && <div aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-border" />}
          {group.map(({ label, icon, disabled, disabledReason, onClick }) => icon && <IconButton key={label} icon={icon} label={label} disabled={disabled} disabledReason={disabledReason} onClick={onClick} />)}
        </Fragment>
      ))}
      <div className="mx-1 h-5 w-px shrink-0 bg-border" />
      <DropdownMenu sections={[{ label: t('arrange.align'), showLabel: true, layout: 'tiles', actions }]} trigger={<IconButton icon={MoreHorizontal} label={t('arrange.more')} />} />
    </div>
  )
}
