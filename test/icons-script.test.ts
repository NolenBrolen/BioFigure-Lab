import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

it("refuses to replace a tracked icons/ folder, before downloading anything", () => {
  const tracked = spawnSync("git", ["ls-files", "--", "icons"], { cwd: process.cwd(), encoding: "utf8" });
  if (!tracked.stdout.trim()) return;
  const readme = path.join(process.cwd(), "icons/README.md");
  const before = fs.readFileSync(readme, "utf8");
  const run = spawnSync(process.execPath, ["scripts/icons.mjs"], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: { ...process.env, BIOFIGURE_ICONS_URL: "file:///does-not-exist.zip" },
  });
  expect(run.status).toBe(1);
  expect(run.stderr).toContain("Nothing was downloaded");
  expect(fs.readFileSync(readme, "utf8")).toBe(before);
});
