import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

type Record = { commit: string; branch: string; date: string };
const script = join(process.cwd(), "scripts/full-check-record.mjs");
const lib = (await import(pathToFileURL(script).href)) as {
  parseRecord: (text: string) => Record | null;
  formatStatus: (r: Record | null, info: { onDev: boolean; merges: string[] }) => string;
};

const saved: Record = { commit: "abcdef1234567890", branch: "dev", date: "2026-12-08T10:00:00.000Z" };

describe("full check record: the text", () => {
  it("reads a saved record and refuses anything else", () => {
    expect(lib.parseRecord(JSON.stringify(saved))).toEqual(saved);
    expect(lib.parseRecord("not json")).toBeNull();
    expect(lib.parseRecord(JSON.stringify({ commit: 1 }))).toBeNull();
  });

  it("says when there is no record", () => {
    expect(lib.formatStatus(null, { onDev: false, merges: [] })).toMatch(/No green full check recorded/);
  });

  it("lists the merges on dev since the record", () => {
    const text = lib.formatStatus(saved, { onDev: true, merges: ["111 Merge bio-1", "222 Merge bio-2"] });
    expect(text).toContain("abcdef12");
    expect(text).toContain("2 commit(s) on dev since then");
    expect(text).toContain("222 Merge bio-2");
  });

  it("says dev is covered when nothing came after it, and when the commit is not on dev", () => {
    expect(lib.formatStatus(saved, { onDev: true, merges: [] })).toMatch(/dev is covered/);
    expect(lib.formatStatus(saved, { onDev: false, merges: [] })).toMatch(/not on dev/);
  });
});

describe("full check record: the commands", { timeout: 30_000 }, () => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")));
  const made: string[] = [];
  afterAll(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

  function makeRepo() {
    const dir = mkdtempSync(join(tmpdir(), "full-check-"));
    made.push(dir);
    const git = (...args: string[]) => execFileSync("git", args, { cwd: dir, env, encoding: "utf8" }).trim();
    git("init", "-q", "-b", "dev");
    git("config", "user.email", "t@example.test");
    git("config", "user.name", "t");
    git("config", "commit.gpgsign", "false");
    writeFileSync(join(dir, "a.txt"), "1");
    git("add", ".");
    git("commit", "-q", "-m", "first");
    const run = (command: string) => spawnSync(process.execPath, [script, command], { cwd: dir, env, encoding: "utf8" }).stdout;
    return { dir, git, run, file: join(dir, ".git", "biofigure-full-check.json") };
  }

  it("records a clean tree, and status lists the commits after it", () => {
    const { dir, git, run, file } = makeRepo();
    expect(run("status")).toMatch(/No green full check recorded/);
    expect(run("record")).toMatch(/Full check recorded/);
    expect((JSON.parse(readFileSync(file, "utf8")) as Record).commit).toBe(git("rev-parse", "HEAD"));
    expect(run("status")).toMatch(/dev is covered/);

    writeFileSync(join(dir, "b.txt"), "2");
    git("add", ".");
    git("commit", "-q", "-m", "second");
    expect(run("status")).toMatch(/1 commit\(s\) on dev since then[\s\S]*second/);
  });

  it("records nothing for a commit that is not on dev, and keeps the old record", () => {
    const { dir, git, run, file } = makeRepo();
    run("record");
    const before = readFileSync(file, "utf8");
    git("switch", "-q", "-c", "feature");
    writeFileSync(join(dir, "f.txt"), "f");
    git("add", ".");
    git("commit", "-q", "-m", "feature work");
    expect(run("record")).toMatch(/not on dev/);
    expect(readFileSync(file, "utf8")).toBe(before);
  });

  it("records although an untracked file is lying around", () => {
    const { dir, run, file } = makeRepo();
    writeFileSync(join(dir, "scratch.md"), "notes");
    expect(run("record")).toMatch(/Full check recorded:/);
    expect(existsSync(file)).toBe(true);
  });

  it("records nothing while a tracked file has uncommitted changes", () => {
    const { dir, run, file } = makeRepo();
    run("record");
    const before = readFileSync(file, "utf8");
    writeFileSync(join(dir, "a.txt"), "changed");
    expect(run("record")).toMatch(/tracked files have uncommitted changes/);
    expect(readFileSync(file, "utf8")).toBe(before);
  });
});
