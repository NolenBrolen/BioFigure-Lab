import { useTranslation } from '@biofigure-lab/i18n/react'
import { Tabs as TabsPrimitive } from '@base-ui/react/tabs'
import type { ComponentType, ReactNode } from 'react'

import { cn } from '../../lib/cn'
import { Tooltip } from '../tooltip/Tooltip'

export type Tool = {
  id: string
  /** The tool's name, shown in the tooltip and read by screen readers. */
  label: string
  /** A Lucide icon, or any component that takes a className. */
  icon: ComponentType<{ className?: string }>
  /** The key or keys that turn the tool on, like "T" or "R, O"; shown after the name in the tooltip. */
  shortcut?: string
  /** What the left panel shows for this tool. Leave out for a placeholder. */
  panel?: ReactNode
  /** Keep the panel on the page, hidden, while another tool is open: for a panel that is slow to build or should keep its scroll and search (the icon library). */
  keepMounted?: boolean
  tip?: string
}

export type ToolRailProps = {
  tools: readonly Tool[]
  /** The picked tool's id. Leave out to let the rail keep track itself. */
  value?: string
  /** The tool picked at the start. Defaults to the first one. */
  defaultValue?: string
  onValueChange?: (id: string) => void
  /** The already open tool was clicked again. Needs `value`. */
  onReselect?: (id: string) => void
  /** The rail's name for screen readers. */
  label?: string
  /** The tools and their panels are off for now; says why, in a tooltip over them. */
  disabledReason?: string
  className?: string
}

export function ToolRail({ tools, value, defaultValue, onValueChange, onReselect, label, disabledReason, className }: ToolRailProps) {
  const { t } = useTranslation('ui')
  return (
    <TabsPrimitive.Root
      orientation="vertical"
      value={value}
      defaultValue={defaultValue ?? tools[0]?.id}
      onValueChange={(next, details) => {
        if (disabledReason) return details.cancel()
        onValueChange?.(String(next))
      }}
      className={cn('flex min-h-0 gap-px bg-border', className)}
    >
      <TabsPrimitive.List aria-label={label ?? t('toolRail.tools')} className="flex w-(--rail-width) shrink-0 flex-col items-center gap-1 bg-panel py-2">
        {tools.map(({ id, label: name, icon: Icon, shortcut, tip }) => (
          <Tooltip key={id} label={disabledReason ?? (shortcut ? `${name} (${shortcut})` : name)} side="right" closeOnClick={!disabledReason}>
            <TabsPrimitive.Tab
              value={id}
              onClick={() => {
                if (id === value && !disabledReason) onReselect?.(id)
              }}
              aria-label={name}
              data-feature-tip={tip}
              aria-disabled={disabledReason ? true : undefined}
              aria-keyshortcuts={shortcut?.replace(/, /g, ' ')}
              className={cn(
                'group grid size-14 place-items-center rounded-lg text-muted-foreground outline-none',
                'transition-colors duration-(--duration-instant) hover:bg-muted hover:text-foreground',
                'focus-visible:ring-2 focus-visible:ring-ring data-active:bg-muted data-active:text-foreground',
                disabledReason && 'cursor-not-allowed opacity-40',
              )}
            >
              <span className="grid size-9 place-items-center rounded-md group-data-active:bg-primary group-data-active:text-primary-foreground">
                <Icon className="size-5" />
              </span>
            </TabsPrimitive.Tab>
          </Tooltip>
        ))}
      </TabsPrimitive.List>
      <Tooltip label={disabledReason ?? ''} side="right" disabled={!disabledReason} closeOnClick={false}>
        <div className={cn('flex min-h-0 min-w-0 flex-1 flex-col bg-panel', disabledReason && 'cursor-not-allowed')}>
          <div className={cn('flex min-h-0 min-w-0 flex-1 flex-col', disabledReason && 'opacity-40')} inert={disabledReason ? true : undefined}>
            {tools.map((tool) => (
              <TabsPrimitive.Panel key={tool.id} value={tool.id} keepMounted={tool.keepMounted} className="flex min-h-0 min-w-0 flex-1 flex-col bg-panel outline-none data-ending-style:hidden">
                {tool.panel ?? <ToolPlaceholder label={tool.label} />}
              </TabsPrimitive.Panel>
            ))}
          </div>
        </div>
      </Tooltip>
    </TabsPrimitive.Root>
  )
}

/** Shown for a tool that has no panel yet. */
export function ToolPlaceholder({ label }: { label: string }) {
  const { t } = useTranslation('ui')
  return (
    <div className="flex flex-col gap-2 p-4">
      <h2 className="section-label">{label}</h2>
      <p className="text-muted-foreground">{t('toolRail.comingSoon')}</p>
    </div>
  )
}
