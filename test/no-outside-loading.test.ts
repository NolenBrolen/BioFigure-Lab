// Project rule: nothing loads from a CDN or other outside server while the app runs. Scripts,
// styles and fonts come through npm and are bundled. This test reads the shipped source of the
// editor, the website and the packages, and fails when it finds code that loads something from
// an absolute http(s) or protocol-relative (//host) address.
//
// It looks for loading only (script/link/img tags, CSS @import and url(), import from a URL,
// workers, fetch). Normal links (<a href>, window.open), SVG namespaces and text are not loading.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..");

/** An absolute (http/https) or protocol-relative (//host.tld) address. */
const URL_START = String.raw`(?:https?:)?//[a-z0-9][a-z0-9.-]*[^\s"'\`)>]*`;
const URL_RE = new RegExp(`^${URL_START}`, "i");

/** The app's own domain and its subdomains: the app talks to its own API there. */
const OWN_HOST = /^(?:https?:)?\/\/(?:[a-z0-9-]+\.)*biofigurelab\.com(?:[:/?#]|$)/i;

export interface Finding {
  line: number;
  kind: string;
  url: string;
}

/** Every place in `text` that loads something from an outside address. */
export function findOutsideLoading(text: string): Finding[] {
  const found: Finding[] = [];
  const add = (index: number, kind: string, url: string) => {
    if (!URL_RE.test(url) || OWN_HOST.test(url)) return;
    found.push({ line: text.slice(0, index).split("\n").length, kind, url });
  };

  // HTML tags that load a file. A <link> only counts for rel values that load or fetch something.
  const LOADING_LINK_RELS = /\b(?:stylesheet|preload|prefetch|modulepreload|icon|apple-touch-icon|mask-icon|manifest)\b/i;
  for (const tag of text.matchAll(/<(script|img|source|iframe|video|audio|embed|track|link|image|use)\b([^>]*)>/gi)) {
    const [, name = "", attrs = ""] = tag;
    const isLink = name.toLowerCase() === "link";
    const attr = isLink ? "href" : name.toLowerCase() === "image" || name.toLowerCase() === "use" ? "(?:xlink:)?href" : "src";
    const url = new RegExp(String.raw`\s${attr}\s*=\s*["']?(${URL_START})`, "i").exec(attrs)?.[1];
    if (!url) continue;
    if (isLink && !LOADING_LINK_RELS.test(/\srel\s*=\s*["']?([^"'>]*)/i.exec(attrs)?.[1] ?? "")) continue;
    add(tag.index, `<${name}>`, url);
  }

  // CSS: @import "url", @import url(url), url(url)
  for (const m of text.matchAll(new RegExp(String.raw`@import\s+(?:url\(\s*)?["']?(${URL_START})`, "gi"))) add(m.index, "CSS @import", m[1] ?? "");
  for (const m of text.matchAll(new RegExp(String.raw`\burl\(\s*["']?(${URL_START})`, "gi"))) add(m.index, "CSS url()", m[1] ?? "");

  // JavaScript and TypeScript
  const quoted = String.raw`\s*["'\`](${URL_START})`;
  const jsPatterns: [string, RegExp][] = [
    ["import ... from", new RegExp(String.raw`\b(?:import|export)\b[^;()]*?\bfrom${quoted}`, "gi")],
    ["import \"url\"", new RegExp(String.raw`\bimport${quoted}`, "gi")],
    ["import()", new RegExp(String.raw`\bimport\(${quoted}`, "gi")],
    ["new Worker()", new RegExp(String.raw`\bnew\s+(?:Shared)?Worker\(${quoted}`, "gi")],
    ["importScripts()", new RegExp(String.raw`\bimportScripts\(${quoted}`, "gi")],
    ["fetch()", new RegExp(String.raw`\bfetch\(${quoted}`, "gi")],
  ];
  for (const [kind, re] of jsPatterns) for (const m of text.matchAll(re)) add(m.index, kind, m[1] ?? "");

  // `@import url(...)` matches two patterns: report each place once
  return found.filter((f, i) => found.findIndex((g) => g.line === f.line && g.url === f.url) === i);
}

/**
 * Places that load from outside on purpose or are not decided yet. Key: file path from the repo
 * root. Value: the URL prefix that is allowed there, and why.
 */
const ALLOWED: { file: string; url: string; why: string }[] = [];

const SKIPPED_DIRS = new Set(["node_modules", "dist", "build", ".astro", ".svelte-kit", "coverage", "storybook-static", "test", "tests", "stories", "__tests__", "fixtures"]);
const SCANNED_FILE = /\.(?:html|css|js|mjs|cjs|ts|tsx|jsx|astro|webmanifest)$/i;
const NOT_SHIPPED_FILE = /\.(?:test|spec|stories)\.[a-z]+$|\.d\.ts$/i;

function sourceFiles(dir: string, scanAll: boolean): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (SKIPPED_DIRS.has(entry)) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      // Inside a workspace only src/ and public/ are shipped; deeper down everything is.
      if (scanAll || entry === "src" || entry === "public") files.push(...sourceFiles(path, true));
    } else if ((scanAll || entry === "index.html") && SCANNED_FILE.test(entry) && !NOT_SHIPPED_FILE.test(entry)) {
      files.push(path);
    }
  }
  return files;
}

function shippedFiles(): string[] {
  const workspaces = ["apps/editor", "apps/site", ...readdirSync(join(root, "packages")).map((d) => `packages/${d}`)];
  return workspaces.filter((dir) => existsSync(join(root, dir))).flatMap((dir) => sourceFiles(join(root, dir), false));
}

describe("nothing loads from outside servers", () => {
  it("finds no script, style, font, image, worker or import loaded from an outside address in the shipped source", () => {
    const problems: string[] = [];
    for (const file of shippedFiles()) {
      const rel = relative(root, file).replaceAll("\\", "/");
      for (const f of findOutsideLoading(readFileSync(file, "utf8"))) {
        if (ALLOWED.some((a) => a.file === rel && f.url.startsWith(a.url))) continue;
        problems.push(`${rel}:${f.line}  ${f.kind} loads ${f.url}`);
      }
    }
    expect(
      problems,
      "These load from an outside server while the app runs. Install the library with npm and bundle it, or keep the file in the repo:\n" + problems.join("\n"),
    ).toEqual([]);
  });

  it("flags a CDN script tag and a Google Fonts @import", () => {
    expect(findOutsideLoading(`<script src="https://cdn.example.com/lib.js"></script>`)).toMatchObject([{ kind: "<script>", url: "https://cdn.example.com/lib.js" }]);
    expect(findOutsideLoading(`a {}\n@import url("https://fonts.googleapis.com/css2?family=Inter");`)).toMatchObject([{ line: 2, kind: "CSS @import" }]);
  });

  it("flags protocol-relative stylesheet links and URL imports", () => {
    expect(findOutsideLoading(`<link rel="stylesheet" href="//cdn.example.com/a.css">`)).toHaveLength(1);
    expect(findOutsideLoading(`const m = await import("https://esm.sh/x");`)).toHaveLength(1);
  });

  it("does not flag links, SVG namespaces or the app's own domain", () => {
    expect(findOutsideLoading(`<a href="https://example.com/docs">Docs</a>`)).toEqual([]);
    expect(findOutsideLoading(`<svg xmlns="http://www.w3.org/2000/svg"></svg>`)).toEqual([]);
    expect(findOutsideLoading(`<link rel="canonical" href="https://other.example.com/">`)).toEqual([]);
    expect(findOutsideLoading(`fetch("https://api.biofigurelab.com/figures"); fetch("https://biofigurelab.com/x");`)).toEqual([]);
  });
});
