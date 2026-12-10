import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'

import { cn } from '../../lib/cn'
import { CellBuddy } from '../cell-buddy/CellBuddy'
import { useEditorPhoneLayout } from '../../lib/use-media-query'
import { dotSpot, placeTip, type PointerRange, type Rect, type Size, type TipPlacement, EDGE, TIP_GAP } from './tip-place'

export type FeatureTip = { id: string; title?: string; body?: string; opensItself?: boolean; openDelay?: number }

export type FeatureTipsProps = {
  tips: readonly FeatureTip[]
  seen: readonly string[]
  onSeen: (id: string) => void
  closeOnTargetPress?: boolean
}

export const TIP_ATTRIBUTE = 'data-feature-tip'
export const TIP_AREA_ATTRIBUTE = 'data-feature-tip-area'
export const TIP_DOT_ATTRIBUTE = 'data-feature-tip-dot'
export const TIP_SHOW_ATTRIBUTE = 'data-feature-tip-show'

export const TIP_WIDTH = 280
const BUBBLE = 'data-feature-tip-bubble'
const BUDDY = 44
const BUDDY_POINTER: PointerRange = { across: [BUDDY / 2, -BUDDY / 2], along: [BUDDY / 2, BUDDY / 2] }
const OVERLAYS = '[role="dialog"], [role="menu"], [role="listbox"]'
const SETTLE_LIMIT = 400
const CONTROLS = 'button, a[href], input, select, textarea, [role="button"], [role="tab"], [role="radio"], [role="slider"], [role="toolbar"]'

type Box = Rect & { area?: boolean; dot?: { x: number; y: number } }


function dotAnchor(el: HTMLElement): { x: number; y: number } | undefined {
  const anchor = el.hasAttribute(TIP_DOT_ATTRIBUTE) ? el : el.querySelector(`[${TIP_DOT_ATTRIBUTE}]`)
  if (!anchor) return undefined
  const r = anchor.getBoundingClientRect()
  const corner = anchor.getAttribute(TIP_DOT_ATTRIBUTE)
  return { x: corner === 'top-left' || corner === 'bottom-left' ? r.left : r.right, y: corner === 'bottom-left' ? r.bottom : r.top }
}

const CORNER_DROP = 16
const HIGH_DROP = 4

type Pin = { x: number; y: number; side: 'left' | 'right'; point?: Rect; above?: boolean; beside?: boolean; drop: number }

function pinFor(id: string): Pin | undefined {
  for (const el of document.querySelectorAll(`[${TIP_SHOW_ATTRIBUTE}~="${CSS.escape(id)}"]`)) {
    const r = el.getBoundingClientRect()
    if (r.width === 0 || r.height === 0) continue
    const corner = el.getAttribute(TIP_DOT_ATTRIBUTE)
    if (corner === 'above') {
      const box = (el.closest('[role=dialog]') ?? el).getBoundingClientRect()
      return { x: box.left, y: box.top, side: 'right', above: true, drop: 0 }
    }
    if (corner === 'point') return { x: r.right, y: r.top, side: 'right', point: { left: r.left, top: r.top, right: r.right, bottom: r.bottom }, drop: 0 }
    if (corner === 'top-left') return { x: r.left, y: r.top, side: 'left', drop: CORNER_DROP }
    return { x: r.right, y: r.top, side: 'right', beside: corner === 'beside', drop: corner === 'high' ? HIGH_DROP : CORNER_DROP }
  }
  return undefined
}

function placementTarget(box: Box): Rect {
  return box.area ? { left: box.left - 14, top: box.top - 34, right: box.right + 14, bottom: box.bottom + 14 } : box
}

function controlsAround(id: string, pinned: boolean): Rect[] {
  const target = targetOf(id)
  const rects: Rect[] = []
  for (const el of document.querySelectorAll(CONTROLS)) {
    if (target && (target === el || (!pinned && target.contains(el)) || el.contains(target))) continue
    if (el.querySelector(CONTROLS)) continue
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth) rects.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })
  }
  for (const el of document.querySelectorAll(OVERLAYS)) {
    if (target && el.contains(target)) continue
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) rects.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })
  }
  return rects
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

async function settled(released: Promise<void>): Promise<void> {
  await released
  await nextFrame()
  await nextFrame()
  const running = (document.getAnimations?.() ?? []).filter((animation) => animation.playState === 'running' && animation.effect?.getTiming().iterations !== Infinity)
  await Promise.race([Promise.allSettled(running.map((animation) => animation.finished)), new Promise((resolve) => setTimeout(resolve, SETTLE_LIMIT))])
}

