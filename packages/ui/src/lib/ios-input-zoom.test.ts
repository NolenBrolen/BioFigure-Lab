import { describe, expect, it } from 'vitest'

import { stopIosInputZoom } from './ios-input-zoom'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const IPAD_DESKTOP_MODE = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15'
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'

/** A stand-in page with just a viewport tag. */
function page(content = 'width=device-width, initial-scale=1') {
  const attrs = new Map([['content', content]])
  const meta = {
    getAttribute: (name: string) => attrs.get(name) ?? null,
    setAttribute: (name: string, value: string) => void attrs.set(name, value),
  }
  const doc = { querySelector: (selector: string) => (selector === 'meta[name="viewport"]' ? meta : null) } as unknown as Pick<Document, 'querySelector'>
  return { doc, content: () => attrs.get('content') }
}

describe('stopIosInputZoom', () => {
  it('adds maximum-scale=1 on an iPhone and keeps the rest of the tag', () => {
    const p = page()
    stopIosInputZoom(p.doc, { userAgent: IPHONE, maxTouchPoints: 5 })
    expect(p.content()).toBe('width=device-width, initial-scale=1, maximum-scale=1')
  })

  it('also catches an iPad that asks for the desktop site', () => {
    const p = page()
    stopIosInputZoom(p.doc, { userAgent: IPAD_DESKTOP_MODE, maxTouchPoints: 5 })
    expect(p.content()).toContain('maximum-scale=1')
  })

  it('leaves Android and desktop alone, so pinch-zoom is never blocked there', () => {
    for (const nav of [
      { userAgent: ANDROID, maxTouchPoints: 5 },
      { userAgent: IPAD_DESKTOP_MODE, maxTouchPoints: 0 }, // a real Mac
    ]) {
      const p = page()
      stopIosInputZoom(p.doc, nav)
      expect(p.content()).toBe('width=device-width, initial-scale=1')
    }
  })

  it('adds it only once', () => {
    const p = page()
    stopIosInputZoom(p.doc, { userAgent: IPHONE, maxTouchPoints: 5 })
    stopIosInputZoom(p.doc, { userAgent: IPHONE, maxTouchPoints: 5 })
    expect(p.content()?.match(/maximum-scale/g)).toHaveLength(1)
  })

  it('still works as plain inlined text, the way the site runs it', () => {
    // Base.astro inlines the function's source, so it must not lean on imports.
    const p = page()
    // Running the source text is the point of this test: it is what the site's inline script does.
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const inlined = new Function('doc', 'nav', `(${stopIosInputZoom.toString()})(doc, nav)`) as (doc: unknown, nav: unknown) => void
    inlined(p.doc, { userAgent: IPHONE, maxTouchPoints: 5 })
    expect(p.content()).toContain('maximum-scale=1')
  })
})
