import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isAllowedLicense, LICENSES_CHECKED_BY_HAND } from "./helpers/licenses.ts";

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const readJson = (path: string) => JSON.parse(read(path)) as Record<string, unknown>;

const LICENSE_TITLES: Record<string, string> = {
  "AGPL-3.0-or-later": "GNU AFFERO GENERAL PUBLIC LICENSE",
  MIT: "MIT License",
};

const workspaces = ["apps", "packages"].flatMap((dir) =>
  readdirSync(join(root, dir), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => `${dir}/${d.name}`),
);

describe("license split", () => {
  it("keeps the root under AGPL-3.0-or-later", () => {
    expect(readJson("package.json").license).toBe("AGPL-3.0-or-later");
    expect(read("LICENSE")).toContain(LICENSE_TITLES["AGPL-3.0-or-later"]);
  });

  it("keeps each part under its decided license", () => {
    const decided: Record<string, string> = {
      "apps/editor": "AGPL-3.0-or-later",
      "apps/api": "AGPL-3.0-or-later",
      "apps/site": "AGPL-3.0-or-later",
      "packages/ui": "AGPL-3.0-or-later",
      "packages/export": "MIT",
      "packages/figures": "AGPL-3.0-or-later",
      "packages/sync": "AGPL-3.0-or-later",
      "packages/uploads": "AGPL-3.0-or-later",
    };
    // The website (apps/site), the Worker (apps/api) and figure sync (packages/sync) are not part of the public release,
    // so they are only checked where they exist.
    const privateParts = ["apps/site", "apps/api", "packages/sync"];
    for (const [dir, license] of Object.entries(decided)) {
      if (privateParts.includes(dir) && !existsSync(join(root, dir))) continue;
      expect(readJson(`${dir}/package.json`).license, dir).toBe(license);
    }
  });

  it("gives every app and package a LICENSE file matching its package.json", () => {
    for (const dir of workspaces) {
      const license = readJson(`${dir}/package.json`).license as string;
      const title = LICENSE_TITLES[license];
      expect(title, `${dir} has unexpected license ${license}`).toBeDefined();
      expect(existsSync(join(root, dir, "LICENSE")), `${dir}/LICENSE missing`).toBe(true);
      expect(read(`${dir}/LICENSE`), dir).toContain(title);
    }
  });

  it("keeps the icon library license's self-hosting, reuse limits and contact", () => {
    const license = read("ICON-LICENSE.md");
    expect(license).toContain("## 2. Self-hosting");
    expect(license).toContain("## 3. Not allowed without written permission from BioFigure Lab");
    expect(license).toContain("contact@biofigurelab.com");
    // The icon library is a separate download; its README points back to this license when installed.
    if (existsSync(join(root, "icons", "README.md"))) expect(read("icons/README.md")).toContain("(../ICON-LICENSE.md)");
  });

  it("never lets an MIT package depend on AGPL code", () => {
    const agplNames = workspaces
      .map((dir) => readJson(`${dir}/package.json`))
      .filter((pkg) => pkg.license !== "MIT")
      .map((pkg) => pkg.name as string);
    for (const dir of workspaces) {
      const pkg = readJson(`${dir}/package.json`);
      if (pkg.license !== "MIT") continue;
      const deps = Object.keys({
        ...(pkg.dependencies as object),
        ...(pkg.peerDependencies as object),
      });
      expect(deps.filter((d) => agplNames.includes(d)), dir).toEqual([]);
    }
  });
});

describe("dependency licenses", () => {
  it("only installs packages with AGPL-compatible licenses", () => {
    const lock = readJson("package-lock.json");
    const packages = lock.packages as Record<string, { license?: string; link?: boolean }>;
    const bad = Object.entries(packages)
      .filter(([path, info]) => path.startsWith("node_modules/") && !info.link)
      .map(([path, info]) => {
        const name = path.replace(/^.*node_modules\//, "");
        return { name, license: info.license ?? LICENSES_CHECKED_BY_HAND[name] };
      })
      .filter(({ license }) => !isAllowedLicense(license))
      .map(({ name, license }) => `${name}: ${license ?? "no license"}`);
    expect(bad).toEqual([]);
  });
});

describe("isAllowedLicense", () => {
  it("accepts permissive licenses and OR-choices with one allowed option", () => {
    expect(isAllowedLicense("MIT")).toBe(true);
    expect(isAllowedLicense("(MIT OR Apache-2.0)")).toBe(true);
    expect(isAllowedLicense("(BUSL-1.1 OR MIT)")).toBe(true);
    expect(isAllowedLicense("MIT AND Zlib")).toBe(true);
  });

  it("rejects missing, proprietary and unknown licenses", () => {
    expect(isAllowedLicense(undefined)).toBe(false);
    expect(isAllowedLicense("UNLICENSED")).toBe(false);
    expect(isAllowedLicense("SEE LICENSE IN LICENSE.md")).toBe(false);
    expect(isAllowedLicense("BUSL-1.1")).toBe(false);
    expect(isAllowedLicense("MIT AND BUSL-1.1")).toBe(false);
  });
});
