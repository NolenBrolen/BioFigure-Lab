import { fileURLToPath } from "node:url";
import { availableParallelism } from "node:os";
import process from "node:process";
import { configDefaults, defineConfig } from "vitest/config";

// Leave about 3 cores free for the type check and lint running alongside, and for the computer.
// Set through the environment because Vitest refuses a run in which projects have different
// numbers, and the projects don't take `maxWorkers` over from this file.
process.env.VITEST_MAX_WORKERS ??= String(Math.max(1, availableParallelism() - 3));

// One run for every test in the repo, so all of them share the same workers. Each workspace keeps
// its own Vitest config (environment, setup, its own groups), and `npm test` inside a workspace
// still runs just that workspace.
export default defineConfig({
  test: {
    globalSetup: [fileURLToPath(new URL("scripts/vitest-lock.mjs", import.meta.url))],
    // With --changed (the commit check), a change to one of these runs every test.
    forceRerunTriggers: [
      ...configDefaults.forceRerunTriggers, // package.json, vite.config.*, vitest.config.*
      "**/package-lock.json",
      "**/tsconfig*.json",
      "**/eslint.config.*",
      // Test setup files
      "**/src/test/setup.ts",
      "**/apps/api/test/apply-migrations.ts",
    ],
    projects: [
      // The repo-wide tests in test/
      { test: { name: "guards", include: ["test/**/*.test.ts"] } },
      "apps/*",
      "packages/*",
    ],
  },
});
