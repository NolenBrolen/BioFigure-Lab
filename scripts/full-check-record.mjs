import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

const RECORD_FILE = "biofigure-full-check.json";

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

function recordPath() {
  return path.join(path.resolve(process.cwd(), git("rev-parse", "--git-common-dir")), RECORD_FILE);
}

export function parseRecord(text) {
  try {
    const data = JSON.parse(text);
    if (typeof data?.commit === "string" && typeof data.branch === "string" && typeof data.date === "string") {
      return { commit: data.commit, branch: data.branch, date: data.date };
    }
  } catch {}
  return null;
}

export function formatStatus(record, { onDev, merges }) {
  if (record === null) return "No green full check recorded yet. Run `npm run check` with no uncommitted changes to tracked files.";
  const when = new Date(record.date).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
  const head = `Last green full check: ${record.commit.slice(0, 8)} on ${record.branch}, ${when}.`;
  if (!onDev) return `${head}\nThat commit is not on dev, so the merges since it cannot be listed.`;
  if (merges.length === 0) return `${head}\nNothing has been merged into dev since: dev is covered.`;
  return `${head}\n${merges.length} commit(s) on dev since then, not covered by a full check:\n${merges.join("\n")}`;
}

function insideGit() {
  try {
    git("rev-parse", "--git-dir");
    return true;
  } catch {
    return false;
  }
}

function record() {
  if (!insideGit()) {
    process.stdout.write("Full check recorded nothing: this folder is not a git repository.\n");
    return 0;
  }
  if (git("status", "--porcelain", "--untracked-files=no") !== "") {
    process.stdout.write("Full check recorded nothing: tracked files have uncommitted changes.\n");
    return 0;
  }
  try {
    git("merge-base", "--is-ancestor", "HEAD", "dev");
  } catch {
    process.stdout.write("Full check recorded nothing: this commit is not on dev.\n");
    return 0;
  }
  const data = {
    commit: git("rev-parse", "HEAD"),
    branch: git("rev-parse", "--abbrev-ref", "HEAD"),
    date: new Date().toISOString(),
  };
  fs.writeFileSync(recordPath(), JSON.stringify(data));
  process.stdout.write(`Full check recorded: ${data.commit.slice(0, 8)} on ${data.branch}.\n`);
  return 0;
}

function status() {
  let saved = null;
  try {
    saved = parseRecord(fs.readFileSync(recordPath(), "utf8"));
  } catch {}
  let onDev = false;
  let merges = [];
  if (saved !== null) {
    try {
      git("merge-base", "--is-ancestor", saved.commit, "dev");
      onDev = true;
      merges = git("log", "--first-parent", "--oneline", `${saved.commit}..dev`).split("\n").filter(Boolean);
    } catch {
      onDev = false;
    }
  }
  process.stdout.write(formatStatus(saved, { onDev, merges }) + "\n");
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const command = process.argv[2];
  if (command === "record") process.exit(record());
  if (command === "status") process.exit(status());
  process.stderr.write("Usage: node scripts/full-check-record.mjs record|status\n");
  process.exit(2);
}
