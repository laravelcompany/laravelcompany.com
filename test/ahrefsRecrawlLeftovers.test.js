import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const descOf = (file, re) => readFileSync(file, "utf8").match(re)[1];

test("meta descriptions flagged by the Ahrefs 28 Nov crawl are within 160 chars", () => {
  const ai = descOf("src/pages/ai-digital-transformation.astro", /const pageDescription = "([^"]+)"/);
  assert.ok(ai.length <= 160, `ai-digital-transformation: ${ai.length}`);
  const hire = descOf("src/data/seo-landing-pages.ts", /"(Hire dedicated Laravel developers for long-term[^"]+)"/);
  assert.ok(hire.length <= 160, `hire-dedicated: ${hire.length}`);
});

test("/drupal-development/ redirects instead of 404ing", () => {
  const rules = readFileSync("public/_redirects", "utf8");
  for (const from of ["/drupal-development", "/drupal-development/"]) {
    const line = rules.split("\n").find((l) => l.startsWith(from + " "));
    assert.ok(line, `missing ${from}`);
    assert.equal(line.trim().split(/\s+/)[2], "301");
  }
});

test("footer links to /funny-docs/ (was an orphan)", () => {
  assert.ok(readFileSync("src/components/Footer.astro", "utf8").includes('href="/funny-docs/"'));
});
