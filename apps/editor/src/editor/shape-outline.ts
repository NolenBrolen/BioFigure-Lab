/** Fabric resizes a shape by stretching it, which would stretch round corners into ovals. */
import { CORNER_SHAPES, DOUBLE_BRACKETS, defaultCornerRadius, doubleBracketArm, doubleBracketPath, shapePath, type ShapeKind } from '@biofigure-lab/ui/lib/arrow-geometry'
import { Ellipse, Path, Rect, type FabricObject } from 'fabric'

type Outlined = FabricObject & { shapeKind?: ShapeKind; cornerRadius?: number }

const REDRAWN: ReadonlySet<ShapeKind> = new Set([...CORNER_SHAPES, 'pill', ...DOUBLE_BRACKETS])

export function kindOf(object: FabricObject): ShapeKind | undefined {
  if (object instanceof Rect) return 'rectangle'
  if (object instanceof Ellipse) return 'ellipse'
  return object instanceof Path ? (object as Outlined).shapeKind : undefined
}

export function cornerRadiusOf(object: FabricObject): number | undefined {
  const kind = kindOf(object)
  if (!kind || !CORNER_SHAPES.has(kind)) return undefined
  return (object as Outlined).cornerRadius ?? defaultCornerRadius(kind, object.width * object.scaleX, object.height * object.scaleY)
}

export function outline(kind: ShapeKind, width: number, height: number, radius?: number): { d: string; scaleX: number; scaleY: number } {
  let d = shapePath(kind, width, height, radius)
  let drawn = new Path(d)
  if (drawn.width > 0 && drawn.height > 0 && (Math.abs(drawn.width - width) > 0.01 || Math.abs(drawn.height - height) > 0.01)) {
    d = shapePath(kind, (width * width) / drawn.width, (height * height) / drawn.height, radius)
    drawn = new Path(d)
  }
  return { d, scaleX: drawn.width > 0 ? width / drawn.width : 1, scaleY: drawn.height > 0 ? height / drawn.height : 1 }
}

const drawnFor = new WeakMap<FabricObject, string>()

export function redrawOutline(object: FabricObject, force = false): boolean {
  const kind = kindOf(object)
  if (!(object instanceof Path) || !kind || !REDRAWN.has(kind)) return false
  const width = object.width * object.scaleX
  const height = object.height * object.scaleY
  const radius = cornerRadiusOf(object)
  const key = `${width.toFixed(2)} ${height.toFixed(2)} ${radius ?? ''}`
  if (!force && (drawnFor.get(object) === key || (Math.abs(object.scaleX - 1) < 1e-3 && Math.abs(object.scaleY - 1) < 1e-3))) return false
  const { d, scaleX, scaleY } = outline(kind, width, height, radius)
  object._setPath(d)
  object.set({ scaleX, scaleY, dirty: true })
  object.setCoords()
  drawnFor.set(object, key)
  return true
}

export function keepBracketArms(object: FabricObject): void {
  const kind = kindOf(object)
  if (!(object instanceof Path) || !kind || !DOUBLE_BRACKETS.has(kind) || !object.scaleX) return
  const arm = doubleBracketArm(object.width * object.scaleX, object.height * object.scaleY) / object.scaleX
  object._setPath(doubleBracketPath(kind, object.width, object.height, arm))
  object.set({ dirty: true })
}

export function applyShapeRules(object: FabricObject): void {
  if (kindOf(object) === 'circle') object.setControlsVisibility({ ml: false, mr: false, mt: false, mb: false })
}
