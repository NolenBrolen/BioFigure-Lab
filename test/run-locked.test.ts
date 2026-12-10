import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

type Lock = {
  acquireLock: (dir: string, opts?: Record<string, unknown>) => Promise<void>;
  releaseLock: (dir: string) => boolean;
  removeIfStillStale: (dir: string, pid: number | null | undefined, opts?: Record<string, unknown>) => boolean;
};
const script = path.join(process.cwd(), "scripts/run-locked.mjs");
const lock = (await import(pathToFileURL(script).href)) as Lock;
const fast = { pollMs: 20, staleGraceMs: 100 };
const vitestLock = (await import(pathToFileURL(path.join(process.cwd(), "scripts/vitest-lock.mjs")).href)) as {
  default: (project?: unknown) => Promise<(() => void) | undefined>;
};

let tmp: string;
let dir: string;
const saved = { dir: process.env.RUN_LOCKED_DIR, held: process.env.RUN_LOCKED_HELD };
const restore = (name: "RUN_LOCKED_DIR" | "RUN_LOCKED_HELD", value: string | undefined) => {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
};
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "run-locked-"));
  dir = path.join(tmp, "check-lock");
});
afterEach(() => {
  restore("RUN_LOCKED_DIR", saved.dir);
  restore("RUN_LOCKED_HELD", saved.held);
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe("run-locked", () => {
  it("takes a free lock and records this process as owner", async () => {
    await lock.acquireLock(dir, fast);
    const owner = JSON.parse(fs.readFileSync(path.join(dir, "owner.json"), "utf8")) as { pid: number };
    expect(owner.pid).toBe(process.pid);
  });

  it("a second acquire waits until the first lock is released", async () => {
    await lock.acquireLock(dir, fast);
    let got = false;
    const second = lock.acquireLock(dir, fast).then(() => {
      got = true;
    });
    await new Promise((r) => setTimeout(r, 150));
    expect(got).toBe(false);
    lock.releaseLock(dir);
    await second;
    expect(got).toBe(true);
  });

  it("takes over a lock whose owner process is gone", async () => {
    const dead = spawnSync(process.execPath, ["-e", "0"]);
    fs.mkdirSync(dir);
    fs.writeFileSync(
      path.join(dir, "owner.json"),
      JSON.stringify({ pid: dead.pid, cwd: "x", startedAt: new Date().toISOString() }),
    );
    await lock.acquireLock(dir, fast);
    const owner = JSON.parse(fs.readFileSync(path.join(dir, "owner.json"), "utf8")) as { pid: number };
    expect(owner.pid).toBe(process.pid);
  });

  it("gives up with an error after the timeout while a live owner holds the lock", async () => {
    await lock.acquireLock(dir, fast);
    await expect(lock.acquireLock(dir, { ...fast, timeoutMs: 100 })).rejects.toThrow(/Gave up waiting/);
  });

  it("takes turns in the order the waiters arrived", async () => {
    const earlier = spawn(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], { stdio: "ignore" });
    try {
      const queue = `${dir}-queue`;
      fs.mkdirSync(queue, { recursive: true });
      const ticket = path.join(queue, `${String(Date.now() - 1000).padStart(15, "0")}-${earlier.pid}`);
      fs.writeFileSync(ticket, "");
      await expect(lock.acquireLock(dir, { ...fast, timeoutMs: 300 })).rejects.toThrow(/Gave up waiting/);
      expect(fs.existsSync(dir)).toBe(false);
      fs.rmSync(ticket);
      await lock.acquireLock(dir, fast);
      expect(fs.existsSync(dir)).toBe(true);
    } finally {
      earlier.kill();
    }
  });

  it("stops a check that runs past its time limit and takes its turn", async () => {
    const stuck = spawn(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], { stdio: "ignore" });
    const exited = new Promise((resolve) => stuck.on("exit", resolve));
    fs.mkdirSync(dir);
    fs.writeFileSync(
      path.join(dir, "owner.json"),
      JSON.stringify({ pid: stuck.pid, cwd: "x", startedAt: new Date(Date.now() - 60_000).toISOString(), maxMs: 1000 }),
    );
    await lock.acquireLock(dir, { ...fast, stuckGraceMs: 0 });
    await exited;
    const owner = JSON.parse(fs.readFileSync(path.join(dir, "owner.json"), "utf8")) as { pid: number };
    expect(owner.pid).toBe(process.pid);
  });

  it("the command line stops a command that runs past --max-minutes, and frees the lock", async () => {
    const started = Date.now();
    const code = await new Promise<number | null>((resolve) => {
      const p = spawn(process.execPath, [script, "--max-minutes", "0.02", "node", "-e", '"setTimeout(() => {}, 20000)"'], {
        env: { ...process.env, RUN_LOCKED_DIR: dir, RUN_LOCKED_HELD: undefined },
        stdio: "ignore",
      });
      p.on("close", resolve);
    });
    expect(code).toBe(1);
    expect(Date.now() - started).toBeLessThan(15_000);
    expect(fs.existsSync(dir)).toBe(false);
  }, 30_000);

  it("does not remove a lock that a live owner took after it was judged stale", () => {
    const dead = spawnSync(process.execPath, ["-e", "0"]);
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, "owner.json"), JSON.stringify({ pid: process.pid, cwd: "x", startedAt: "" }));
    expect(lock.removeIfStillStale(dir, dead.pid, { graceMs: 100 })).toBe(false);
    expect(fs.existsSync(dir)).toBe(true);
    expect(lock.removeIfStillStale(dir, null, { graceMs: 100 })).toBe(false);
    expect(fs.existsSync(dir)).toBe(true);
  });

  it("release leaves a lock that belongs to another process", () => {
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, "owner.json"), JSON.stringify({ pid: process.pid + 1, cwd: "x", startedAt: "" }));
    expect(lock.releaseLock(dir)).toBe(false);
    expect(fs.existsSync(dir)).toBe(true);
  });

  it("the command line passes the exit code of the command through and frees the lock", async () => {
    const code = await new Promise<number | null>((resolve) => {
      const p = spawn(process.execPath, [script, "node", "-e", "process.exit(3)"], {
        env: { ...process.env, RUN_LOCKED_DIR: dir },
        stdio: "ignore",
      });
      p.on("close", resolve);
    });
    expect(code).toBe(3);
    expect(fs.existsSync(dir)).toBe(false);
  });

  const run = (args: string[], env: Record<string, string | undefined>, cwd = process.cwd()) =>
    spawnSync(process.execPath, [script, ...args], { cwd, env, encoding: "utf8", timeout: 15_000 });

  it("runs at once, and leaves the lock alone, when a run above it already holds it", async () => {
    await lock.acquireLock(dir, fast);
    const result = run(["node", "--version"], { ...process.env, RUN_LOCKED_DIR: dir, RUN_LOCKED_HELD: dir });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toMatch(/^v\d+/);
    expect(fs.existsSync(path.join(dir, "owner.json"))).toBe(true);
  }, 30_000);

  it("a locked run inside a locked run finishes instead of waiting for itself", () => {
    const env = { ...process.env, RUN_LOCKED_DIR: dir, RUN_LOCKED_HELD: undefined };
    const result = run(["node", `"${script}"`, "node", "--version"], env);
    expect(result.status, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).toMatch(/^v\d+/);
    expect(fs.existsSync(dir)).toBe(false);
  }, 30_000);

  it("runs the command without a lock outside a git repo, as in a downloaded copy", () => {
    const outside = Object.fromEntries(
      Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_") && !name.startsWith("RUN_LOCKED_")),
    );
    const result = run(["node", "--version"], { ...outside, GIT_CEILING_DIRECTORIES: path.dirname(tmp) }, tmp);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toMatch(/^v\d+/);
  }, 30_000);

  describe("the Vitest setup that queues hand-run tests", () => {
    const notWatching = { vitest: { config: { watch: false } } };

    it("waits while another process holds the lock, then takes it and releases it at the end", async () => {
      process.env.RUN_LOCKED_DIR = dir;
      delete process.env.RUN_LOCKED_HELD;
      fs.mkdirSync(dir);
      const holder = spawn(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], { stdio: "ignore" });
      try {
        fs.writeFileSync(
          path.join(dir, "owner.json"),
          JSON.stringify({ pid: holder.pid, cwd: process.cwd(), startedAt: new Date().toISOString() }),
        );
        let teardown: (() => void) | undefined;
        let started = false;
        const setup = vitestLock.default(notWatching).then((t) => {
          started = true;
          teardown = t;
        });
        await new Promise((r) => setTimeout(r, 300));
        expect(started).toBe(false);

        holder.kill();
        await new Promise((r) => holder.once("close", r));
        await setup;
        expect(started).toBe(true);
        expect(process.env.RUN_LOCKED_HELD).toBe(dir);
        const owner = JSON.parse(fs.readFileSync(path.join(dir, "owner.json"), "utf8")) as { pid: number };
        expect(owner.pid).toBe(process.pid);

        teardown?.();
        expect(fs.existsSync(dir)).toBe(false);
        expect(process.env.RUN_LOCKED_HELD).toBeUndefined();
      } finally {
        holder.kill();
      }
    }, 30_000);

    it("returns at once and leaves the lock alone when a run above it already holds it", async () => {
      process.env.RUN_LOCKED_DIR = dir;
      process.env.RUN_LOCKED_HELD = dir;
      await lock.acquireLock(dir, fast);
      fs.writeFileSync(path.join(dir, "owner.json"), JSON.stringify({ pid: process.pid + 1, cwd: "x", startedAt: "" }));
      expect(await vitestLock.default(notWatching)).toBeUndefined();
      expect(JSON.parse(fs.readFileSync(path.join(dir, "owner.json"), "utf8"))).toMatchObject({ pid: process.pid + 1 });
      expect(process.env.RUN_LOCKED_HELD).toBe(dir);
    });

    describe("small hand-run runs", () => {
      const savedArgv = process.argv;
      afterEach(() => {
        process.argv = savedArgv;
      });
      const finding = (count: number) => ({
        vitest: {
          config: { watch: false },
          globTestSpecifications: () => Promise.resolve(Array.from({ length: count }, (_, i) => ({ moduleId: `/f${i}.test.ts` }))),
        },
      });
      const runWith = async (args: string[], project: unknown) => {
        process.env.RUN_LOCKED_DIR = dir;
        delete process.env.RUN_LOCKED_HELD;
        process.argv = [process.execPath, "vitest", ...args];
        const teardown = await vitestLock.default(project);
        teardown?.();
        return teardown === undefined;
      };

      it("starts at once, without the lock, when the filters match 10 files or fewer", async () => {
        fs.mkdirSync(dir);
        fs.writeFileSync(path.join(dir, "owner.json"), JSON.stringify({ pid: process.pid + 1, cwd: "x", startedAt: "" }));
        expect(await runWith(["run", "test/a.test.ts"], finding(10))).toBe(true);
        expect(process.env.RUN_LOCKED_HELD).toBeUndefined();
        expect(fs.existsSync(path.join(dir, "owner.json"))).toBe(true);
      });

      it("queues when the filters match more than 10 files, or when there are no filters", async () => {
        expect(await runWith(["run", "apps/editor"], finding(11))).toBe(false);
        expect(await runWith(["--run"], finding(1))).toBe(false);
        expect(await runWith(["run", "--project=logic"], finding(1))).toBe(false);
        expect(await runWith(["run", "--project", "logic"], finding(1))).toBe(false);
        expect(await runWith(["run", "test/a.test.ts", "--project", "logic"], finding(1))).toBe(false);
      });

      it("queues when the file search fails", async () => {
        const broken = { vitest: { config: { watch: false }, globTestSpecifications: () => Promise.reject(new Error("x")) } };
        expect(await runWith(["run", "test/a.test.ts"], broken)).toBe(false);
      });
    });

    it("does not queue in watch mode", async () => {
      process.env.RUN_LOCKED_DIR = dir;
      delete process.env.RUN_LOCKED_HELD;
      expect(await vitestLock.default({ vitest: { config: { watch: true } } })).toBeUndefined();
      expect(fs.existsSync(dir)).toBe(false);
      expect(process.env.RUN_LOCKED_HELD).toBeUndefined();
    });
  });
});
