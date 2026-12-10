import type { Meta, StoryObj } from '@storybook/react-vite'

import { useEffect, useState, type ReactNode } from 'react'

import { EditorScene, SCENE } from './EditorScene'
import { MascotTips, type MascotStyle } from './TutorialDrafts'

type Args = { variant: MascotStyle; closeOnAction: boolean }

function FitToWindow({ children }: { children: ReactNode }) {
  const fit = () => Math.min(1, (window.innerWidth - 32) / SCENE.w, (window.innerHeight - 32) / SCENE.h)
  const [scale, setScale] = useState(fit)
  useEffect(() => {
    const update = () => setScale(fit())
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  })
  return <div style={{ zoom: scale }}>{children}</div>
}

const meta = {
  title: 'Drafts/Tutorial cards',
  parameters: { layout: 'centered' },
  args: { closeOnAction: false },
  argTypes: { variant: { table: { disable: true } }, closeOnAction: { name: 'Close when you drag or press the button again', control: 'boolean' } },
  render: ({ variant, closeOnAction }) => (
    <FitToWindow>
      <EditorScene selected>
        <MascotTips key={variant} variant={variant} closeOnAction={closeOnAction} />
      </EditorScene>
    </FitToWindow>
  ),
} satisfies Meta<Args>

export default meta
type Story = StoryObj<Args>

/** H: Cell Buddy pops out of the dot with a little spin, next to a white speech bubble with a blue outline. */
export const HPop: Story = { name: 'H · Buddy pops out of the dot', args: { variant: 'pop', closeOnAction: false } }

/** I: Cell Buddy slides up big in the bottom-left corner of the canvas and talks in a bubble; the pressed button glows. */
export const ICorner: Story = { name: 'I · Buddy in the corner', args: { variant: 'corner', closeOnAction: false } }

/** J: the slim blue tip you picked, with a small Cell Buddy that wiggles in place of the sparkle. */
export const JSlim: Story = { name: 'J · Slim blue tip with Buddy', args: { variant: 'slim', closeOnAction: false } }

/** K: a tiny Cell Buddy bobs on the button instead of a dot; pressing the button gives a thought bubble. */
export const KRider: Story = { name: 'K · Tiny Buddy instead of a dot', args: { variant: 'rider', closeOnAction: false } }
