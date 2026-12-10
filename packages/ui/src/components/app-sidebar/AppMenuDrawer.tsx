import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { Menu, X } from 'lucide-react'

import { useTranslation } from '@biofigure-lab/i18n/react'

import { cn } from '../../lib/cn'
import { AppSidebar, type AppSidebarProps } from './AppSidebar'

export type AppMenuDrawerProps = AppSidebarProps & {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AppMenuButton({ onClick, className }: { onClick: () => void; className?: string }) {
  const { t } = useTranslation('ui')
  return (
    <button
      type="button"
      aria-label={t('appMenu.menu')}
      onClick={onClick}
      className={cn('grid size-10 shrink-0 place-items-center rounded-full text-foreground transition-colors duration-(--duration-instant) hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none', className)}
    >
      <Menu className="size-5" aria-hidden="true" />
    </button>
  )
}

export function AppMenuDrawer({ open, onOpenChange, onSelect, className, ...sidebar }: AppMenuDrawerProps) {
  const { t } = useTranslation('ui')
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/35 transition-opacity duration-(--duration-base) data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <DialogPrimitive.Popup
          className={cn(
            'fixed inset-y-0 left-0 z-50 flex w-[min(300px,82vw)] flex-col bg-panel text-sm text-foreground shadow-xl outline-none',
            'transition-transform duration-(--duration-base) ease-enter data-ending-style:-translate-x-full data-starting-style:-translate-x-full motion-reduce:transition-none',
            className,
          )}
        >
          <DialogPrimitive.Title className="sr-only">{t('appMenu.menu')}</DialogPrimitive.Title>
          <DialogPrimitive.Close
            aria-label={t('appMenu.closeMenu')}
            className="absolute top-2.5 right-2.5 z-10 grid size-10 place-items-center rounded-full text-muted-foreground transition-colors duration-(--duration-instant) hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <X className="size-5" aria-hidden="true" />
          </DialogPrimitive.Close>
          <AppSidebar
            {...sidebar}
            onSelect={(id) => {
              onSelect(id)
              onOpenChange(false)
            }}
            className="h-full w-full border-r-0 pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] [&_a]:h-11 [&_a]:text-[15px] [&_button]:h-11 [&_button]:text-[15px]"
          />
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
