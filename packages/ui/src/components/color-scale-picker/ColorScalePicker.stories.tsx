import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'

import type { ColorScaleId } from '../../lib/color-scales'
import { ColorScalePicker } from './ColorScalePicker'

const meta = { title: 'Components/Color scale picker', parameters: { layout: 'fullscreen' } } satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

/** Every scale as a row with its strip, under Sequential and Two-sided; the picked one tinted blue. */
export const Picker: Story = {
  render: function Render() {
    const [value, setValue] = useState<ColorScaleId>('blue-red')
    return (
      <div className="min-h-screen bg-canvas p-6">
        <div className="w-[360px] rounded-lg bg-panel p-4">
          <ColorScalePicker value={value} onChange={setValue} />
        </div>
      </div>
    )
  },
}
