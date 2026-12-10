const isTest = (path) => /\.test\.tsx?$/.test(path);

export const FILE_READERS = [
  {
    reads: /^scripts\/icons\.mjs$/,
    tests: ["test/icons-script.test.ts"],
  },
  {
    reads: /^(apps\/api\/(src\/|drizzle\/|wrangler\.jsonc$)|packages\/(stats|sync|uploads)\/src\/|packages\/i18n\/locales\/en\/uploads\.json$)/,
    tests: ["apps/api/test/"],
    skipTestFiles: true,
  },
  {
    reads: /^(apps\/api\/wrangler\.jsonc|apps\/editor\/public\/site\.webmanifest|apps\/editor\/vite\.config\.ts)$/,
    tests: ["apps/site/src/lib/routes.test.ts"],
  },
  {
    reads: /^apps\/site\/public\/_redirects$/,
    tests: ["test/redirects.test.ts"],
  },
  {
    reads: /^scripts\/(stats|seo)\//,
    tests: ["test/stats-queries.test.ts", "test/stats-funnel.test.ts", "test/stats-ignored.test.ts", "test/stats-accounts.test.ts", "test/stats-search.test.ts"],
  },
  {
    reads: /^(apps\/api\/src\/db\/|apps\/api\/wrangler\.jsonc$|\.env\.example$)/,
    tests: ["test/stats-accounts.test.ts"],
    skipTestFiles: true,
  },
  {
    reads: /^apps\/editor\/src\/editor\/stats-fixtures\//,
    tests: ["apps/editor/src/editor/chart-stats-reference.test.ts", "apps/editor/src/editor/chart-twoway-reference.test.ts", "apps/editor/src/editor/chart-ks-reference.test.ts", "apps/editor/src/editor/chart-bootstrap-reference.test.ts"],
  },
  {
    reads: /^apps\/editor\/src\/test\/fixtures\//,
    tests: ["apps/editor/src/debug/figure-builder.test.ts", "apps/editor/src/editor/legend-block.test.ts", "apps/editor/src/editor/pencil-paths.test.ts", "apps/editor/src/editor/matplotlib-chart.test.ts", "apps/editor/src/editor/uploads/matplotlib-import.test.ts"],
  },
  {
    reads: /^icons\//,
    tests: ["apps/editor/src/editor/icon-library.test.ts", "apps/editor/src/screen/LibraryPanel.test.tsx"],
  },
  {
    reads: /^apps\/site\/(src\/|public\/|astro\.config\.)/,
    tests: ["apps/site/src/content.test.ts", "apps/site/src/legal.test.ts"],
    skipTestFiles: true,
  },
  {
    reads: /^icons\/locales\//,
    tests: ["apps/site/src/lib/gallery-texts.test.ts"],
  },
  {
    reads: /^packages\/ui\/src\/.*\.(css|tsx)$/,
    tests: ["packages/ui/src/tokens/tokens.test.ts"],
  },
];

export const NO_READER_NEEDED = {
  "apps/editor/src/debug/production-build.test.ts": "builds the whole editor: runs only in the full check, not in the commit check",
  "apps/site/src/layouts/Base.test.ts": "builds the whole website: runs only in the full check, not in the commit check",
  "apps/editor/src/editor/chart-render-audit.test.ts":
    "runs only on request, and reads back the results it wrote to its own output folder",
  "apps/editor/src/editor/text-style.test.ts":
    "reads only font files from node_modules, and a change to package-lock.json runs every test",
};

export function testsReading(changed) {
  const tests = new Set();
  for (const rule of FILE_READERS) {
    if (changed.some((file) => rule.reads.test(file) && !(rule.skipTestFiles && isTest(file)))) {
      for (const test of rule.tests) tests.add(test);
    }
  }
  return [...tests];
}
