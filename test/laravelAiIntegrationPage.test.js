import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const data = readFileSync("src/data/seo-landing-pages.ts", "utf8");
const start = data.indexOf("laravelAiIntegration: {");
const end = data.indexOf("laravelMigrationServices: {");
const entry = data.slice(start, end);

test("/laravel-ai-integration/ page file renders the landing component with its data", () => {
  const page = readFileSync("src/pages/laravel-ai-integration.astro", "utf8");
  assert.match(page, /seoLandingPages\.laravelAiIntegration/);
  assert.ok(start > 0 && end > start);
});

test("AI integration copy makes no unevidenced numeric or superlative claims", () => {
  const copy = entry.replace(/href: "[^"]*"|icon: "[^"]*"/g, "");
  assert.ok(!/\d+\+|\d+\s*%|\d+x\b|\$\d|\u00a3\d|best|guarantee|certified|clients served/i.test(copy), "unevidenced claim pattern found");
});

test("AI integration page links to the real products it cites", () => {
  assert.match(entry, /\/software\/laravel-gpt\//);
  assert.match(entry, /\/software\/laravel-social\//);
});
