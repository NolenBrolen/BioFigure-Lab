import fs from "node:fs";
import path from "node:path";
import { configDefaults } from "vitest/config";

const MODULE_MOCK = /\bvi\.(mock|doMock)\(/;

export function moduleMockedTests(dir, pattern = "src/**/*.test.ts") {
  return fs
    .globSync(pattern, { cwd: dir })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => MODULE_MOCK.test(fs.readFileSync(path.join(dir, file), "utf8")))
    .sort();
}

export function logicProjects(dir, pattern = "src/**/*.test.ts") {
  const mocked = moduleMockedTests(dir, pattern);
  const projects = [
    {
      extends: true,
      test: {
        name: "logic",
        include: [pattern],
        exclude: [...configDefaults.exclude, ...mocked],
        environment: "node",
        isolate: false,
      },
    },
  ];
  if (mocked.length > 0) {
    projects.push({ extends: true, test: { name: "logic-mocked", include: mocked, environment: "node" } });
  }
  return projects;
}
