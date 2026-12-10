export const angleText = (degrees: number) => `${((Math.round(degrees) % 360) + 360) % 360}°`

const OFFSET = { x: 14, y: 16 }

export class AngleTip {
  private readonly element: HTMLDivElement

  constructor(host: HTMLElement) {
    this.element = document.createElement('div')
    this.element.setAttribute('role', 'status')
    Object.assign(this.element.style, {
      position: 'absolute',
      zIndex: '5',
      pointerEvents: 'none',
      whiteSpace: 'nowrap',
      font: '500 12px/1 Inter, system-ui, sans-serif',
      fontVariantNumeric: 'tabular-nums',
      background: '#141821',
      color: '#ffffff',
      padding: '5px 8px',
      borderRadius: '6px',
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.18)',
      display: 'none',
    })
    host.append(this.element)
  }

  show(degrees: number, x: number, y: number): void {
    Object.assign(this.element.style, { left: `${x + OFFSET.x}px`, top: `${y + OFFSET.y}px`, display: 'block' })
    this.element.textContent = angleText(degrees)
  }

  hide(): void {
    this.element.style.display = 'none'
  }

  dispose(): void {
    this.element.remove()
  }
}
