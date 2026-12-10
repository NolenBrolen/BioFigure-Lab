import { Control, FabricObject, IText, Textbox, controlsUtils, type TransformActionHandler } from 'fabric'

function wrappingBox(text: IText, ownProperties: string[]): Textbox {
  const keys = Object.keys(text.toObject(ownProperties as never[]) as object).filter((key) => !['type', 'version', 'text', 'styles'].includes(key))
  const values = Object.fromEntries(keys.map((key) => [key, text.get(key) as unknown]))
  return new Textbox(text.text, { ...values, styles: structuredClone(text.styles) })
}

export function setUpTextHandles(ownProperties: string[]): void {
  const resize: TransformActionHandler = (event, transform, x, y) => {
    const target = transform.target as IText
    const canvas = target.canvas
    if (!(target instanceof Textbox) && canvas) {
      const box = wrappingBox(target, ownProperties)
      // Set first: Fabric ends the drag if the object being dragged is deselected.
      transform.target = box
      canvas.insertAt(canvas.getObjects().indexOf(target), box)
      canvas.setActiveObject(box)
      canvas.remove(target)
    }
    return controlsUtils.changeWidth(event, transform, x, y)
  }
  const createControls = () => {
    const { controls } = FabricObject.createControls()
    delete controls.mt
    delete controls.mb
    for (const key of ['ml', 'mr']) {
      const side = controls[key]
      if (side) controls[key] = Object.assign(new Control(), side, { actionName: 'resizing', actionHandler: resize })
    }
    return { controls }
  }
  IText.createControls = createControls
  Textbox.createControls = createControls
}
