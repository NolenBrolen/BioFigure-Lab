// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'

import { cleanSvg } from './svg-clean'

const NS = 'xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"'
const svg = (inner: string, attrs = 'width="100" height="50"') => `<svg ${NS} ${attrs}>${inner}</svg>`

function cleaned(text: string): string {
  const result = cleanSvg(text)
  if (!result.ok) throw new Error(result.message)
  return result.svg
}

describe('cleaning an uploaded SVG', () => {
  it('keeps shapes, gradients, text and #id references', () => {
    const out = cleaned(
      svg(
        '<defs><linearGradient id="g"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient><clipPath id="c"><rect width="10" height="10"/></clipPath></defs>' +
          '<rect id="a" width="40" height="40" fill="url(#g)" clip-path="url(#c)" style="stroke:#000;fill:url(#g)"/>' +
          '<use href="#a" x="50"/><text x="5" y="5">Label</text><path d="M0 0L10 10"/>',
      ),
    )
    for (const part of ['<linearGradient', 'url(#g)', 'clip-path="url(#c)"', 'href="#a"', '>Label<', '<path d="M0 0L10 10"']) expect(out).toContain(part)
  })

  it('removes scripts, event handlers and foreignObject', () => {
    const out = cleaned(
      svg(
        '<script>alert(1)</script><rect width="5" height="5" onload="alert(2)" onclick="alert(3)"/>' +
          '<foreignObject width="50" height="50"><body xmlns="http://www.w3.org/1999/xhtml"><iframe src="http://evil.test"/><p>hi</p></body></foreignObject>',
        'width="100" height="50" onload="alert(4)"',
      ),
    )
    expect(out).not.toMatch(/script|alert|onload|onclick|foreignObject|iframe|evil|<p>/i)
    expect(out).toContain('<rect')
  })

  it('removes links that point outside the file, and keeps same-file and small embedded pictures', () => {
    const out = cleaned(
      svg(
        '<a href="javascript:alert(1)"><rect id="r" width="5" height="5"/></a>' +
          '<image href="http://evil.test/a.png" width="5" height="5"/>' +
          '<image xlink:href="data:text/html;base64,PHNjcmlwdD4=" width="5" height="5"/>' +
          '<image href="data:image/svg+xml;base64,PHN2Zy8+" width="5" height="5"/>' +
          '<image href="file.png" width="5" height="5"/>' +
          '<use href="http://evil.test/x.svg#a"/><use xlink:href="#r"/>' +
          '<image href="data:image/png;base64,iVBORw0KGgo=" width="5" height="5"/>',
      ),
    )
    expect(out).not.toMatch(/javascript|evil|text\/html|image\/svg|file\.png/)
    expect(out).toContain('xlink:href="#r"')
    expect(out).toContain('data:image/png;base64,iVBORw0KGgo=')
  })

  it('removes link animations, @import and outside url() in styles', () => {
    const out = cleaned(
      svg(
        '<style>@import url(http://evil.test/a.css); .a { fill: url(http://evil.test/p); stroke: url(#ok); } .b { background: u\\72l(http://evil.test/q) }</style>' +
          '<rect class="a" width="5" height="5" style="fill:url(http://evil.test/z);background:image-set(\'http://evil.test/i.png\' 1x);b:-webkit-image-set(\'http://evil.test/j.png\' 1x)" filter="url(http://evil.test/f.svg#x)"/>' +
          '<a id="l" href="#l"><animate attributeName="href" to="javascript:alert(1)"/><set attributeName="xlink:href" to="javascript:alert(1)"/></a>',
      ),
    )
    expect(out).not.toMatch(/@import|url\(http|javascript|<animate|<set|image-set|evil\.test\/[ij]/i)
    expect(out).toContain('url(#ok)')
  })

  it('refuses entity bombs and DOCTYPEs, files that are not SVG, and empty ones', () => {
    const bomb = `<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;">]><svg ${NS}><text>&b;</text></svg>`
    const refused = cleanSvg(bomb)
    expect(refused.ok).toBe(false)
    expect(cleanSvg('<svg><unclosed></svg>').ok).toBe(false)
    expect(cleanSvg('<html xmlns="http://www.w3.org/1999/xhtml"></html>').ok).toBe(false)
    expect(cleanSvg(svg('<script>1</script>')).ok).toBe(false)
  })

  it('gives the root a viewBox and a pixel size', () => {
    expect(cleanSvg(svg('<rect width="1" height="1"/>', 'width="2in" height="30pt"'))).toMatchObject({ ok: true, width: 192, height: 40 })
    expect(cleaned(svg('<rect width="1" height="1"/>', 'width="2in" height="30pt"'))).toContain('viewBox="0 0 192 40"')
    expect(cleanSvg(svg('<rect width="1" height="1"/>', ''))).toMatchObject({ ok: true, width: 300, height: 150 })
    expect(cleanSvg(svg('<rect width="1" height="1"/>', 'viewBox="0 0 80 20"'))).toMatchObject({ ok: true, width: 80, height: 20 })
    expect(cleanSvg(svg('<rect width="1" height="1"/>', 'width="160" viewBox="0 0 80 20"'))).toMatchObject({ ok: true, width: 160, height: 40 })
  })

  it('keeps a tiny or huge size a real width above zero (found by the random tests, BIO-303)', () => {
    expect(cleanSvg(svg('<rect width="1" height="1"/>', 'width="0.004" height="0.004"'))).toMatchObject({ ok: true, width: 0.01, height: 0.01 })
    const huge = cleanSvg(svg('<rect width="1" height="1"/>', 'width="1e308" height="1"'))
    expect(huge.ok && Number.isFinite(huge.width)).toBe(true)
    expect(cleanSvg(svg('<rect width="1" height="1"/>', 'height="100" viewBox="0 0 1e308 1"'))).toMatchObject({ ok: true, width: 300, height: 100 })
  })

  it('removes url() to an outside file spelt with CSS escapes in an attribute (found by the random tests, BIO-303)', () => {
    const out = cleaned(svg('<rect width="5" height="5" fill="u\\rl(http://evil.test/a)" clip-path="\\75 rl(http://evil.test/b)" mask="URL\\(http://evil.test/c)"/>'))
    expect(out).not.toContain('\\')
    expect(out).not.toMatch(/url\(http/i)
    expect(out).toContain('<rect')
  })
})
