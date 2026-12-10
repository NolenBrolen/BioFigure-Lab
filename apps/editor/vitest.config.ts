import { fileURLToPath } from "node:url";
import { defineConfig } from 'vitest/config'
import { logicProjects } from '../../scripts/vitest-module-mocks.mjs'

export default defineConfig({
  test: {
    globalSetup: [fileURLToPath(new URL("../../scripts/vitest-lock.mjs", import.meta.url))],
    projects: [
      ...logicProjects(import.meta.dirname),
      {
        extends: true,
        test: { name: 'screens', include: ['src/**/*.test.tsx'], environment: 'jsdom', setupFiles: ['./src/test/setup.ts'] },
      },
    ],
  },
})
