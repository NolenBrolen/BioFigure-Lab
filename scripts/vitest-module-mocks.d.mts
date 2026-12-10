import type { TestProjectInlineConfiguration } from "vitest/config";

export function moduleMockedTests(dir: string, pattern?: string): string[];
export function logicProjects(dir: string, pattern?: string): TestProjectInlineConfiguration[];
