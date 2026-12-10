import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

type Plan = { everything: boolean; typecheck: string[]; lint: string[] | "all"; tests: string[] | "all" };
type Packages = Record<string, { dir: string; exports: unknown }>;
const { planCheck, failedTestFiles, mergedBranch, onlyScriptsDiffer } = (await import(pathToFileURL(join(process.cwd(), "scripts/check-commit.mjs")).href)) as {
  planCheck: (input: {
    changed: string[];
    files: string[];
    readFile: (file: string) => string | null;
    packages: Packages;
    rootScriptsOnly?: boolean;
    all?: boolean;
  }) => Plan;
  mergedBranch: (action: string | undefined) => string | null;
  onlyScriptsDiffer: (before: string, after: string) => boolean;
  failedTestFiles: (report: unknown, base: string) => string[];
};

const repo: Record<string, string> = {
  "packages/ui/package.json": "{}",
  "packages/ui/src/components/button/Button.tsx": 'import { tone } from "../../lib/tone";',
  "packages/ui/src/lib/tone.ts": "export const tone = 1;",
  "packages/ui/src/components/button/Button.test.tsx": 'import { Button } from "./Button";',
  "packages/ui/src/components/other/Other.test.tsx": "export {};",
  "apps/editor/package.json": "{}",
  "apps/editor/src/App.tsx": 'import { Button } from "@biofigure-lab/ui/components/button/Button";',
  "apps/editor/src/App.test.tsx": 'import App from "./App.tsx";',
  "apps/editor/src/storage.ts": "export {};",
  "apps/editor/src/debug/production-build.test.ts": 'import App from "../App.tsx";',
  "apps/api/package.json": "{}",
  "apps/api/src/index.ts": "export {};",
  "test/licenses.test.ts": "export {};",
  "test/icons.test.ts": "export {};",
  "icons/cells/b-cell.svg": "<svg/>",
  "PROJECT_NOTES.md": "notes",
};
const packages: Packages = {
  "@biofigure-lab/ui": { dir: "packages/ui", exports: { "./components/*": "./src/components/*.tsx", "./lib/*": "./src/lib/*.ts" } },
  "@biofigure-lab/editor": { dir: "apps/editor", exports: null },
  "@biofigure-lab/api": { dir: "apps/api", exports: null },
};
const plan = (...changed: string[]) =>
  planCheck({ changed, files: Object.keys(repo), readFile: (file) => repo[file] ?? null, packages });
const planWith = (options: { rootScriptsOnly?: boolean; all?: boolean }, ...changed: string[]) =>
  planCheck({ changed, files: Object.keys(repo), readFile: (file) => repo[file] ?? null, packages, ...options });

describe("the commit check checks only what a change can affect", () => {
  it("runs the tests that import the changed file, through other files and other workspaces", () => {
    const { tests, typecheck, lint } = plan("packages/ui/src/lib/tone.ts");
    expect(tests).toEqual(["apps/editor/src/App.test.tsx", "packages/ui/src/components/button/Button.test.tsx", "test/licenses.test.ts"]);
    expect(typecheck).toEqual(["packages/ui", "apps/editor"]);
    expect(lint).toEqual(["packages/ui/src/lib/tone.ts"]);
  });

  it("leaves out workspaces and tests the change can't reach", () => {
    const { tests, typecheck } = plan("apps/editor/src/storage.ts");
    expect(typecheck).toEqual(["apps/editor"]);
    expect(tests).toEqual(["test/licenses.test.ts"]);
  });

  it("never runs the tests that build a whole app: the full check does", () => {
    expect(plan("apps/editor/src/App.tsx").tests).not.toContain("apps/editor/src/debug/production-build.test.ts");
  });

  it("runs the icon tests only when icons change", () => {
    expect(plan("PROJECT_NOTES.md").tests).toEqual(["test/licenses.test.ts"]);
    expect(plan("icons/cells/b-cell.svg").tests).toContain("test/icons.test.ts");
  });

  it("checks everything when shared settings change", () => {
    for (const settings of ["package-lock.json", "package.json", "tsconfig.json"]) {
      const result = plan(settings);
      expect(result.tests, settings).toBe("all");
      expect(result.lint, settings).toBe("all");
      expect(result.typecheck, settings).toEqual(["packages/ui", "apps/editor", "apps/api"]);
    }
    expect(plan("eslint.config.js").lint).toBe("all");
  });
});

describe("failed tests get a second try on their own", () => {
  it("reruns only the test files that failed, each once", () => {
    const base = join(process.cwd());
    const report = {
      testResults: [
        { name: join(base, "apps/editor/src/screen/EditorScreen.test.tsx"), status: "failed" },
        { name: join(base, "apps/editor/src/screen/EditorScreen.test.tsx"), status: "failed" },
        { name: join(base, "test/licenses.test.ts"), status: "passed" },
        { name: join(base, "packages/ui/src/components/button/Button.test.tsx"), status: "failed" },
      ],
    };
    expect(failedTestFiles(report, base)).toEqual(["apps/editor/src/screen/EditorScreen.test.tsx", "packages/ui/src/components/button/Button.test.tsx"]);
    expect(failedTestFiles(undefined, base)).toEqual([]);
  });
});

describe("narrower settings changes", () => {
  it("a workspace's package.json checks that workspace and the ones that use it, not everything", () => {
    const result = plan("packages/ui/package.json");
    expect(result.everything).toBe(false);
    expect(result.typecheck).toEqual(["packages/ui", "apps/editor"]);
    expect(result.tests).toContain("packages/ui/src/components/other/Other.test.tsx");
    expect(result.tests).not.toContain("apps/editor/src/App.test.tsx");
  });

  it("new npm scripts in the root package.json don't check everything; other root changes still do", () => {
    expect(planWith({ rootScriptsOnly: true }, "package.json").everything).toBe(false);
    expect(planWith({ rootScriptsOnly: false }, "package.json").everything).toBe(true);
    expect(onlyScriptsDiffer('{"scripts":{"a":"x"},"type":"module"}', '{"scripts":{"a":"y"},"type":"module"}')).toBe(true);
    expect(onlyScriptsDiffer('{"devDependencies":{"a":"1"}}', '{"devDependencies":{"a":"2"}}')).toBe(false);
  });

  it("a merge that needed no conflict fixing is checked against the branch it merged in", () => {
    expect(mergedBranch("merge dev")).toBe("dev");
    expect(mergedBranch("merge refs/heads/dev")).toBe("refs/heads/dev");
    expect(mergedBranch("commit (amend)")).toBeNull();
    expect(mergedBranch(undefined)).toBeNull();
  });

  it("the full check runs everything, the whole-app builds included", () => {
    const result = planWith({ all: true });
    expect(result.tests).toBe("all");
    expect(result.lint).toBe("all");
  });
});
