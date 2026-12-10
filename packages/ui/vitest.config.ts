import { fileURLToPath } from "node:url";
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { logicProjects } from '../../scripts/vitest-module-mocks.mjs'

export default defineConfig({
  plugins: [react()],
  test: {
    globalSetup: [fileURLToPath(new URL("../../scripts/vitest-lock.mjs", import.meta.url))],
    projects: [
      ...logicProjects(import.meta.dirname),
      {
        extends: true,
        test: {
          name: 'components',
          include: ['src/**/*.test.tsx'],
          environment: 'jsdom',
          setupFiles: ['./src/test/setup.ts'],
        },
      },
    ],
  },
})
