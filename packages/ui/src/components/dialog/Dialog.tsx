import { useTranslation } from '@biofigure-lab/i18n/react'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { cva } from 'class-variance-authority'
import { X } from 'lucide-react'
import { useRef, type ReactElement, type ReactNode } from 'react'

import { cn } from '../../lib/cn'
import { useVisualViewportLayer } from '../../lib/use-visual-viewport-layer'

export type DialogPlacement = 'center' | 'side' | 'sheet'
export type DialogSize = 'narrow' | 'default' | 'wide'

const popupVariants = cva(
  [
    'fixed z-50 flex flex-col bg-panel text-sm text-foreground shadow-xl outline-none',
    'transition-[opacity,scale,translate,width] [transition-duration:var(--duration-base),var(--duration-base),var(--duration-base),200ms] ease-enter data-ending-style:opacity-0 data-starting-style:opacity-0',
  ],
  {
    variants: {
      placement: {
        center: 'top-1/2 left-1/2 max-h-[calc(100dvh-2rem)] -translate-1/2 rounded-lg border data-ending-style:scale-95 data-starting-style:scale-95',
        side: 'top-0 right-0 h-full w-[28rem] max-w-full border-l data-ending-style:translate-x-full data-starting-style:translate-x-full',
        sheet: 'inset-x-0 bottom-0 max-h-[94dvh] w-full rounded-t-[22px] border-t data-ending-style:translate-y-full data-ending-style:opacity-100 data-starting-style:translate-y-full data-starting-style:opacity-100',
      },
      size: {
        narrow: '',
        default: '',
        wide: '',
      },
    },
    compoundVariants: [
      { placement: 'center', size: 'narrow', className: 'w-[min(26rem,calc(100vw-2rem))]' },
      { placement: 'center', size: 'default', className: 'w-[min(36rem,calc(100vw-2rem))]' },
      { placement: 'center', size: 'wide', className: 'w-[min(64rem,calc(100vw-2rem))]' },
    ],
    defaultVariants: {
      size: 'default',
    },
  },
)

export type DialogProps = {
  title: string
  description?: ReactNode
  trigger?: ReactElement
  open?: boolean
  onOpenChange?: (open: boolean) => void
  actions?: ReactNode
  children?: ReactNode
  placement?: DialogPlacement
  headerExtra?: ReactNode
  className?: string
  size?: DialogSize
  closeLabel?: string
  keyboardAware?: boolean
  initialFocus?: DialogPrimitive.Popup.Props['initialFocus']
  tip?: string
}

export const DialogClose = DialogPrimitive.Close

const CONTROLS = ':is(input:not([type=hidden]):not([type=file]), textarea, select, button, a[href], [tabindex]):not(:disabled):not([tabindex="-1"])'

function KeyboardLayer({ children }: { children: (keyboardUp: boolean) => ReactNode }) {
  const layer = useRef<HTMLDivElement>(null)
  const keyboardUp = useVisualViewportLayer(layer)
  return (
    <div ref={layer} className="pointer-events-none fixed inset-x-0 top-0 bottom-0 z-50 flex flex-col justify-end">
      <span aria-hidden="true" className="absolute inset-x-0 top-full h-screen bg-panel" />
      {children(keyboardUp)}
    </div>
  )
}

export function Dialog({ title, description, trigger, open, onOpenChange, actions, children, placement = 'center', size = 'default', initialFocus, headerExtra, className, keyboardAware = false, closeLabel, tip }: DialogProps) {
  const { t } = useTranslation('ui')
  const side = placement === 'side'
  const sheet = placement === 'sheet'
  const popup = useRef<HTMLDivElement>(null)
  const firstControl = (openType: string) => {
    if (openType === 'touch' || window.matchMedia?.('(pointer: coarse)')?.matches) return popup.current
    return popup.current?.querySelector<HTMLElement>('[data-autofocus]') ?? popup.current?.querySelector<HTMLElement>(`[data-dialog-content] ${CONTROLS}`) ?? true
  }
  const renderPopup = (keyboardUp = false, layered = false) => (
    <DialogPrimitive.Popup ref={popup} data-feature-tip={tip} initialFocus={initialFocus ?? firstControl} className={cn(popupVariants({ placement, size }), layered && 'pointer-events-auto relative inset-auto', className)}>
      {sheet && <span className="mx-auto mt-2 mb-1 h-1.5 w-10 shrink-0 rounded-full bg-border-strong" aria-hidden="true" />}
      <div className={cn('flex items-start justify-between gap-3', sheet ? 'items-center px-4 pt-1 pb-2' : side ? 'border-b p-4' : 'px-6 pt-6 max-md:px-4')}>
        <div className="min-w-0">
          <DialogPrimitive.Title className={cn('text-base font-semibold', sheet && 'text-[17px]')}>{title}</DialogPrimitive.Title>
          {description && <DialogPrimitive.Description className={cn('mt-1 text-muted-foreground', sheet && 'mt-0 truncate text-[13px]')}>{description}</DialogPrimitive.Description>}
        </div>
        <DialogPrimitive.Close
          aria-label={closeLabel ?? t('common.close')}
          className={cn(
            'grid shrink-0 place-items-center text-muted-foreground transition-colors duration-(--duration-instant) hover:bg-accent hover:text-foreground',
            sheet ? 'size-10 rounded-full bg-muted' : 'tap-area size-6 rounded-sm',
          )}
        >
          <X className={sheet ? 'size-5' : 'size-4'} strokeWidth={1.75} aria-hidden="true" />
        </DialogPrimitive.Close>
      </div>
      {headerExtra}
      {(children !== undefined || side) && (
        <div data-dialog-content="" className={cn('flex min-h-0 flex-col gap-4 overflow-y-auto', sheet ? 'flex-1 gap-0 px-4 pb-3' : side ? 'flex-1 p-4' : 'px-6 pt-5 max-md:px-4', !actions && !side && !sheet && 'pb-6 max-md:pb-4')}>
          {children}
        </div>
      )}
      {actions && (
        <div
          data-dialog-content=""
          className={cn(
            'flex justify-end gap-2',
            sheet
              ? cn('shrink-0 flex-col border-t bg-panel px-4 pt-3', keyboardUp ? 'pb-2' : 'pb-[max(14px,env(safe-area-inset-bottom))]')
              : side
                ? 'border-t p-4'
                : 'px-6 pt-7 pb-6 max-md:px-4 max-md:pt-5 max-md:pb-4',
          )}
        >
          {actions}
        </div>
      )}
    </DialogPrimitive.Popup>
  )
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogPrimitive.Trigger render={trigger} />}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop
          className={cn(
            'fixed inset-0 z-50 transition-opacity duration-(--duration-base) data-ending-style:opacity-0 data-starting-style:opacity-0',
            side ? 'bg-black/10' : sheet ? 'bg-black/40' : 'bg-black/30',
          )}
        />
        {sheet && keyboardAware ? <KeyboardLayer>{(keyboardUp) => renderPopup(keyboardUp, true)}</KeyboardLayer> : renderPopup()}
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
