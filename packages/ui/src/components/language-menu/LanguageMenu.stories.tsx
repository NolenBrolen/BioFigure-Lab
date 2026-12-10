import type { Meta, StoryObj } from '@storybook/react-vite'

import { LanguageMenu } from './LanguageMenu'

const meta = {
  title: 'Components/Language menu',
  component: LanguageMenu,
} satisfies Meta<typeof LanguageMenu>

export default meta
type Story = StoryObj<typeof meta>

/** The globe button: it opens the list of all languages, with a check on the current one. */
export const Default: Story = {}

/** The plain text look for top bars with text links: globe, current language code and a small chevron, no box. */
export const Text: Story = { args: { look: 'text' } }
