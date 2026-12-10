import { useTranslation } from '@biofigure-lab/i18n/react'
import { BRACKETS, DOUBLE_BRACKETS, SHAPE_ASPECT, SHAPES, TALL_SHAPES, shapePath, type ShapeKind } from '../../lib/arrow-geometry'
import { cn } from '../../lib/cn'
import { DrawTile } from '../draw-tile/DrawTile'

export type ShapesPanelProps = {
  picked?: ShapeKind
  onPick: (shape: ShapeKind) => void
  className?: string
}

const WIDER_SHAPES = new Set<ShapeKind>(['rectangle', 'rounded', 'callout'])

function pictureBox(shape: ShapeKind): [number, number] {
  if (TALL_SHAPES.has(shape)) return [10, 32]
  if (shape === 'membrane') return [36, 16]
  if (WIDER_SHAPES.has(shape)) return [36, 28]
  const aspect = SHAPE_ASPECT[shape] ?? 1
  return aspect >= 36 / 32 ? [36, 36 / aspect] : [32 * aspect, 32]
}

/** A small picture of a shape, drawn with the same outline as the canvas: a thin line, no fill (picked look A). */
export function ShapePicture({ shape, className }: { shape: ShapeKind; className?: string }) {
  const [w, h] = pictureBox(shape)
  return (
    <svg aria-hidden viewBox={`${-(40 - w) / 2} ${-(40 - h) / 2} 40 40`} className={className} fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinejoin="round" strokeLinecap="round">
      <path d={shapePath(shape, w, h)} />
    </svg>
  )
}

function LabeledBracketPicture() {
  return (
    <svg aria-hidden viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinejoin="round" strokeLinecap="round">
      <path d={shapePath('brace', 8, 28)} transform="translate(5 6)" />
      <text x="17" y="24.5" fill="currentColor" stroke="none" fontSize="12" fontWeight="300" opacity={0.6} fontFamily="inherit">
        Aa
      </text>
    </svg>
  )
}

type ShapeNameId = 'rectangle' | 'rounded' | 'ellipse' | 'circle' | 'pill' | 'triangle' | 'right-triangle' | 'diamond' | 'trapezoid' | 'parallelogram' | 'pentagon' | 'polygon' | 'octagon' | 'star' | 'pie' | 'slice' | 'cell' | 'callout' | 'membrane' | 'bracket' | 'brace' | 'double-bracket' | 'double-brace'

function tileOf(shape: ShapeKind): ShapeKind {
  if (DOUBLE_BRACKETS.has(shape)) return 'double-bracket'
  return BRACKETS.has(shape) ? 'bracket' : shape
}

export function ShapesPanel({ picked, onPick, className }: ShapesPanelProps) {
  const { t } = useTranslation('ui')
  const shapeName = (id: ShapeKind) => t(`shapes.name.${id as ShapeNameId}`)
  return (
    <div className={cn('grid grid-cols-3 gap-2', className)}>
      {SHAPES.filter((shape) => shape.inPanel !== false).map((shape) => (
        <DrawTile
          key={shape.id}
          name={shapeName(shape.id)}
          title={t('shapes.draw', { name: shapeName(shape.id).toLowerCase() })}
          picked={picked !== undefined && tileOf(picked) === shape.id}
          onClick={() => onPick(shape.id)}
          picture={shape.id === 'bracket' ? <LabeledBracketPicture /> : <ShapePicture shape={shape.id === 'double-bracket' ? 'double-brace' : shape.id} />}
        />
      ))}
    </div>
  )
}
