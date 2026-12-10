import { execFileSync, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { setTimeout } from "node:timers";
import { pathToFileURL } from "node:url";

const OWNER_FILE = "owner.json";
const DEFAULT_MAX_MS = 30 * 60_000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readOwner(lockDir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(lockDir, OWNER_FILE), "utf8"));
  } catch {
    return null;
  }
}

function pidAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    // EPERM means the process exists but belongs to someone else: still alive.
    return err.code === "EPERM";
  }
}

export function isStale(lockDir, opts = {}) {
  return staleOwner(lockDir, opts) !== undefined;
}

function staleOwner(lockDir, { graceMs = 30_000 } = {}) {
  const owner = readOwner(lockDir);
  if (owner && Number.isInteger(owner.pid)) return pidAlive(owner.pid) ? undefined : owner.pid;
  try {
    return Date.now() - fs.statSync(lockDir).mtimeMs > graceMs ? null : undefined;
  } catch {
    return undefined;
  }
}

export function removeIfStillStale(lockDir, stalePid, { graceMs = 30_000 } = {}) {
  if (staleOwner(lockDir, { graceMs }) !== stalePid) return false;
  fs.rmSync(lockDir, { recursive: true, force: true });
  return true;
}

function tryAcquire(lockDir, maxMs) {
  try {
    fs.mkdirSync(lockDir);
  } catch (err) {
    if (err.code === "EEXIST") return false;
    throw err;
  }
  const owner = { pid: process.pid, cwd: process.cwd(), startedAt: new Date().toISOString(), maxMs };
  fs.writeFileSync(path.join(lockDir, OWNER_FILE), JSON.stringify(owner));
  return true;
}

export function killTree(pid) {
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
    return;
  }
  try {
    process.kill(-pid, "SIGKILL");
  } catch {
    try {
      process.kill(pid, "SIGKILL");
    } catch {}
  }
}

function queueDirOf(lockDir) {
  return `${lockDir}-queue`;
}

function takeTicket(lockDir) {
  const dir = queueDirOf(lockDir);
  fs.mkdirSync(dir, { recursive: true });
  const name = `${String(Date.now()).padStart(15, "0")}-${process.pid}`;
  fs.writeFileSync(path.join(dir, name), "");
  return path.join(dir, name);
}

function waitingAhead(lockDir, ticket) {
  const dir = queueDirOf(lockDir);
  let names;
  try {
    names = fs.readdirSync(dir).sort();
  } catch {
    return 0;
  }
  let ahead = 0;
  for (const name of names) {
    const file = path.join(dir, name);
    if (file === ticket) return ahead;
    const pid = Number(name.split("-")[1]);
    if (!Number.isInteger(pid) || !pidAlive(pid)) {
      fs.rmSync(file, { force: true });
      continue;
    }
    ahead++;
  }
  return ahead;
}

function overLimit(owner, { defaultMaxMs, stuckGraceMs }) {
  if (!owner || !Number.isInteger(owner.pid) || !owner.startedAt) return false;
  const limit = (Number.isFinite(owner.maxMs) ? owner.maxMs : defaultMaxMs) + stuckGraceMs;
  return Date.now() - Date.parse(owner.startedAt) > limit;
}

