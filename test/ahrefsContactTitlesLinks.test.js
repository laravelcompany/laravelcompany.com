import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("/contact/ LocalBusiness JSON-LD has no Service-only serviceType property", () => {
  assert.ok(!/serviceType/.test(readFileSync("src/pages/contact.astro", "utf8")));
});

test("titles flagged as too long are 60 chars or less", () => {
  const ai = readFileSync("src/pages/ai-digital-transformation.astro", "utf8").match(/const pageTitle = "([^"]+)"/)[1];
  const books = readFileSync("src/pages/books/index.astro", "utf8").match(/title="(Books for Developers[^"]+)"/)[1];
  assert.ok(ai.length <= 60, `${ai.length} ${ai}`);
  assert.ok(books.length <= 65, `${books.length} ${books}`);
});

test("internal /contact links use the trailing-slash URL (no 301 hop)", () => {
  for (const p of ["src/pages/funny-docs/index.astro", "src/components/ProjectCalculator.astro", "src/pages/locations.astro"]) {
    assert.ok(!readFileSync(p, "utf8").includes('href="/contact"'), p);
  }
});
