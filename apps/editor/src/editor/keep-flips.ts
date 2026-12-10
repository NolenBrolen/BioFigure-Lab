// Fabric re-works an object's turn and flips whenever it moves it between planes: into a selection of several
import { ActiveSelection, Canvas, Point, type FabricObject } from 'fabric'

type Turn = { flipX: boolean; flipY: boolean; angle: number }

const turnOf = (object: FabricObject): Turn => ({ flipX: object.flipX, flipY: object.flipY, angle: object.angle })

/** Put back the flips the object had before Fabric re-worked it, if Fabric swapped both for a half turn. */
export function keepFlips(object: FabricObject, before: Turn): void {
  if (object.flipX === before.flipX || object.flipY === before.flipY) return
  const center = object.getRelativeCenterPoint()
  const half = object.angle - 180
  const angle = [half, half + 360, half - 360].reduce((best, a) => (Math.abs(a - before.angle) < Math.abs(best - before.angle) ? a : best))
  object.set({ flipX: before.flipX, flipY: before.flipY, angle })
  object.setPositionByOrigin(new Point(center.x, center.y), 'center', 'center')
}

type PlaneChange = (this: ActiveSelection, object: FabricObject, removeParentTransform?: boolean) => void
let patched = false

function keepFlipsInSelections(): void {
  if (patched) return
  patched = true
  const selection = ActiveSelection.prototype as unknown as { _enterGroup: PlaneChange; _exitGroup: PlaneChange }
  for (const name of ['_enterGroup', '_exitGroup'] as const) {
    const change = selection[name]
    selection[name] = function (object, removeParentTransform) {
      const before = turnOf(object)
      change.call(this, object, removeParentTransform)
      keepFlips(object, before)
    }
  }
}

export function keepFlipsOn(canvas: Canvas): void {
  keepFlipsInSelections()
  const own = canvas as unknown as { _realizeGroupTransformOnObject: (object: FabricObject) => Partial<FabricObject> }
  const realize = own._realizeGroupTransformOnObject.bind(canvas)
  own._realizeGroupTransformOnObject = (object) => {
    const before = turnOf(object)
    const original = realize(object)
    // Fabric puts these back once the object is saved, so the object in the selection stays as it was.
    if ('angle' in original) keepFlips(object, before)
    return original
  }
}
