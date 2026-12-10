import { fileURLToPath } from "node:url";
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { globalSetup: [fileURLToPath(new URL("../../scripts/vitest-lock.mjs", import.meta.url))], include: ['src/**/*.test.ts'], environment: 'jsdom' },
})
