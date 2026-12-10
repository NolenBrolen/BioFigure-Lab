import '@testing-library/jest-dom/vitest'

import '@biofigure-lab/i18n'

import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom has no pointer capture, which sliders use while dragging. Real browsers do.
if (!('setPointerCapture' in Element.prototype)) {
  Object.assign(Element.prototype, { setPointerCapture() {}, releasePointerCapture() {}, hasPointerCapture: () => false })
}

afterEach(() => {
  cleanup()
})
