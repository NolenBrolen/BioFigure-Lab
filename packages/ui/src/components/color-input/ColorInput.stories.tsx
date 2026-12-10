import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'

import { Example, Examples } from '../../stories/Examples'
import { ColorInput, type ColorLook } from './ColorInput'

function Field({ label, look, start, noneLabel }: { label: string; look: ColorLook; start?: string; noneLabel?: string }) {
  const [color, setColor] = useState(start)
  return <ColorInput label={label} look={look} value={color} noneLabel={noneLabel} onChange={(next) => setColor(next ?? undefined)} used={() => ['#dbeafe', '#2563eb', '#16a34a']} className="w-36" />
}

const meta = {
  title: 'Components/ColorInput',
  component: ColorInput,
  args: { label: 'Fill', onChange: () => undefined },
} satisfies Meta<typeof ColorInput>

export default meta
type Story = StoryObj<typeof meta>

/** Type a hex code, or open the swatches with the button on the left. */
export const Examples_: Story = {
  name: 'Examples',
  parameters: { controls: { disable: true } },
  render: () => (
    <Examples>
      <Example title="Fill and outline of a shape">
        <div className="flex h-96 items-start gap-2">
          <Field label="Fill" look="fill" start="#dbeafe" noneLabel="No fill" />
          <Field label="Outline" look="outline" start="#2563eb" noneLabel="No outline" />
        </div>
      </Example>
      <Example title="Plain swatch, no color yet">
        <Field label="Text color" look="swatch" />
      </Example>
      <Example title="Several objects with different colors">
        <ColorInput label="Mixed fill" mixed noneLabel="No fill" onChange={() => undefined} className="w-36" />
      </Example>
    </Examples>
  ),
}
