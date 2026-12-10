import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..");

const BRITISH = [
  "colour", "grey", "centre", "centred", "licence", "behaviour", "favourite", "neighbour", "tumour", "fibre", "catalogue",
  "honour", "harbour", "litre", "metres?", "aluminium", "haem", "oestr", "oesophag", "anaem", "ischaem", "paediat", "oedema",
  "(?:label|cancel|model|signal|travel|level|channel|tunnel|fuel|dial)l(?:ed|ing|er)",
  "(?:organ|normal|optim|visual|recogn|custom|minim|maxim|initial|serial|summar|priorit|synchron|util|categor|standard|random|author|final|stabil|capital|real|special|general|parameter|polymer|equal|raster|vector|token|character|anonym|fertil|steril|neutral|polar|colon|immun|oxid|sanit|deion|ion)is(?:e|ed|es|ing|er|ers|ation|ations|able)",
  "(?:analy|paraly|dialy|hydroly|cataly)s(?:e|ed|ing|er|ers)",
];
const BRITISH_WORD = new RegExp(`(?<![A-Za-z])(?:${BRITISH.join("|")})|(?<=[a-z])(?:${BRITISH.map((word) => word.replace(/^(\(\?:)?([a-z])/, (_, group: string | undefined, first: string) => `${group ?? ""}${first.toUpperCase()}`)).join("|")})`, "i");
const FINDER = BRITISH.join("|").replaceAll("(?:", "(");

const NOT_OURS = [
  "icon-test/", "docs/", "**/package-lock.json", "**/THIRD_PARTY_NOTICES.md", ".claude/skills/stageshow/", "apps/api/drizzle/",
  "apps/api/worker-configuration.d.ts", "LICENSE", "apps/*/LICENSE", "packages/*/LICENSE",
];
const OTHER_LANGUAGES = [
  "**/locales/de/**", "**/locales/es/**", "**/locales/fr/**", "**/locales/pt/**", "**/locales/ru/**", "**/locales/uk/**",
  "icons/locales/de.json", "icons/locales/es.json", "icons/locales/fr.json", "icons/locales/pt.json", "icons/locales/ru.json", "icons/locales/uk.json",
  "apps/site/src/pages/de/", "apps/site/src/pages/es/", "apps/site/src/pages/fr/", "apps/site/src/pages/pt/", "apps/site/src/pages/ru/", "apps/site/src/pages/uk/",
  "**/de.ts", "**/es.ts", "**/fr.ts", "**/pt.ts", "**/ru.ts", "**/uk.ts", "notes/glossary-*",
];
const OLD_NAMES_KEPT_ON_PURPOSE = [
  "apps/editor/src/editor/legacy-spelling.ts", "apps/editor/src/editor/legacy-spelling.test.ts", "apps/site/public/_redirects", "icon-drafts/pencil-seeds.json", "apps/site/src/lib/gallery-search.test.ts", "test/american-spelling.test.ts",
];

const WEB_STANDARD = /\blabelledby\b|\bgrey(?=: \[128, 128, 128\])/gi;
const NOT_WORDS = /https?:\/\/\S+|data:[^\s"'`)]+|[A-Za-z0-9+/=_-]{80,}|[\w.+-]+@[\w-]+\.[\w.]+|`?cancelled_at`?/g;

const britishWordsIn = (line: string): string[] =>
  line.replace(NOT_WORDS, " ").replace(WEB_STANDARD, " ").split(/[^A-Za-z]+/).filter((token) => token && BRITISH_WORD.test(token));

const candidateLines = (): string[] => {
  const excluded = [...NOT_OURS, ...OTHER_LANGUAGES, ...OLD_NAMES_KEPT_ON_PURPOSE].map((path) => `:(exclude,glob)${path.includes("*") || path.endsWith("/") ? path + (path.endsWith("/") ? "**" : "") : path}`);
  const result = spawnSync("git", ["grep", "-n", "-I", "-i", "-E", FINDER, "--", ".", ...excluded], { cwd: root, encoding: "utf8", maxBuffer: 512 * 1024 * 1024 });
  if (result.status !== 0 && result.status !== 1) throw new Error(result.stderr);
  return result.stdout.split("\n").filter(Boolean);
};

const candidateFiles = (): string[] => {
  const result = spawnSync("git", ["ls-files"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return result.stdout.split("\n").filter(Boolean);
};

describe("American English spelling (BIO-26)", () => {
  it("finds British spellings inside code names and sentences", () => {
    expect(britishWordsIn("const textColour = centreOf(box) // a labelled, organised list")).toEqual(["textColour", "centreOf", "labelled", "organised"]);
    expect(britishWordsIn("analyseSvg(isLightColour) ; minimiseData")).toEqual(["analyseSvg", "isLightColour", "minimiseData"]);
  });

  it("leaves American spellings and lookalike words alone", () => {
    expect(britishWordsIn("color gray center license behavior canceled labeled organized analysis promise realistic panelLayout cancellation aria-labelledby")).toEqual([]);
  });

  it("ignores web links and picture data", () => {
    expect(britishWordsIn('see https://example.org/colour-guide and "data:image/png;base64,greyAAAA"')).toEqual([]);
  });

  it("has no British spelling in our own text, code or file names", () => {
    const found = candidateLines().flatMap((line) => {
      const [file = "", number = "", ...rest] = line.split(":");
      return britishWordsIn(rest.join(":")).map((word) => `${file}:${number} ${word}`);
    });
    const names = candidateFiles().filter((file) => !file.startsWith("icon-test/") && !file.startsWith("docs/") && !file.startsWith(".claude/skills/stageshow/") && !file.startsWith("apps/api/drizzle/") && britishWordsIn(file.replace(/[/.-]/g, " ")).length > 0);
    expect([...found, ...names]).toEqual([]);
  }, 60_000);
});
