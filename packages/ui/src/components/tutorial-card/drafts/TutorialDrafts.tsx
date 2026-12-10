import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

import { cn } from '../../../lib/cn'
import { dotSpot, placeTip, type Rect, type TipPlacement } from '../../feature-tips/tip-place'
import { CellBuddy } from '../../cell-buddy/CellBuddy'
import { SCENE, TARGETS, type TargetId } from './EditorScene'

type Tip = { target: TargetId; title: string; body: string }

export const TIPS: Tip[] = [
  { target: 'icon', title: 'Move and resize', body: 'Drag to move. Drag a corner to resize; hold Shift to keep the shape.' },
  { target: 'frame', title: 'Add frame', body: 'Puts the icon in a frame with a label underneath.' },
]

export type MascotStyle = 'pop' | 'corner' | 'slim' | 'rider'

const KEYFRAMES = `
@keyframes buddy-pop { 0% { transform: scale(0) rotate(-30deg) } 60% { transform: scale(1.15) rotate(8deg) } 100% { transform: scale(1) rotate(0) } }
@keyframes bubble-in { from { opacity: 0; transform: translateY(4px) scale(.96) } }
@keyframes buddy-slide { 0% { transform: translateY(120%) rotate(-12deg) } 70% { transform: translateY(-8%) rotate(4deg) } 100% { transform: translateY(0) rotate(0) } }
@keyframes buddy-wiggle { 0%, 100% { transform: rotate(0) } 20% { transform: rotate(-14deg) } 40% { transform: rotate(10deg) } 60% { transform: rotate(-6deg) } 80% { transform: rotate(3deg) } }
@keyframes buddy-bob { 0%, 100% { transform: translate(-50%, -50%) } 50% { transform: translate(-50%, calc(-50% - 3px)) } }
@keyframes buddy-blink-kf { 0%, 92%, 100% { transform: scaleY(1) } 96% { transform: scaleY(.1) } }
.buddy-blink { animation: buddy-blink-kf 4s infinite }
`

const VIEW = { width: SCENE.w, height: SCENE.h }

const SIZES: Record<Exclude<MascotStyle, 'corner'>, { width: number; height: number }> = {
  pop: { width: 280, height: 76 },
  slim: { width: 256, height: 60 },
  rider: { width: 224, height: 64 },
}

function targetRect(target: TargetId): Rect & { area: boolean } {
  const r = TARGETS[target]
  return { left: r.x, top: r.y, right: r.x + r.w, bottom: r.y + r.h, area: target === 'icon' }
}

function placementRect(target: TargetId): Rect {
  const r = targetRect(target)
  return r.area ? { left: r.left - 14, top: r.top - 34, right: r.right + 14, bottom: r.bottom + 14 } : r
}

function dotOf(target: TargetId, width: number) {
  const r = targetRect(target)
  return dotSpot(r, width, VIEW, r.area)
}

function sceneControls(scene: HTMLElement | null, except: TargetId): Rect[] {
  if (!scene) return []
  const box = scene.getBoundingClientRect()
  const scale = box.width / SCENE.w
  return [...scene.querySelectorAll<HTMLElement>('[data-avoid], [data-tip-target]')]
    .filter((el) => el.dataset.tipTarget !== except)
    .map((el) => {
      const r = el.getBoundingClientRect()
      return { left: (r.left - box.left) / scale, top: (r.top - box.top) / scale, right: (r.right - box.left) / scale, bottom: (r.bottom - box.top) / scale }
    })
}

const ARROW_SIDE = { right: 'left', left: 'right', below: 'top', above: 'bottom' } as const

function arrowStyle(place: TipPlacement, offset = 0): CSSProperties {
  return place.side === 'right' || place.side === 'left' ? { top: place.arrow - 5 - offset } : { left: place.arrow - 5 - offset }
}

