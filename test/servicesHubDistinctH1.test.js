import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// /services/ is the hub and /laravel-development-services/ is the primary
// commercial page. They must not share the same H1 (issue #52).
const h1Text = (file) => {
  const m = readFileSync(file, "utf8").match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  assert.ok(m, `no h1 in ${file}`);
  return m[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
};

test("services hub and development-services page have distinct H1s", () => {
  const hub = h1Text("src/pages/services/index.astro");
  const primary = h1Text("src/pages/laravel-development-services.astro");
  assert.equal(primary, "Laravel Development Services");
  assert.notEqual(hub, primary);
});