function targetOf(id: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[${TIP_ATTRIBUTE}="${CSS.escape(id)}"]`)) {
    const box = el.getBoundingClientRect()
    if (box.width > 0 && box.height > 0) return el
  }
  return null
}

function insideBubble(event: Event): boolean {
  return event.target instanceof Element && event.target.closest(`[${BUBBLE}]`) !== null
}

function pressedTip(event: Event, ids: readonly string[]): string | undefined {
  const el = event.target instanceof Element ? event.target.closest(`[${TIP_ATTRIBUTE}]`) : null
  const direct = el?.getAttribute(TIP_ATTRIBUTE)
  if (direct && ids.includes(direct)) return direct
  if (!(event instanceof PointerEvent)) return undefined
  return ids.find((id) => {
    const area = targetOf(id)
    if (!area?.hasAttribute(TIP_AREA_ATTRIBUTE)) return false
    const box = area.getBoundingClientRect()
    return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom
  })
}

function useBoxes(ids: readonly string[]): Map<string, Box> {
  const [boxes, setBoxes] = useState<Map<string, Box>>(new Map())
  const key = ids.join(' ')

  useEffect(() => {
    if (key === '') {
      setBoxes(new Map())
      return
    }
    const list = key.split(' ')
    let frame = 0
    const measure = () => {
      frame = 0
      const next = new Map<string, Box>()
      for (const id of list) {
        const el = targetOf(id)
        if (!el) continue
        const r = el.getBoundingClientRect()
        next.set(id, { left: r.left, top: r.top, right: r.right, bottom: r.bottom, area: el.hasAttribute(TIP_AREA_ATTRIBUTE), dot: dotAnchor(el) })
      }
      setBoxes((prev) => (same(prev, next) ? prev : next))
    }
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(measure)
    }
    measure()
    const observer = new MutationObserver(schedule)
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'hidden', TIP_ATTRIBUTE] })
    window.addEventListener('resize', schedule)
    document.addEventListener('scroll', schedule, { capture: true, passive: true })
    document.addEventListener('transitionend', schedule, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', schedule)
      document.removeEventListener('scroll', schedule, { capture: true })
      document.removeEventListener('transitionend', schedule, true)
      if (frame !== 0) cancelAnimationFrame(frame)
    }
  }, [key])

  return boxes
}

function same(a: Map<string, Box>, b: Map<string, Box>): boolean {
  if (a.size !== b.size) return false
  for (const [id, box] of b) {
    const other = a.get(id)
    if (!other || other.left !== box.left || other.top !== box.top || other.right !== box.right || other.bottom !== box.bottom) return false
  }
  return true
}

export function FeatureTips({ tips, seen, onSeen, closeOnTargetPress = false }: FeatureTipsProps) {
  const phone = useEditorPhoneLayout()
  const waiting = phone ? [] : tips.filter((tip) => !seen.includes(tip.id))
  const ids = waiting.map((tip) => tip.id)
  const dotOnly = waiting.filter((tip) => tip.title === undefined).map((tip) => tip.id)
  const selfIds = waiting.filter((tip) => tip.opensItself).map((tip) => tip.id)
  const boxes = useBoxes(ids)
  const [open, setOpen] = useState<string | null>(null)
  const lastBox = useRef(new Map<string, Box>())
  const released = useRef<Promise<void>>(Promise.resolve())
  useLayoutEffect(() => {
    for (const [id, box] of boxes) lastBox.current.set(id, box)
  }, [boxes])
  const latest = useRef({ ids, dotOnly, selfIds, open, onSeen, closeOnTargetPress })
  useLayoutEffect(() => {
    latest.current = { ids, dotOnly, selfIds, open, onSeen, closeOnTargetPress }
  })
  const selfTip = waiting.find((tip) => tip.opensItself && boxes.has(tip.id))
  const selfOpening = selfTip?.id
  const selfDelay = selfTip?.openDelay ?? 0
  useEffect(() => {
    if (selfOpening === undefined) return
    const timer = setTimeout(() => {
      if (latest.current.open !== null) return
      released.current = Promise.resolve()
      latest.current.open = selfOpening
      setOpen(selfOpening)
    }, selfDelay)
    return () => clearTimeout(timer)
  }, [selfOpening, selfDelay])

  useEffect(() => {
    const finish = () => {
      const current = latest.current.open
      if (current === null) return
      latest.current.open = null
      setOpen(null)
      latest.current.onSeen(current)
    }
    const press = (id: string | undefined) => {
      if (id !== undefined && id === latest.current.open) {
        if (latest.current.closeOnTargetPress || latest.current.selfIds.includes(id)) finish()
        return
      }
      const wasOpen = latest.current.open
      finish()
      if (id === undefined || id === wasOpen) return
      if (latest.current.dotOnly.includes(id)) {
        latest.current.onSeen(id)
        return
      }
      latest.current.open = id
      setOpen(id)
    }
    let release = () => {}
    const onPointerDown = (event: PointerEvent) => {
      release()
      released.current = new Promise<void>((resolve) => {
        release = resolve
      })
      if (!insideBubble(event)) press(pressedTip(event, latest.current.ids))
    }
    const onPointerUp = () => release()
    const onClick = (event: MouseEvent) => {
      if (event.detail !== 0) return
      released.current = Promise.resolve()
      if (!insideBubble(event)) press(pressedTip(event, latest.current.ids))
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('click', onClick, true)
    document.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('pointerup', onPointerUp, true)
    document.addEventListener('pointercancel', onPointerUp, true)
    return () => {
      release()
      document.removeEventListener('pointerup', onPointerUp, true)
      document.removeEventListener('pointercancel', onPointerUp, true)
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [])

  const viewport = { width: window.innerWidth, height: window.innerHeight }
  const openTip = waiting.find((tip) => tip.id === open)
  const openBox = openTip && (boxes.get(openTip.id) ?? lastBox.current.get(openTip.id))

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[60]">
      {waiting.map((tip, i) => {
        const box = boxes.get(tip.id)
        if (!box) return null
        if (tip.id === open || tip.opensItself) return null
        const dot = box.dot ?? dotSpot(box, TIP_WIDTH, viewport, box.area)
        return (
          <span
            key={tip.id}
            data-tip-dot={tip.id}
            aria-hidden="true"
            className="animate-tip-glow absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary"
            style={{ left: dot.x, top: dot.y, animationDelay: `${i * 1.3}s` }}
          />
        )
      })}
      <div role="status">
        {openTip && openBox && <TipBubble key={openTip.id} tip={openTip} target={openBox} viewport={viewport} released={released.current} />}
      </div>
    </div>,
    document.body,
  )
}

function TipBubble({ tip, target, viewport, released }: { tip: FeatureTip; target: Box; viewport: Size; released: Promise<void> }) {
  const ref = useRef<HTMLDivElement>(null)
  const [avoid, setAvoid] = useState<Rect[] | null>(null)
  const [pin, setPin] = useState<Pin | undefined>(undefined)
  const [waitFor] = useState(released)
  useEffect(() => {
    let live = true
    void settled(waitFor).then(() => {
      if (!live) return
      const found = pinFor(tip.id)
      setPin(found)
      setAvoid(controlsAround(tip.id, found !== undefined))
    })
    return () => {
      live = false
    }
  }, [tip.id, waitFor])
  const [height, setHeight] = useState(56)
  useLayoutEffect(() => {
    const measured = ref.current?.offsetHeight
    if (measured && measured !== height) setHeight(measured)
  }, [height, avoid])
  if (avoid === null) return null
  if (pin) return <PinnedTip ref={ref} tip={tip} pin={pin} height={height} viewport={viewport} avoid={avoid} />
  const place: TipPlacement = placeTip(placementTarget(target), { width: TIP_WIDTH, height }, viewport, avoid, dotSpot(target, TIP_WIDTH, viewport, target.area).side, BUDDY_POINTER)
  const buddyAfter = place.side === 'left'
  const across = place.side === 'right' || place.side === 'left'
  const buddyTop = across ? place.arrow - BUDDY / 2 : place.side === 'below' ? 0 : undefined
  return (
    <div ref={ref} data-feature-tip-bubble="" data-tip-side={place.side} className="pointer-events-auto absolute" style={{ left: place.left, top: place.top, width: TIP_WIDTH }}>
      <span className={cn('animate-buddy-pop absolute size-11', buddyAfter ? 'right-0' : 'left-0', place.side === 'above' && 'bottom-0')} style={{ top: buddyTop }}>
        <CellBuddy className="size-full drop-shadow-md" blink />
      </span>
      <div className={cn('animate-bubble-in relative rounded-2xl border-2 border-primary bg-popover px-3 py-2 text-xs leading-snug text-popover-foreground shadow-lg', buddyAfter ? 'mr-12' : 'ml-12')}>
        <span
          className={cn('absolute size-3 rotate-45 border-primary bg-popover', buddyAfter ? '-right-[7px] border-t-2 border-r-2' : '-left-[7px] border-b-2 border-l-2', place.side === 'below' && 'top-4', place.side === 'above' && 'bottom-4')}
          style={across ? { top: place.arrow - 6 } : undefined}
        />
        <div className="font-semibold">{tip.title}</div>
        <div className="text-muted-foreground">{tip.body}</div>
      </div>
    </div>
  )
}


const TAILS = {
  right: '-left-[7px] border-b-2 border-l-2',
  left: '-right-[7px] border-t-2 border-r-2',
  below: '-top-[7px] border-t-2 border-l-2',
  above: '-bottom-[7px] border-r-2 border-b-2',
} as const

function PinnedTip({ ref, tip, pin, height, viewport, avoid }: { ref: RefObject<HTMLDivElement | null>; tip: FeatureTip; pin: Pin; height: number; viewport: Size; avoid: Rect[] }) {
  const width = TIP_WIDTH - BUDDY - 4
  if (pin.above || pin.beside) {
    const buddyLeft = pin.above ? pin.x : pin.x - BUDDY / 2
    const buddyTop = pin.above ? Math.max(EDGE, pin.y - 6 - height) + height / 2 - BUDDY / 2 : pin.y - BUDDY / 2 + pin.drop
    const top = buddyTop + BUDDY / 2 - height / 2
    return (
      <>
        <span data-feature-tip-bubble="" className="animate-buddy-pop pointer-events-auto absolute size-11" style={{ left: buddyLeft, top: buddyTop }}>
          <CellBuddy className="size-full drop-shadow-md" blink />
        </span>
        <div ref={ref} data-feature-tip-bubble="" data-tip-side="right" className="animate-bubble-in pointer-events-auto absolute rounded-2xl border-2 border-primary bg-popover px-3 py-2 text-xs leading-snug text-popover-foreground shadow-lg" style={{ left: buddyLeft + BUDDY + TIP_GAP - 4, top, width }}>
          <span className={cn('absolute size-3 rotate-45 border-primary bg-popover', TAILS.right)} style={{ top: height / 2 - 8 }} />
          <div className="font-semibold">{tip.title}</div>
          <div className="text-muted-foreground">{tip.body}</div>
        </div>
      </>
    )
  }
  const corner = { left: pin.x - BUDDY / 2, top: pin.y - BUDDY / 2 + pin.drop, right: pin.x + BUDDY / 2, bottom: pin.y + BUDDY / 2 + pin.drop }
  const room = BUDDY + 4
  const target = pin.point ? { left: pin.point.left - room, top: pin.point.top - room, right: pin.point.right + room, bottom: pin.point.bottom + room } : corner
  const place = placeTip(target, { width, height }, viewport, avoid, pin.side)
  const across = place.side === 'right' || place.side === 'left'
  const beside = { left: place.side === 'right' ? place.left - TIP_GAP - BUDDY + 4 : place.left + width + TIP_GAP - 4, top: place.top + place.arrow - BUDDY / 2 }
  const buddy = !pin.point ? corner : across ? beside : { left: place.left, top: place.top - BUDDY - 2 }
  return (
    <>
      <span data-feature-tip-bubble="" className="animate-buddy-pop pointer-events-auto absolute size-11" style={{ left: buddy.left, top: buddy.top }}>
        <CellBuddy className="size-full drop-shadow-md" blink />
      </span>
      <div ref={ref} data-feature-tip-bubble="" data-tip-side={place.side} className="animate-bubble-in pointer-events-auto absolute rounded-2xl border-2 border-primary bg-popover px-3 py-2 text-xs leading-snug text-popover-foreground shadow-lg" style={{ left: place.left, top: place.top, width }}>
        <span className={cn('absolute size-3 rotate-45 border-primary bg-popover', TAILS[place.side])} style={across ? { top: place.arrow - 6 } : { left: place.arrow - 6 }} />
        <div className="font-semibold">{tip.title}</div>
        <div className="text-muted-foreground">{tip.body}</div>
      </div>
    </>
  )
}
