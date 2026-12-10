import { setLanguage } from '@biofigure-lab/i18n'
import { TextControls, type TextControlsValue } from '@biofigure-lab/ui/components/text-controls/TextControls'
import { ExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { useRowFocus } from '@biofigure-lab/ui/lib/row-focus'
import { render } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import { settingGroups } from './mobile-props'

const value: TextControlsValue = { font: 'Inter', weight: 400, bold: false, size: 12, italic: false, underline: false, strikethrough: false, script: 'none', color: '#1f2937', highlight: '', align: 'left', lineSpacing: 1.16, letterSpacing: 0 }
const fonts = [{ name: 'Inter', category: 'Sans serif', family: 'Inter' }]

/** The phone's property bar on a text's rows: what the bar lists, and what a focused setting leaves showing. */
function Harness({ focus, onGroups }: { focus?: string; onGroups: (groups: ReturnType<typeof settingGroups>) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  onGroups(settingGroups(useRowFocus(ref, focus)))
  return (
    <ExpandedControls.Provider value>
      <div ref={ref}>
        <TextControls rows value={value} fonts={fonts} weights={[400, 700]} onChange={() => {}} onSymbol={() => {}} />
      </div>
    </ExpandedControls.Provider>
  )
}

describe('the phone property bar in another language', () => {
  afterEach(() => setLanguage('en'))

  it('still finds and focuses a text row when the labels are translated', async () => {
    await setLanguage('en-XA')
    let groups: ReturnType<typeof settingGroups> = []
    const { container } = render(<Harness focus="Font size" onGroups={(next) => (groups = next)} />)
    // The row is known by its English name, so the bar groups it under the "Aa" item even though the label shown is not "Font size".
    expect(groups.find((group) => group.rows.includes('Font size'))?.id).toBe('Text size')
    expect(container.querySelector('[data-prop-row="Font size"]')).not.toBeNull()
    expect(container.querySelector('[data-prop-row="Font size"]')?.closest('[hidden]')).toBeNull()
    expect(container.querySelector('[data-prop-row="Font"]')?.closest('[hidden]')).not.toBeNull()
  })
})
