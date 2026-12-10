// The commit hook picks the check to run. Some worktrees run the main folder's copy of the hook on an
// older branch without `check:commit` or the lock script; relying on either would block every commit.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const hooks = join(process.cwd(), ".githooks");
// Inside a real commit git sets GIT_DIR and friends, which would point these commands at this repo.
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")));
const made: string[] = [];
afterAll(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

/** Runs the real hook in a throwaway repo; the stand-in lock script prints what it was asked to run. */
function hookRuns(scripts: Record<string, string>, { lockScript = true, hook = "pre-commit" } = {}): string {
  const dir = mkdtempSync(join(tmpdir(), "hook-"));
  made.push(dir);
  execFileSync("git", ["init", "-q"], { cwd: dir, env });
  writeFileSync(join(dir, "package.json"), JSON.stringify({ scripts }, null, 2));
  if (lockScript) {
    mkdirSync(join(dir, "scripts"));
    writeFileSync(join(dir, "scripts", "run-locked.mjs"), 'console.log("LOCKED " + process.argv.slice(2).join(" "));\n');
  }
  const result = spawnSync("git", ["-c", `core.hooksPath=${hooks}`, "hook", "run", hook], { cwd: dir, env, encoding: "utf8" });
  expect(result.status, result.stderr).toBe(0);
  return result.stdout + result.stderr;
}

describe("pre-commit hook", { timeout: 30_000 }, () => {
  it("runs the commit check where the branch has one, else the full check", () => {
    expect(hookRuns({ check: "x", "check:commit": "x" })).toContain("LOCKED npm run check:commit");
    expect(hookRuns({ check: "x" })).toMatch(/LOCKED npm run check\s*$/m);
  });

  it("runs the same check before a merge commit that needed no conflict fixing", () => {
    expect(hookRuns({ check: "x", "check:commit": "x" }, { hook: "pre-merge-commit" })).toContain("LOCKED npm run check:commit");
  });

  it("runs the check without the lock where the branch has no lock script", () => {
    const scripts = { check: `node -e "console.log('FULL CHECK RAN')"` };
    expect(hookRuns(scripts, { lockScript: false })).toContain("FULL CHECK RAN");
  });
});
