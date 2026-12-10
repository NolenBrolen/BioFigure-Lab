import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { logicProjects, moduleMockedTests } from "../scripts/vitest-module-mocks.mjs";

const made: string[] = [];
afterAll(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function workspace(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "mocks-"));
  made.push(dir);
  mkdirSync(join(dir, "src/sub"), { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  return dir;
}

describe("moduleMockedTests", () => {
  it("finds files with vi.mock and vi.doMock, and leaves plain files and non-test files", () => {
    const dir = workspace({
      "src/a.test.ts": "vi.mock('./x', () => ({}))",
      "src/sub/b.test.ts": "const m = () => vi.doMock('./y', () => ({}))",
      "src/c.test.ts": "vi.fn(); vi.spyOn(a, 'b')",
      "src/d.ts": "vi.mock('./x')",
    });
    expect(moduleMockedTests(dir)).toEqual(["src/a.test.ts", "src/sub/b.test.ts"]);
  });

  it("makes the second isolated project only when there is a mocking file", () => {
    const plain = logicProjects(workspace({ "src/c.test.ts": "it('x', () => {})" }));
    expect(plain.map((p) => p.test?.name)).toEqual(["logic"]);

    const mixed = logicProjects(workspace({ "src/a.test.ts": "vi.mock('./x')" }));
    expect(mixed.map((p) => p.test?.name)).toEqual(["logic", "logic-mocked"]);
    expect(mixed[0]?.test?.exclude).toContain("src/a.test.ts");
    expect(mixed[0]?.test?.isolate).toBe(false);
    expect(mixed[1]?.test).toMatchObject({ include: ["src/a.test.ts"] });
    expect(mixed[1]?.test?.isolate).toBeUndefined();
  });
});
