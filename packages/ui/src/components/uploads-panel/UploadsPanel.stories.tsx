import type { Meta, StoryObj } from '@storybook/react-vite'

import { UploadsPanel, type UploadsPanelItem } from './UploadsPanel'

/** A flat colored picture as a small SVG address, so the stories need no files. */
const swatch = (color: string, shape: 'rect' | 'circle' = 'rect', ratio = 0.75) => {
  const body = shape === 'circle' ? `<circle cx="50" cy="${50 * ratio}" r="${40 * ratio}" fill="${color}"/>` : `<rect width="100" height="${100 * ratio}" rx="4" fill="${color}"/>`
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 ${100 * ratio}">${body}</svg>`)}`
}

const ITEMS: UploadsPanelItem[] = [
  { id: 'u1', name: 'HeLa_DAPI_GFP_63x.png', src: swatch('#2563eb') },
  { id: 'u2', name: 'western_blot_p53.jpg', src: swatch('#71717a', 'rect', 0.5) },
  { id: 'u3', name: 'gel_run_0412.png', src: swatch('#0d9488') },
  { id: 'u4', name: 'lab_logo.svg', src: swatch('#e11d48', 'circle', 1) },
  { id: 'u5', name: 'mouse_liver_HE.jpg', src: swatch('#c026d3') },
  { id: 'u6', name: 'colonies_plate3.webp', src: swatch('#ca8a04', 'circle', 1) },
]

const meta = {
  title: 'Components/Uploads panel',
  component: UploadsPanel,
  parameters: { layout: 'centered' },
  args: {
    items: ITEMS,
    spaceText: 'Uploads use 142 MB of about 1 GB · in this browser',
    spaceUsed: 0.14,
    dragType: 'application/x-biofigure-upload',
    onUpload: () => undefined,
    onFiles: () => undefined,
    onPlace: () => undefined,
    onRemove: () => undefined,
    onCancelUpload: () => undefined,
  },
  decorators: [(Story) => <div className="flex h-[640px] w-[360px] border bg-panel">{Story()}</div>],
} satisfies Meta<typeof UploadsPanel>

export default meta
type Story = StoryObj<typeof meta>

/** Pictures newest first; hover a thumbnail for its name and Remove. */
export const Filled: Story = {}

export const Empty: Story = { args: { items: [], spaceText: 'Nothing uploaded yet', spaceUsed: 0 } }

export const Uploading: Story = { args: { uploading: { name: 'blot_final_v3.png', detail: 'Adding · 62% of 4.8 MB', progress: 0.62 } } }

/** Over 80% of the browser's space: a note and a warning-colored bar. Nothing is blocked. */
export const SpaceRunningLow: Story = {
  args: {
    spaceText: 'Uploads use 930 MB of about 1 GB · in this browser',
    spaceUsed: 0.93,
    spaceLow: true,
    warning: 'Browser space is running low: uploads use 930 MB of about 1 GB. Remove pictures you no longer need, then add more.',
  },
}

export const Loading: Story = { args: { loading: true } }