function Speech({ tip, place, offset = 0, big = false, className }: { tip: Tip; place?: TipPlacement; offset?: number; big?: boolean; className?: string }) {
  const side = place ? ARROW_SIDE[place.side] : 'bottom-left'
  const tail = {
    left: '-left-[7px] border-b-2 border-l-2',
    right: '-right-[7px] border-t-2 border-r-2',
    top: '-top-[7px] border-t-2 border-l-2',
    bottom: '-bottom-[7px] border-r-2 border-b-2',
    'bottom-left': '-bottom-[7px] left-6 border-r-2 border-b-2',
  }[side]
  return (
    <div className={cn('relative rounded-2xl border-2 border-[#2a5fec] bg-white text-zinc-900 shadow-lg', big ? 'w-72 px-4 py-3 text-sm' : 'px-3 py-2 text-xs', className)} style={{ animation: 'bubble-in 180ms ease-out' }}>
      <span className={cn('absolute size-3 rotate-45 border-[#2a5fec] bg-white', tail)} style={place ? arrowStyle(place, offset) : undefined} />
      <div className="font-semibold">{tip.title}</div>
      <div className="leading-snug text-zinc-600">{tip.body}</div>
    </div>
  )
}

function Bubble({ place, width, children }: { place: TipPlacement; width: number; children: ReactNode }) {
  return (
    <div role="status" data-tip-bubble="" className="absolute z-30" style={{ left: place.left, top: place.top, width }}>
      {children}
    </div>
  )
}

function Opened({ tip, variant, avoid }: { tip: Tip; variant: MascotStyle; avoid: Rect[] }) {
  if (variant === 'corner') {
    const r = TARGETS[tip.target]
    return (
      <>
        <span className="pointer-events-none absolute z-20 rounded-lg ring-2 ring-primary/60" style={{ left: r.x - 4, top: r.y - 4, width: r.w + 8, height: r.h + 8, boxShadow: '0 0 16px 4px color-mix(in oklab, var(--primary) 30%, transparent)' }} />
        <div data-tip-bubble="" className="absolute z-30 flex items-end gap-1" style={{ left: 88, bottom: 20 }}>
          <span className="block size-24 shrink-0 overflow-hidden">
            <span className="block size-24" style={{ animation: 'buddy-slide 500ms cubic-bezier(.3,1.3,.5,1) both' }}>
              <CellBuddy className="size-full drop-shadow-lg" blink />
            </span>
          </span>
          <div role="status" className="mb-16">
            <Speech tip={tip} big />
          </div>
        </div>
      </>
    )
  }
  const size = SIZES[variant]
  const place = placeTip(placementRect(tip.target), size, VIEW, avoid, dotOf(tip.target, size.width).side)
  if (variant === 'pop') {
    const buddyAfter = place.side === 'left'
    return (
      <Bubble place={place} width={size.width}>
        <div className={cn('flex items-start gap-1', buddyAfter && 'flex-row-reverse')}>
          <span className="size-11 shrink-0" style={{ animation: 'buddy-pop 420ms cubic-bezier(.3,1.4,.5,1) both' }}>
            <CellBuddy className="size-full drop-shadow-md" blink />
          </span>
          <Speech tip={tip} className="flex-1" place={{ ...place, side: buddyAfter ? 'left' : 'right', arrow: 22 }} />
        </div>
      </Bubble>
    )
  }
  if (variant === 'slim') {
    return (
      <Bubble place={place} width={size.width}>
        <div className="flex items-start gap-2 rounded-lg bg-primary px-3 py-2 text-xs leading-snug text-primary-foreground shadow-lg" style={{ animation: 'bubble-in 160ms ease-out' }}>
          <span className={cn('absolute size-2 rotate-45 bg-primary', { right: '-left-1', left: '-right-1', below: '-top-1', above: '-bottom-1' }[place.side])} style={arrowStyle(place, -1)} />
          <span className="-my-0.5 size-7 shrink-0 rounded-full bg-white/90 p-0.5" style={{ animation: 'buddy-wiggle 700ms ease-in-out 150ms' }}>
            <CellBuddy className="size-full" blink />
          </span>
          <div>
            <div className="font-semibold">{tip.title}</div>
            <div className="opacity-90">{tip.body}</div>
          </div>
        </div>
      </Bubble>
    )
  }
  const across = place.side === 'right' || place.side === 'left'
  const near = { right: '-left-2', left: '-right-2', below: '-top-2', above: '-bottom-2' }[place.side]
  const far = { right: '-left-4', left: '-right-4', below: '-top-4', above: '-bottom-4' }[place.side]
  const along = (extra: number): CSSProperties => (across ? { top: place.arrow - 6 + extra } : { left: place.arrow - 6 + extra })
  return (
    <Bubble place={place} width={size.width}>
      <div className="rounded-[22px] bg-white px-4 py-2.5 text-xs leading-snug text-zinc-900 shadow-lg ring-1 ring-black/10" style={{ animation: 'bubble-in 180ms ease-out' }}>
        <span className={cn('absolute size-3 rounded-full bg-white ring-1 ring-black/10', near)} style={along(0)} />
        <span className={cn('absolute size-2 rounded-full bg-white ring-1 ring-black/10', far)} style={along(2)} />
        <div className="font-semibold">{tip.title}</div>
        <div className="text-zinc-600">{tip.body}</div>
      </div>
    </Bubble>
  )
}

