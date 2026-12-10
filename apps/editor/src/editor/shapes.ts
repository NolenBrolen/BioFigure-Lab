import { SHAPE_ASPECT, TALL_SHAPES, type ArrowLook, type ShapeKind } from '@biofigure-lab/ui/lib/arrow-geometry'

import type { XY } from './geometry'
import type { TextFit, TextSide } from './shape-text'
import type { TextStyle } from './text-style'
import { mmToPx } from './units'

export type Tool = 'select' | 'rectangle' | 'ellipse' | 'line' | 'arrow' | 'shape' | 'text' | 'table' | 'chart'
export type ShapeTool = Exclude<Tool, 'select' | 'table' | 'chart'>

export const DEFAULT_FILL = '#d1e6f1'
export const DEFAULT_STROKE = '#1f2937'

export const DEFAULT_ARROW: ArrowLook = { route: 'straight', line: 'solid', start: 'none', end: 'open', mid: 'none' }

export type ShapeStyle = {
  fill: string
  stroke: string
  strokeWidth: number
  opacity: number
  textFit: TextFit
  textSide?: TextSide
  cornerRadius?: number
  size?: { width: number; height: number }
  text?: TextStyle
}
export const DEFAULT_SHAPE_STYLE: ShapeStyle = { fill: DEFAULT_FILL, stroke: DEFAULT_STROKE, strokeWidth: 1.5, opacity: 1, textFit: 'shrink' }

export type DrawChoice = { shape: ShapeKind; look: ArrowLook; style: ShapeStyle }
export const DEFAULT_CHOICE: DrawChoice = { shape: 'rounded', look: DEFAULT_ARROW, style: DEFAULT_SHAPE_STYLE }

export const PLACED_SIZE_PX = 59

export const SHAPE_SIZE_PX = 68

export function clickSize(shape: ShapeKind, style: ShapeStyle): { width: number; height: number } {
  if (style.size) return style.size
  const size = SHAPE_SIZE_PX
  if (TALL_SHAPES.has(shape)) return { width: size * 0.3, height: size }
  const aspect = Math.sqrt(SHAPE_ASPECT[shape] ?? 1)
  return { width: size * aspect, height: size / aspect }
}

type ShapeExtras = { opacity?: number; textFit?: TextFit; textSide?: TextSide; cornerRadius?: number }

export type ShapeSpec =
  | ({ kind: 'rectangle'; left: number; top: number; width: number; height: number; fill: string; stroke: string; strokeWidth: number } & ShapeExtras)
  | ({ kind: 'ellipse'; left: number; top: number; rx: number; ry: number; fill: string; stroke: string; strokeWidth: number } & ShapeExtras)
  | { kind: 'line'; points: [number, number, number, number]; stroke: string; strokeWidth: number }
  | { kind: 'arrow'; points: [number, number, number, number]; look: ArrowLook; stroke: string; strokeWidth: number }
  | ({ kind: 'path'; shape: ShapeKind; left: number; top: number; width: number; height: number; fill: string; stroke: string; strokeWidth: number } & ShapeExtras)
  | { kind: 'text'; left: number; top: number; text: string; fontSize: number; fill: string; width?: number }

const shapeLook = ({ fill, stroke, strokeWidth, opacity, textFit, textSide, cornerRadius }: ShapeStyle) => ({ fill, stroke, strokeWidth, opacity, textFit, ...(textSide !== undefined && { textSide }), ...(cornerRadius !== undefined && { cornerRadius }) })

export function shapeAt(tool: ShapeTool, x: number, y: number, choice: DrawChoice = DEFAULT_CHOICE, scale = 1): ShapeSpec {
  const size = mmToPx(20) * scale
  const look = shapeLook(choice.style)
  const sized = (shape: ShapeKind) => {
    const { width, height } = clickSize(shape, choice.style)
    return choice.style.size ? { width, height } : { width: width * scale, height: height * scale }
  }
  switch (tool) {
    case 'rectangle': {
      const { width, height } = sized('rectangle')
      return { kind: 'rectangle', left: x - width / 2, top: y - height / 2, width, height, ...look }
    }
    case 'ellipse': {
      const { width, height } = sized('ellipse')
      return { kind: 'ellipse', left: x - width / 2, top: y - height / 2, rx: width / 2, ry: height / 2, ...look }
    }
    case 'shape': {
      const { width, height } = sized(choice.shape)
      return { kind: 'path', shape: choice.shape, left: x - width / 2, top: y - height / 2, width, height, ...look }
    }
    case 'line':
      return { kind: 'line', points: [x - size / 2, y, x + size / 2, y], stroke: DEFAULT_STROKE, strokeWidth: 2 }
    case 'arrow':
      return { kind: 'arrow', points: [x - size / 2, y, x + size / 2, y], look: choice.look, stroke: DEFAULT_STROKE, strokeWidth: 2 }
    case 'text':
      return { kind: 'text', left: x, top: y - 10 * scale, text: 'Label', fontSize: 16 * scale, fill: DEFAULT_STROKE }
  }
}

const SLANTED_SHAPES: ReadonlySet<ShapeKind> = new Set<ShapeKind>(['triangle', 'right-triangle', 'diamond', 'trapezoid', 'parallelogram', 'pentagon', 'polygon', 'octagon', 'star'])

export function shapeFromDrag(tool: Exclude<ShapeTool, 'text'>, start: XY, end: XY, shift = false, choice: DrawChoice = DEFAULT_CHOICE): ShapeSpec {
  let dx = end.x - start.x
  let dy = end.y - start.y
  if (tool === 'line' || tool === 'arrow') {
    if (shift) {
      const length = Math.hypot(dx, dy)
      const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4)
      dx = length * Math.cos(angle)
      dy = length * Math.sin(angle)
    }
    const points: [number, number, number, number] = [start.x, start.y, start.x + dx, start.y + dy]
    return tool === 'arrow' ? { kind: 'arrow', points, look: choice.look, stroke: DEFAULT_STROKE, strokeWidth: 2 } : { kind: 'line', points, stroke: DEFAULT_STROKE, strokeWidth: 2 }
  }
  const slanted = tool === 'shape' && SLANTED_SHAPES.has(choice.shape)
  const ratio = slanted ? (shift ? undefined : clickSize(choice.shape, { ...choice.style, size: undefined })) : shift ? { width: 1, height: 1 } : undefined
  if (ratio) {
    const times = Math.max(Math.abs(dx) / ratio.width, Math.abs(dy) / ratio.height)
    dx = Math.sign(dx || 1) * ratio.width * times
    dy = Math.sign(dy || 1) * ratio.height * times
  }
  const left = Math.min(start.x, start.x + dx)
  const top = Math.min(start.y, start.y + dy)
  const width = Math.abs(dx)
  const height = Math.abs(dy)
  const style = shapeLook(choice.style)
  if (tool === 'shape') return { kind: 'path', shape: choice.shape, left, top, width, height, ...style }
  return tool === 'rectangle'
    ? { kind: 'rectangle', left, top, width, height, ...style }
    : { kind: 'ellipse', left, top, rx: width / 2, ry: height / 2, ...style }
}

export function pressOnObject(tool: Exclude<ShapeTool, 'text'>): 'select' | 'draw' {
  return tool === 'arrow' || tool === 'line' ? 'draw' : 'select'
}
