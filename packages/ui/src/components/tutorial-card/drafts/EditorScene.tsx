import { ChartColumn, Check, ChevronLeft, Frame, MoveRight, Redo2, Shell, Table, Type, Undo2, X } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'

import { cn } from '../../../lib/cn'
import { ShapesToolIcon } from '../../tool-rail/ShapesToolIcon'

export type Rect = { x: number; y: number; w: number; h: number }
export type TargetId = 'icons' | 'icon' | 'export' | 'frame'

export const SCENE = { w: 1200, h: 720 }

export const TARGETS: Record<TargetId, Rect> = {
  icons: { x: 8, y: 60, w: 56, h: 56 },
  icon: { x: 444, y: 316, w: 120, h: 120 },
  export: { x: 1110, y: 10, w: 74, h: 28 },
  frame: { x: 952, y: 196, w: 232, h: 32 },
}

export type Step = { target: TargetId; title: string; body: string; side: 'right' | 'left' | 'bottom' }

export const TOUR: Step[] = [
  { target: 'icons', title: 'Add an icon', body: 'Open Icons and drag one onto the page.', side: 'right' },
  { target: 'icon', title: 'Move and resize', body: 'Drag the icon to move it. Drag a corner to resize it; hold Shift to keep its shape.', side: 'right' },
  { target: 'export', title: 'Export your figure', body: 'Save it as PNG, SVG or PDF when it’s ready.', side: 'bottom' },
]

export const FRAME_TIP: Step = {
  target: 'frame',
  title: 'Put it in a frame',
  body: 'Add frame turns the icon into a framed icon with a label underneath.',
  side: 'left',
}

const rail = [
  { id: 'icons', label: 'Icons', icon: Shell },
  { id: 'arrows', label: 'Arrows', icon: MoveRight },
  { id: 'shapes', label: 'Shapes', icon: ShapesToolIcon },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'graph', label: 'Graph', icon: ChartColumn },
  { id: 'table', label: 'Table', icon: Table },
]

export function rectStyle(r: Rect, pad = 0): CSSProperties {
  return { left: r.x - pad, top: r.y - pad, width: r.w + pad * 2, height: r.h + pad * 2 }
}

function Macrophage() {
  return (
    <svg viewBox="0 0 128 128" className="size-full" aria-hidden="true">
      <path d="M20 66c-6-22 10-44 32-46 14-2 22 8 34 6 18-2 28 14 24 32-3 12 8 22 0 36-9 16-30 18-44 14-14-4-22 6-34-2-14-9-8-26-12-40z" fill="#f4b6a6" stroke="#b5604d" strokeWidth="3" />
      <ellipse cx="62" cy="66" rx="20" ry="16" fill="#9b6fc4" stroke="#6a4592" strokeWidth="3" />
      <circle cx="90" cy="48" r="6" fill="#f8d9cf" stroke="#b5604d" strokeWidth="2" />
      <circle cx="40" cy="88" r="5" fill="#f8d9cf" stroke="#b5604d" strokeWidth="2" />
    </svg>
  )
}

export function EditorScene({ selected = false, children, className }: { selected?: boolean; children?: ReactNode; className?: string }) {
  const icon = TARGETS.icon
  return (
    <div className={cn('relative overflow-hidden border bg-canvas text-sm text-foreground', className)} style={{ width: SCENE.w, height: SCENE.h }}>
      <div className="absolute inset-x-0 top-0 flex h-12 items-center gap-2 border-b bg-panel px-3">
        <ChevronLeft className="size-4 text-muted-foreground" aria-hidden="true" />
        <span className="font-medium">Phagocytosis</span>
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Check className="size-3.5" aria-hidden="true" />
          Saved
        </span>
        <span className="flex-1" />
        <Undo2 data-avoid="" className="size-4 text-muted-foreground" aria-hidden="true" />
        <Redo2 className="mr-3 size-4 text-muted-foreground/50" aria-hidden="true" />
      </div>
      <div data-tip-target="export" className="absolute grid cursor-pointer place-items-center rounded-md bg-primary-subtle text-sm font-medium text-primary-subtle-foreground ring-1 ring-primary/25 ring-inset" style={rectStyle(TARGETS.export)}>
        Export
      </div>

      <div className="absolute top-12 bottom-0 left-0 flex w-[72px] flex-col gap-1 border-r bg-panel p-2">
        {rail.map(({ id, label, icon: Icon }) => (
          <div key={id} data-tip-target={id} className="flex h-14 cursor-pointer hover:bg-accent flex-col items-center justify-center gap-1 rounded-md text-[11px] text-muted-foreground">
            <Icon className="size-5" aria-hidden="true" />
            {label}
          </div>
        ))}
      </div>

      <div className="absolute rounded-xs bg-white shadow-sm" style={{ left: 294, top: 226, width: 420, height: 300 }} />
      <div data-tip-target="icon" className="absolute cursor-move" style={rectStyle(icon)}>
        <Macrophage />
      </div>
      {selected && (
        <div className="pointer-events-none absolute border border-primary" style={rectStyle(icon, 4)}>
          {['-top-1 -left-1', '-top-1 -right-1', '-bottom-1 -left-1', '-bottom-1 -right-1'].map((pos) => (
            <span key={pos} className={cn('absolute size-2 border border-primary bg-white', pos)} />
          ))}
        </div>
      )}

      <div className="absolute top-12 right-0 bottom-0 w-[264px] border-l bg-panel">
        {selected ? (
          <>
            <div className="flex h-10 items-center justify-between border-b px-4 font-medium">
              Macrophage
              <X data-avoid="" className="size-3.5 text-muted-foreground" aria-hidden="true" />
            </div>
            <div className="space-y-2 px-4 pt-3 text-xs text-muted-foreground">
              <div>Color</div>
              <div className="flex gap-1.5">
                {['#f4b6a6', '#9b6fc4', '#7aa7e8', '#9bd39b', '#f2c94c'].map((c) => (
                  <span key={c} data-avoid="" className="size-6 rounded-sm ring-1 ring-black/10" style={{ background: c }} />
                ))}
              </div>
              <div className="pt-1">Opacity</div>
              <div data-avoid="" className="h-1.5 rounded-full bg-muted" />
            </div>
            <div data-tip-target="frame" className="absolute flex cursor-pointer items-center justify-center gap-1.5 rounded-md hover:bg-accent text-sm font-medium ring-1 ring-border-strong ring-inset" style={{ ...rectStyle(TARGETS.frame), left: TARGETS.frame.x - 936, top: TARGETS.frame.y - 48 }}>
              <Frame className="size-4" aria-hidden="true" />
              Add frame
            </div>
          </>
        ) : (
          <div className="p-4 text-xs text-muted-foreground">Page</div>
        )}
      </div>
      {children}
    </div>
  )
}

export function cardPosition(r: Rect, side: Step['side'], cardWidth: number, gap = 12): CSSProperties {
  if (side === 'right') return { left: r.x + r.w + gap, top: r.y + r.h / 2 - 24, width: cardWidth }
  if (side === 'left') return { left: r.x - gap - cardWidth, top: r.y + r.h / 2 - 24, width: cardWidth }
  return { left: r.x + r.w - cardWidth, top: r.y + r.h + gap, width: cardWidth }
}

export function arrowPosition(r: Rect, side: Step['side'], cardWidth: number): CSSProperties {
  if (side === 'right') return { left: -5, top: 19 }
  if (side === 'left') return { right: -5, top: 19 }
  return { top: -5, left: cardWidth - r.w / 2 - 5 }
}