function describeOwner(owner) {
  const started = owner?.startedAt
    ? new Date(owner.startedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    : "?";
  const where = owner?.cwd ? path.relative(process.cwd(), owner.cwd) || "this folder" : "another folder";
  return `started ${started} in ${where}`;
}

export async function acquireLock(
  lockDir,
  {
    pollMs = 2000,
    timeoutMs = Infinity,
    staleGraceMs = 30_000,
    log = () => {},
    notifyMs = 60_000,
    maxMs = DEFAULT_MAX_MS,
    defaultMaxMs = DEFAULT_MAX_MS,
    stuckGraceMs = 2 * 60_000,
    shouldStop = () => false,
  } = {},
) {
  const begin = Date.now();
  const ticket = takeTicket(lockDir);
  let lastAhead = -1;
  let lastNotice = begin;
  try {
    for (;;) {
      const ahead = waitingAhead(lockDir, ticket);
      if (ahead === 0 && tryAcquire(lockDir, maxMs)) return;
      const stalePid = staleOwner(lockDir, { graceMs: staleGraceMs });
      if (stalePid !== undefined) {
        removeIfStillStale(lockDir, stalePid, { graceMs: staleGraceMs });
        continue;
      }
      const owner = readOwner(lockDir);
      if (overLimit(owner, { defaultMaxMs, stuckGraceMs })) {
        log(`The check ${describeOwner(owner)} ran past its time limit, so it is stuck: stopping it.`);
        killTree(owner.pid);
        if (readOwner(lockDir)?.pid === owner.pid) fs.rmSync(lockDir, { recursive: true, force: true });
        continue;
      }
      if (ahead !== lastAhead || Date.now() - lastNotice >= notifyMs) {
        const minutes = Math.round((Date.now() - begin) / 60_000);
        const queue = ahead > 0 ? `${ahead} more waiting ahead of this one` : "this one is next";
        log(`Another check is running (${describeOwner(owner)}); ${queue}.${minutes > 0 ? ` Waited ${minutes} min.` : " Waiting..."}`);
        lastAhead = ahead;
        lastNotice = Date.now();
      }
      if (shouldStop()) throw new Error("Stopped waiting: the command that asked for this check is gone.");
      if (Date.now() - begin >= timeoutMs) {
        throw new Error(
          `Gave up waiting after ${Math.round(timeoutMs / 60_000)} minutes. Another check still holds the lock: ${lockDir}`,
        );
      }
      await sleep(pollMs);
    }
  } finally {
    fs.rmSync(ticket, { force: true });
  }
}

export function releaseLock(lockDir) {
  const owner = readOwner(lockDir);
  if (owner?.pid !== process.pid) return false;
  fs.rmSync(lockDir, { recursive: true, force: true });
  return true;
}

export function defaultLockDir() {
  if (process.env.RUN_LOCKED_DIR) return path.resolve(process.env.RUN_LOCKED_DIR);
  // From a worktree this still points at the main repo's .git, shared by all worktrees.
  try {
    const common = execFileSync("git", ["rev-parse", "--git-common-dir"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return path.join(path.resolve(process.cwd(), common), "check-lock");
  } catch {
    return null;
  }
}

export function parseArgs(argv) {
  const args = [...argv];
  let maxMs = DEFAULT_MAX_MS;
  if (args[0] === "--max-minutes") {
    maxMs = Number(args[1]) * 60_000;
    args.splice(0, 2);
  }
  return { maxMs, command: args };
}

async function main() {
  const { maxMs, command } = parseArgs(process.argv.slice(2));
  if (command.length === 0 || !Number.isFinite(maxMs)) {
    process.stderr.write("Usage: node scripts/run-locked.mjs [--max-minutes N] <command> [args...]\n");
    return 2;
  }
  const parent = process.ppid;
  const parentGone = () => !pidAlive(parent);
  const lockDir = defaultLockDir();
  const takeLock = lockDir !== null && process.env.RUN_LOCKED_HELD !== lockDir;
  if (takeLock) {
    try {
      await acquireLock(lockDir, { maxMs, shouldStop: parentGone, log: (m) => process.stdout.write(m + "\n") });
    } catch (err) {
      process.stderr.write(err.message + "\n");
      return 1;
    }
  }
  const release = () => {
    if (takeLock) releaseLock(lockDir);
  };

  const env = lockDir === null ? process.env : { ...process.env, RUN_LOCKED_HELD: lockDir };
  const child = spawn(command.join(" "), { stdio: "inherit", shell: true, env });
  const stop = () => {
    killTree(child.pid);
    release();
    process.exit(1);
  };
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, stop);

  const started = Date.now();
  const currentLimit = () => {
    const owner = takeLock ? readOwner(lockDir) : null;
    return owner?.pid === process.pid && Number.isFinite(owner.maxMs) ? owner.maxMs : maxMs;
  };
  return new Promise((resolve) => {
    const watch = setInterval(() => {
      if (parentGone()) {
        killTree(child.pid);
        resolve(1);
        return;
      }
      if (!takeLock) return;
      const limit = currentLimit();
      if (Date.now() - started < limit) return;
      process.stderr.write(
        `\nStopped after ${Math.round(limit / 60_000)} minutes: a check should never take this long, so something in it hung. ` +
          "Run it again; if it hangs again, the last test or step it printed is the one to look at.\n",
      );
      killTree(child.pid);
      resolve(1);
    }, Math.min(5000, Math.max(200, maxMs / 4)));
    const done = (code) => {
      clearInterval(watch);
      resolve(code);
    };
    child.on("error", (err) => {
      process.stderr.write(err.message + "\n");
      done(1);
    });
    child.on("close", (code) => done(code ?? 1));
  }).finally(release);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then((code) => process.exit(code));
}
