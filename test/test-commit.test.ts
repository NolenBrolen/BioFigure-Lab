import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

type Script = {
  FILE_READERS: { tests: string[] }[];
  NO_READER_NEEDED: Record<string, string>;
  testsReading: (changed: string[]) => string[];
};

const root = process.cwd();
const { FILE_READERS, NO_READER_NEEDED, testsReading } = (await import(pathToFileURL(join(root, "scripts/test-commit.mjs")).href)) as Script;

const USES_DISK = [
  /["'](node:)?(fs|fs\/promises|child_process)["']/,
  /import\s*\{[^}]*\bbuild\b[^}]*\}\s*from\s*["'](vite|astro)["']/,
];

function workspaceTests(dir: string): string[] {
  if (!existsSync(join(root, dir))) return [];
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return ["node_modules", "dist", ".wrangler", ".astro"].includes(entry.name) ? [] : workspaceTests(path);
    return /\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe("tests that read changed files", () => {
  it("every test that reads from disk or builds an app is in the table, or says why not", () => {
    const listed = FILE_READERS.flatMap((rule) => rule.tests);
    const covered = (path: string) =>
      path in NO_READER_NEEDED || listed.some((entry) => (entry.endsWith("/") ? path.startsWith(entry) : path === entry));
    const missing = [...workspaceTests("apps"), ...workspaceTests("packages")].filter(
      (path) => !covered(path) && USES_DISK.some((use) => use.test(readFileSync(join(root, path), "utf8"))),
    );
    const help = missing.map(
      (path) =>
        `${path} reads from disk or builds an app, so the commit check can't tell when to run it. ` +
        `In scripts/test-commit.mjs, add it to FILE_READERS: { reads: <pattern of the files it reads>, tests: ["${path}"] }. ` +
        `Only if no file in the repo can change its result, add it to NO_READER_NEEDED with the reason instead.`,
    );
    expect(help, help.join("\n")).toEqual([]);
  });

  it("are all still there (a renamed test would silently stop running)", () => {
    const missing = FILE_READERS.flatMap((rule) => rule.tests)
      .filter((path) => existsSync(join(root, path.split("/").slice(0, 2).join("/"))))
      .filter((path) => !existsSync(join(root, path)));
    expect(missing).toEqual([]);
  });

  it("include the ones that read icons, data and styles", () => {
    expect(testsReading(["icons/cells/b-cell.svg"])).toContain("apps/editor/src/editor/icon-library.test.ts");
    expect(testsReading(["apps/editor/src/editor/stats-fixtures/outlier.csv"])).toContain(
      "apps/editor/src/editor/chart-stats-reference.test.ts",
    );
    expect(testsReading(["packages/ui/src/styles/tokens.css"])).toContain("packages/ui/src/tokens/tokens.test.ts");
  });

  it("include the server tests for server code, which they never import", () => {
    expect(testsReading(["apps/api/src/index.ts"])).toContain("apps/api/test/");
  });

  it("leave out the tests that build a whole app: those run only in the full check", () => {
    const builds = ["apps/editor/src/debug/production-build.test.ts", "apps/site/src/layouts/Base.test.ts"];
    for (const build of builds) expect(FILE_READERS.flatMap((rule) => rule.tests)).not.toContain(build);
    for (const changed of ["packages/sync/src/index.ts", "apps/editor/src/App.tsx", "apps/site/src/pages/index.astro", "icons/locales/de.json"]) {
      for (const build of builds) expect(testsReading([changed])).not.toContain(build);
    }
    expect(testsReading(["apps/site/src/pages/index.astro"])).toContain("apps/site/src/content.test.ts");
    expect(testsReading(["PROJECT_NOTES.md"])).toEqual([]);
  });
});
