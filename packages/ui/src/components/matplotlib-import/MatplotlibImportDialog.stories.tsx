import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'

import { Button } from '../button/Button'
import { GraphPanel } from '../graph-panel/GraphPanel'
import { MatplotlibImportDialog } from './MatplotlibImportDialog'

const meta = { title: 'Components/Matplotlib import dialog', parameters: { layout: 'fullscreen' } } satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

/** Opens from the Graph panel's "Import matplotlib chart…" button. */
export const FromGraphPanel: Story = {
  render: function Render() {
    const [open, setOpen] = useState(true)
    return (
      <div className="min-h-screen bg-canvas p-6">
        <GraphPanel picked="bar" onPick={() => {}} errorBars="sd" onErrorBarsChange={() => {}} onImportMatplotlib={() => setOpen(true)} className="w-72 rounded-lg bg-panel p-3" />
        <MatplotlibImportDialog open={open} onOpenChange={setOpen} onFile={() => setOpen(false)} />
      </div>
    )
  },
}

/** While a file is being read. */
export const Busy: Story = {
  render: () => <MatplotlibImportDialog open busy onOpenChange={() => {}} onFile={() => {}} />,
}

/** On a phone it is a sheet. */
export const Sheet: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  render: function Render() {
    const [open, setOpen] = useState(true)
    return (
      <div className="min-h-screen bg-canvas p-6">
        <Button onClick={() => setOpen(true)}>Open</Button>
        <MatplotlibImportDialog open={open} onOpenChange={setOpen} onFile={() => setOpen(false)} placement="sheet" />
      </div>
    )
  },
}
