import { useTranslation } from '@biofigure-lab/i18n/react'
import type { ComponentType, MouseEvent, ReactNode } from 'react'

import { cn } from '../../lib/cn'

export type AppPage = {
  id: string
  label: string
  /** Short name for the phone tab bar. */
  short?: string
  icon: ComponentType<{ className?: string }>
  href: string
  /** A small count after the name, e.g. icons left to check. */
  badge?: string
}

export type AppSidebarProps = {
  /** The logo and name at the top. */
  brand: ReactNode
  pages: readonly AppPage[]
  value: string
  onSelect: (id: string) => void
  /** A box under the pages (e.g. arena progress). */
  children?: ReactNode
  /** Under a small heading at the bottom, e.g. Help links. */
  footer?: { heading: string; items: ReactNode }
  className?: string
}

const plainClick = (event: MouseEvent) => event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey

export const sidebarRowClass = 'flex h-9 items-center gap-2.5 rounded-md px-2 text-sm font-medium transition-colors duration-(--duration-instant) focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&_svg]:size-4 [&_svg]:shrink-0'

export function AppSidebar({ brand, pages, value, onSelect, children, footer, className }: AppSidebarProps) {
  const { t } = useTranslation('ui')
  return (
    <aside className={cn('flex w-60 shrink-0 flex-col gap-1 overflow-y-auto border-r bg-panel p-3', className)}>
      <div className="mb-3 px-2 pt-1">{brand}</div>
      <nav aria-label={t('appMenu.pages')} className="flex flex-col gap-1">
        {pages.map(({ id, label, icon: Icon, href, badge }) => {
          const on = id === value
          return (
            <a
              key={id}
              href={href}
              aria-current={on ? 'page' : undefined}
              onClick={(event) => {
                if (!plainClick(event)) return
                event.preventDefault()
                onSelect(id)
              }}
              className={cn(sidebarRowClass, on ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground')}
            >
              <Icon aria-hidden="true" />
              {label}
              {badge && <span className="ml-auto rounded-full bg-primary-subtle px-1.5 text-2xs font-semibold text-primary-subtle-foreground tabular-nums">{badge}</span>}
            </a>
          )
        })}
      </nav>
      {children && <div className="mt-4">{children}</div>}
      {footer && (
        <div className="mt-auto flex flex-col gap-1 pt-6">
          <p className="px-2 text-2xs font-semibold tracking-wide text-muted-foreground uppercase">{footer.heading}</p>
          {footer.items}
        </div>
      )}
    </aside>
  )
}
