import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'

import { Button } from '../button/Button'
import { FeatureTips } from './FeatureTips'

function Demo() {
  const [seen, setSeen] = useState<string[]>([])
  return (
    <div className="flex items-center gap-3 p-16">
      <Button data-feature-tip="frame">Add frame</Button>
      <Button variant="primary" data-feature-tip="export">
        Export
      </Button>
      <Button variant="ghost" onClick={() => setSeen([])}>
        Show the dots again
      </Button>
      <FeatureTips
        tips={[
          { id: 'frame', title: 'Add frame', body: 'Puts the icon in a frame with a label underneath.' },
          { id: 'export', title: 'Export', body: 'Save your figure as PNG, SVG or PDF.' },
        ]}
        seen={seen}
        onSeen={(id) => setSeen((s) => [...s, id])}
      />
    </div>
  )
}

const meta = {
  title: 'Components/Feature tips',
  component: Demo,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Demo>

export default meta
type Story = StoryObj<typeof meta>

/** A glowing dot marks each button with a tip not yet seen. Pressing the button shows its tip; pressing anywhere else or Escape closes it for good. */
export const Default: Story = {}