function Dot({ open, delay }: { open: boolean; delay: number }) {
  return <span aria-hidden="true" className={cn('pointer-events-none absolute z-20 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary', !open && 'animate-tip-glow')} style={{ animationDelay: `${delay}s` }} />
}

function Rider({ open, delay }: { open: boolean; delay: number }) {
  return (
    <span className="pointer-events-none absolute z-20 size-6" style={{ animation: open ? undefined : `buddy-bob 2.4s ease-in-out ${delay}s infinite`, transform: 'translate(-50%, -50%)' }}>
      <CellBuddy className={cn('size-full drop-shadow', open && 'scale-125')} blink />
    </span>
  )
}

export function MascotTips({ variant, closeOnAction = false }: { variant: MascotStyle; closeOnAction?: boolean }) {
  const [open, setOpen] = useState<{ target: TargetId; avoid: Rect[] } | null>(null)
  const [done, setDone] = useState<TargetId[]>([])
  const marker = useRef<HTMLSpanElement>(null)
  const openRef = useRef<TargetId | null>(null)
  const doneRef = useRef<TargetId[]>([])
  const closeOnActionRef = useRef(closeOnAction)

  useEffect(() => {
    closeOnActionRef.current = closeOnAction
  }, [closeOnAction])

  useEffect(() => {
    const finish = () => {
      const current = openRef.current
      if (!current) return
      openRef.current = null
      doneRef.current = [...doneRef.current, current]
      setOpen(null)
      setDone(doneRef.current)
    }
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('[data-tip-bubble]')) return
      const el = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-tip-target]') : null
      const target = el?.dataset.tipTarget as TargetId | undefined
      if (target && target === openRef.current) {
        if (closeOnActionRef.current) finish()
        return
      }
      const was = openRef.current
      finish()
      if (target && target !== was && !doneRef.current.includes(target) && TIPS.some((t) => t.target === target)) {
        openRef.current = target
        setOpen({ target, avoid: sceneControls(marker.current?.parentElement ?? null, target) })
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const width = variant === 'corner' ? SIZES.slim.width : SIZES[variant].width
  return (
    <>
      <style>{KEYFRAMES}</style>
      <span ref={marker} hidden />
      {TIPS.filter((t) => !done.includes(t.target)).map((tip, i) => {
        const dot = dotOf(tip.target, width)
        const isOpen = open?.target === tip.target
        return (
          <div key={tip.target}>
            {!(isOpen && variant === 'pop') && (
              <div className="absolute" style={{ left: dot.x, top: dot.y }}>
                {variant === 'rider' ? <Rider open={isOpen} delay={i * 0.8} /> : <Dot open={isOpen} delay={i * 1.3} />}
              </div>
            )}
            {isOpen && open && <Opened tip={tip} variant={variant} avoid={open.avoid} />}
          </div>
        )
      })}
    </>
  )
}
