/*
 * Stops iPhone and iPad Safari from zooming in when a text field is tapped
 * (BIO-138). Safari zooms in on any focused field whose text is under 16 px,
 * and the interface text is 13 px.
 *
 * Adding `maximum-scale=1` to the viewport tag stops that zoom. Since iOS 10
 * Safari ignores it for pinching, so people can still pinch-zoom the page.
 * Android ignores neither: there it would block pinch-zoom, and Android
 * doesn't zoom on a tapped field anyway, so only Apple touch devices get it.
 *
 * The site inlines this function in the page head (Base.astro), so it must
 * stay self-contained: no imports, nothing from outside its own body.
 */
export function stopIosInputZoom(
  doc: Pick<Document, 'querySelector'> = document,
  nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = navigator,
): void {
  // iPads ask for the desktop site and say "Macintosh"; touch points give them away.
  const apple = /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1)
  if (!apple) return
  const meta = doc.querySelector('meta[name="viewport"]')
  if (!meta) return
  const content = meta.getAttribute('content') ?? ''
  if (/maximum-scale/i.test(content)) return
  meta.setAttribute('content', content ? `${content}, maximum-scale=1` : 'maximum-scale=1')
}
