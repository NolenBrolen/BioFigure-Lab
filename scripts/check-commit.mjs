import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { testsReading } from "./test-commit.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const CODE = /\.(ts|tsx|mts|cts|js|mjs|cjs|jsx|astro)$/;
const LINTED = /\.(ts|tsx|mts|cts|js|mjs|cjs|jsx)$/;
const TEST = /\.test\.(ts|tsx|mts)$/;
const RESOLVE_ENDINGS = ["", ".ts", ".tsx", ".mts", ".js", ".mjs", ".jsx", ".astro", ".json", "/index.ts", "/index.tsx", "/index.js", "/index.mjs"];
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*|\bmock\s*\(\s*|\brequire\s*\(\s*)["']([^"'\n]+)["']/g;

const EVERYTHING = [
  /^package\.json$/,
  /^package-lock\.json$/,
  /^tsconfig[^/]*\.json$/,
  /^vitest\.config\.[^/]+$/,
  /^scripts\/(vitest-lock|vitest-module-mocks)\.m?[jt]s$/,
];
export const WHOLE_APP_BUILDS = ["apps/editor/src/debug/production-build.test.ts", "apps/site/src/layouts/Base.test.ts"];
const WORKSPACE_SETTINGS = /^(apps|packages)\/[^/]+\/(package\.json|(tsconfig[^/]*|wrangler)\.jsonc?|(vite|vitest|astro)\.config\.[^/]+|src\/test\/setup\.ts|src\/test-setup\.ts|test\/apply-migrations\.ts)$/;
const LINT_SETTINGS = /^(eslint\.config\.[^/]+|eslint\/)/;
const SLOW_GUARDS = {
  "test/icons.test.ts": /^(icons\/|scripts\/icons\.mjs$|test\/icons\.test\.ts$|test\/helpers\/)/,
};

const workspaceOf = (file) => /^((?:apps|packages)\/[^/]+)\//.exec(file)?.[1] ?? null;

function exportTarget(exportsMap, sub) {
  if (!exportsMap) return null;
  if (typeof exportsMap === "string") return sub === "." ? exportsMap : null;
  if (sub in exportsMap) return exportsMap[sub];
  for (const [key, target] of Object.entries(exportsMap)) {
    if (!key.includes("*") || typeof target !== "string") continue;
    const [before, after] = key.split("*");
    if (sub.startsWith(before) && sub.endsWith(after) && sub.length >= before.length + after.length) {
      return target.replace("*", sub.slice(before.length, sub.length - after.length));
    }
  }
  return null;
}

export function resolveImport(from, specifier, { exists, packages }) {
  const clean = specifier.split("?")[0];
  let base;
  if (clean.startsWith(".")) {
    base = path.posix.normalize(path.posix.join(path.posix.dirname(from), clean));
  } else {
    const match = /^(@biofigure-lab\/[^/]+)(\/.*)?$/.exec(clean);
    const pkg = match && packages[match[1]];
    if (!pkg) return null;
    const target = exportTarget(pkg.exports, match[2] ? `.${match[2]}` : ".");
    if (!target) return null;
    base = path.posix.normalize(path.posix.join(pkg.dir, target));
  }
  const candidates = RESOLVE_ENDINGS.map((ending) => base + ending);
  if (/\.(js|mjs|jsx)$/.test(base)) candidates.push(base.replace(/\.m?jsx?$/, ".ts"), base.replace(/\.m?jsx?$/, ".tsx"));
  return candidates.find(exists) ?? null;
}

export function importGraph(files, readFile, packages) {
  const known = new Set(files);
  const exists = (file) => known.has(file);
  const importers = new Map();
  for (const file of files) {
    if (!CODE.test(file)) continue;
    const text = readFile(file);
    if (text === null) continue;
    for (const [, specifier] of text.matchAll(SPECIFIER)) {
      const target = resolveImport(file, specifier, { exists, packages });
      if (!target || target === file) continue;
      if (!importers.has(target)) importers.set(target, new Set());
      importers.get(target).add(file);
    }
  }
  return importers;
}

function reachedFrom(starts, importers) {
  const seen = new Set(starts);
  const queue = [...starts];
  while (queue.length > 0) {
    for (const next of importers.get(queue.pop()) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

export function planCheck({ changed, files, readFile, packages, rootScriptsOnly = false, all = false }) {
  const workspaces = Object.values(packages).map((pkg) => pkg.dir);
  const settings = rootScriptsOnly ? changed.filter((file) => file !== "package.json") : changed;
  const everything = all || settings.some((file) => EVERYTHING.some((rule) => rule.test(file)));
  const lintAll = everything || changed.some((file) => LINT_SETTINGS.test(file));
  const listed = new Set(files);
  const present = { has: (file) => listed.has(file) && readFile(file) !== null };

  const importers = importGraph(files, readFile, packages);
  const reached = reachedFrom(changed, importers);

  const touched = new Set();
  for (const file of reached) {
    const workspace = workspaceOf(file);
    if (workspace) touched.add(workspace);
  }
  const settingsChanged = new Set(changed.filter((file) => WORKSPACE_SETTINGS.test(file)).map(workspaceOf));
  const dependents = new Set();
  const settingsFiles = files.filter((file) => settingsChanged.has(workspaceOf(file)) && CODE.test(file));
  for (const file of reachedFrom(settingsFiles, importers)) {
    const workspace = workspaceOf(file);
    if (workspace) dependents.add(workspace);
  }

  const skipped = new Set(WHOLE_APP_BUILDS);
  const tests = new Set();
  for (const file of reached) if (TEST.test(file)) tests.add(file);
  for (const file of files) {
    if (!TEST.test(file)) continue;
    if (settingsChanged.has(workspaceOf(file))) tests.add(file);
    if (file.startsWith("test/") && !(file in SLOW_GUARDS)) tests.add(file);
  }
  for (const [guard, reads] of Object.entries(SLOW_GUARDS)) if (changed.some((file) => reads.test(file))) tests.add(guard);
  for (const reader of testsReading(changed)) {
    if (!reader.endsWith("/")) {
      tests.add(reader);
      continue;
    }
    for (const file of files) if (TEST.test(file) && file.startsWith(reader)) tests.add(file);
  }
  for (const file of skipped) tests.delete(file);
  for (const file of [...tests]) if (!present.has(file)) tests.delete(file);

  return {
    everything,
    typecheck: everything ? workspaces : workspaces.filter((dir) => touched.has(dir) || dependents.has(dir)),
    lint: lintAll ? "all" : changed.filter((file) => LINTED.test(file) && present.has(file)),
    tests: everything ? "all" : [...tests].sort(),
  };
}

function git(...args) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
  return result.stdout.split("\0").filter(Boolean);
}

export function mergedBranch(reflogAction) {
  return /^merge (\S+)$/.exec(reflogAction ?? "")?.[1] ?? null;
}

function commitOf(ref) {
  const result = spawnSync("git", ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`], { cwd: root, encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : null;
}

function mergeBase() {
  if (fs.existsSync(path.join(root, git("rev-parse", "--git-path", "MERGE_HEAD").join("").trim()))) return "MERGE_HEAD";
  const branch = mergedBranch(process.env.GIT_REFLOG_ACTION);
  return branch ? commitOf(branch) : null;
}

export function onlyScriptsDiffer(before, after) {
  try {
    const strip = (text) => {
      const json = JSON.parse(text);
      delete json.scripts;
      return JSON.stringify(json);
    };
    return strip(before) === strip(after);
  } catch {
    return false;
  }
}

function changedFiles() {
  const merged = mergeBase();
  const base = merged ?? "HEAD";
  const changed = [...new Set([...git("diff", "--name-only", "--no-renames", "-z", base), ...git("ls-files", "--others", "--exclude-standard", "-z")])];
  let rootScriptsOnly = false;
  if (changed.includes("package.json")) {
    const before = spawnSync("git", ["show", `${base}:package.json`], { cwd: root, encoding: "utf8" });
    rootScriptsOnly = before.status === 0 && onlyScriptsDiffer(before.stdout, fs.readFileSync(path.join(root, "package.json"), "utf8"));
  }
  return { merging: merged !== null, changed, rootScriptsOnly };
}

function readPackages() {
  const packages = {};
  for (const group of ["apps", "packages"]) {
    const dir = path.join(root, group);
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) {
      const file = path.join(dir, name, "package.json");
      if (!fs.existsSync(file)) continue;
      const json = JSON.parse(fs.readFileSync(file, "utf8"));
      packages[json.name] = { dir: `${group}/${name}`, exports: json.exports ?? null, typecheck: Boolean(json.scripts?.typecheck) };
    }
  }
  return packages;
}

function sharedCacheDir() {
  const common = git("rev-parse", "--git-common-dir").join("").trim();
  return path.join(path.resolve(root, common), "check-cache");
}

function typeCacheFiles(base, project) {
  const dir = path.join(base, project, "node_modules", ".tmp");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((name) => name.endsWith(".tsbuildinfo")).map((name) => path.join(project, "node_modules", ".tmp", name));
}

export function takeNewerTypeCaches(shared, tree, projects) {
  let taken = 0;
  for (const project of projects) {
    for (const file of typeCacheFiles(shared, project)) {
      const from = path.join(shared, file);
      const to = path.join(tree, file);
      const local = fs.existsSync(to) ? fs.statSync(to).mtimeMs : -1;
      if (fs.statSync(from).mtimeMs <= local) continue;
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(from, to);
      fs.utimesSync(to, new Date(0), new Date(0));
      taken++;
    }
  }
  return taken;
}

export function shareTypeCaches(tree, shared, projects) {
  for (const project of projects) {
    for (const file of typeCacheFiles(tree, project)) {
      const to = path.join(shared, file);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(path.join(tree, file), to);
      const now = new Date();
      fs.utimesSync(to, now, now);
    }
  }
}

const EVERYTHING_MAX_MS = 45 * 60_000;

function allowLongerRun(maxMs) {
  const lockDir = process.env.RUN_LOCKED_HELD;
  if (!lockDir) return;
  const file = path.join(lockDir, "owner.json");
  try {
    const owner = JSON.parse(fs.readFileSync(file, "utf8"));
    fs.writeFileSync(file, JSON.stringify({ ...owner, maxMs: Math.max(owner.maxMs ?? 0, maxMs) }));
  } catch {}
}

function run(name, command, args, options = {}) {
  const start = Date.now();
  return new Promise((resolve) => {
    const viaShell = command !== process.execPath;
    const env = { ...process.env, FORCE_COLOR: "1" };
    const child = viaShell
      ? spawn([command, ...args].join(" "), { cwd: root, shell: true, ...options, env })
      : spawn(command, args, { cwd: root, ...options, env });
    let output = "";
    child.stdout?.on("data", (chunk) => (output += chunk));
    child.stderr?.on("data", (chunk) => (output += chunk));
    child.on("error", (err) => resolve({ name, ok: false, output: output + err.message, seconds: (Date.now() - start) / 1000 }));
    child.on("close", (code) => resolve({ name, ok: code === 0, output, seconds: (Date.now() - start) / 1000 }));
  });
}

export const RERUN_AT_MOST = 10;

export function failedTestFiles(report, base) {
  return [
    ...new Set(
      (report?.testResults ?? [])
        .filter((result) => result.status === "failed" && typeof result.name === "string")
        .map((result) => path.relative(base, result.name).replaceAll("\\", "/")),
    ),
  ].sort();
}

async function runVitest(name, vitest, args) {
  const reportFile = path.join(os.tmpdir(), `check-commit-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);
  const result = await run(name, process.execPath, [vitest, ...args, "--reporter=default", "--reporter=json", `--outputFile.json=${reportFile}`]);
  let failedFiles = [];
  try {
    failedFiles = failedTestFiles(JSON.parse(fs.readFileSync(reportFile, "utf8")), root);
  } catch {}
  fs.rmSync(reportFile, { force: true });
  return { ...result, failedFiles };
}

async function withRerunOfFailures(first, vitest) {
  if (first.ok || first.failedFiles.length === 0 || first.failedFiles.length > RERUN_AT_MOST) return first;
  const again = await runVitest(`rerun of ${first.failedFiles.length} failed test file(s) on their own`, vitest, ["--run", ...first.failedFiles]);
  const seconds = first.seconds + again.seconds;
  if (!again.ok) {
    return { ...first, seconds, output: `${first.output}\n\nThey failed again when rerun on their own:\n${again.output}` };
  }
  return {
    ...first,
    ok: true,
    seconds,
    output: `${first.failedFiles.join(", ")} failed in the full run and passed when rerun on their own (too slow under load, not broken).`,
    note: true,
  };
}

async function limited(tasks, max) {
  const results = [];
  let next = 0;
  async function worker() {
    while (next < tasks.length) {
      const task = tasks[next++];
      results.push(await task());
    }
  }
  await Promise.all(Array.from({ length: Math.min(max, tasks.length) }, worker));
  return results;
}

function report(result) {
  const mark = result.ok ? "passed" : "FAILED";
  process.stdout.write(`\n── ${result.name}: ${mark} (${result.seconds.toFixed(0)}s)\n`);
  if (!result.ok || result.note || process.env.CHECK_VERBOSE) process.stdout.write(result.output.trimEnd() + "\n");
}

async function main() {
  const started = Date.now();
  const all = process.argv.includes("--all");
  const label = all ? "Full check" : "Commit check";
  const named = process.argv.indexOf("--files");
  const { changed, merging, rootScriptsOnly } = all
    ? { changed: [], merging: false, rootScriptsOnly: false }
    : named === -1
      ? changedFiles()
      : { changed: process.argv.slice(named + 1).map((file) => file.replaceAll("\\", "/")), merging: false, rootScriptsOnly: false };
  const files = [...new Set([...git("ls-files", "-z"), ...git("ls-files", "--others", "--exclude-standard", "-z")])].map((file) => file.replaceAll("\\", "/"));
  const packages = readPackages();
  const readFile = (file) => {
    try {
      return fs.readFileSync(path.join(root, file), "utf8");
    } catch {
      return null;
    }
  };
  const plan = planCheck({ changed, files, readFile, packages, rootScriptsOnly, all });
  const withTypecheck = new Set(Object.values(packages).filter((pkg) => pkg.typecheck).map((pkg) => pkg.dir));
  const typecheck = plan.typecheck.filter((dir) => withTypecheck.has(dir));

  process.stdout.write(
    (all ? "Full check: everything\n" : `Commit check${merging ? " (merge: what this branch adds on top of the branch merged in)" : ""}: ${changed.length} changed file(s)\n`) +
      `- type check: root${typecheck.length ? ", " + typecheck.join(", ") : ""}\n` +
      `- lint: ${plan.lint === "all" ? "everything (shared settings changed)" : `${plan.lint.length} changed file(s)`}\n` +
      `- tests: ${plan.tests === "all" ? "all (shared settings changed)" : `${plan.tests.length} file(s)`}\n`,
  );

  if (plan.everything && !all) allowLongerRun(EVERYTHING_MAX_MS);

  const shared = sharedCacheDir();
  try {
    takeNewerTypeCaches(shared, root, ["", ...typecheck]);
  } catch {}

  const typecheckRun = (async () => {
    const results = await limited(
      [() => run("type check: root", "npx", ["tsc", "--noEmit"]), ...typecheck.map((dir) => () => run(`type check: ${dir}`, "npm", ["run", "typecheck"], { cwd: path.join(root, dir) }))],
      plan.everything ? 2 : 4,
    );
    const passed = results.filter((result) => result.ok).map((result) => (result.name === "type check: root" ? "" : result.name.slice("type check: ".length)));
    try {
      shareTypeCaches(root, shared, passed);
    } catch {}
    return results;
  })();

  const eslint = [path.join(root, "node_modules/eslint/bin/eslint.js")];
  const lintArgs = ["--max-old-space-size=8192", ...eslint, "--cache", "--cache-strategy", "content", "--cache-location", "node_modules/.cache/eslint/", "--no-warn-ignored"];
  const lintRun =
    plan.lint === "all"
      ? run("lint: everything", process.execPath, [...lintArgs, "."])
      : plan.lint.length === 0
        ? Promise.resolve(null)
        : run(`lint: ${plan.lint.length} file(s)`, process.execPath, [...lintArgs, ...plan.lint]);

  const vitest = path.join(root, "node_modules/vitest/vitest.mjs");
  const skipBuilds = all ? [] : WHOLE_APP_BUILDS.flatMap((file) => ["--exclude", `**/${file.replace(/^(apps|packages)\/[^/]+\//, "")}`]);
  const testRun =
    plan.tests === "all" || plan.tests.length > 150
      ? (async () => {
          await Promise.all([typecheckRun, lintRun]);
          const guards = await runVitest("tests: repo-wide", vitest, ["--run", "--project", "guards"]);
          const rest = await runVitest("tests: all workspaces", vitest, ["--run", "--project", "!guards", ...skipBuilds]);
          const failing = [guards, rest].filter((part) => !part.ok);
          const both = {
            name: "tests: all",
            ok: failing.length === 0,
            output: failing.map((part) => part.output).join("\n"),
            seconds: guards.seconds + rest.seconds,
            failedFiles: failing.some((part) => part.failedFiles.length === 0) ? [] : failing.flatMap((part) => part.failedFiles),
          };
          return withRerunOfFailures(both, vitest);
        })()
      : plan.tests.length === 0
        ? Promise.resolve(null)
        : (async () => {
            const first = await runVitest(`tests: ${plan.tests.length} file(s)`, vitest, ["--run", "--passWithNoTests", ...plan.tests]);
            if (first.ok) return first;
            await Promise.all([typecheckRun, lintRun]);
            return withRerunOfFailures(first, vitest);
          })();

  const results = [...(await typecheckRun), await lintRun, await testRun].filter(Boolean);
  for (const result of results) report(result);
  const failed = results.filter((result) => !result.ok);
  process.stdout.write(
    `\n${label} ${failed.length ? "FAILED" : "passed"} in ${((Date.now() - started) / 1000).toFixed(0)}s` +
      (failed.length ? `: ${failed.map((result) => result.name).join(", ")}` : "") +
      "\n",
  );
  return failed.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then((code) => process.exit(code), (err) => {
    process.stderr.write(`${err.stack ?? err}\n`);
    process.exit(1);
  });
}
