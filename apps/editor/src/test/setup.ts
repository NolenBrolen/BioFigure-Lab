import '@testing-library/jest-dom/vitest'

import '@biofigure-lab/i18n'

import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom has no matchMedia (the theme hook asks it for the system color scheme).
if (typeof window.matchMedia !== 'function') {
  Object.assign(window, {
    matchMedia: (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }),
  })
}

afterEach(() => {
  cleanup()
})
