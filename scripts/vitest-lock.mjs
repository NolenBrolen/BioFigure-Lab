import process from "node:process";
import { acquireLock, defaultLockDir, releaseLock } from "./run-locked.mjs";

export const SMALL_RUN_FILES = 10;

const COMMAND_WORDS = new Set(["run", "watch", "dev", "related", "bench", "list"]);

export function cliFilters(argv) {
  const words = argv.filter((arg) => !arg.startsWith("-")).map((arg) => arg.replaceAll("\\", "/"));
  if (words.length > 0 && COMMAND_WORDS.has(words[0])) words.shift();
  return words;
}

const looksLikeFile = (word) => word.includes("/") || word.includes(".test.") || word.includes(".spec.");

const answers = new WeakMap();

export async function isSmallRun(project, argv = process.argv.slice(2)) {
  const filters = cliFilters(argv);
  const vitest = project?.vitest;
  if (filters.length === 0 || !filters.every(looksLikeFile) || typeof vitest?.globTestSpecifications !== "function") return false;
  const key = filters.join("\0");
  const cached = answers.get(vitest);
  if (cached?.key === key) return cached.small;
  let small;
  try {
    const specs = await vitest.globTestSpecifications(filters);
    small = new Set(specs.map((spec) => spec.moduleId)).size <= SMALL_RUN_FILES;
  } catch {
    small = false;
  }
  answers.set(vitest, { key, small });
  return small;
}

export default async function setup(project) {
  const lockDir = defaultLockDir();
  if (lockDir === null || process.env.RUN_LOCKED_HELD === lockDir) return undefined;
  if (project?.vitest?.config?.watch) return undefined;
  if (await isSmallRun(project)) return undefined;

  await acquireLock(lockDir, { log: (m) => process.stdout.write(m + "\n") });
  process.env.RUN_LOCKED_HELD = lockDir;

  const release = () => {
    releaseLock(lockDir);
  };
  process.on("exit", release);
  const onSignal = (signal) => {
    release();
    process.kill(process.pid, signal);
  };
  const signals = ["SIGINT", "SIGTERM"];
  for (const signal of signals) process.once(signal, onSignal);

  return () => {
    release();
    delete process.env.RUN_LOCKED_HELD;
    process.off("exit", release);
    for (const signal of signals) process.off(signal, onSignal);
  };
}
