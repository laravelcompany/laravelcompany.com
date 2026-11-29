import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

// A bad merge of src/data/seo-landing-pages.ts passed text-based tests and only
// failed in the Astro build. Parse it for real.
const require = createRequire(import.meta.url);
const esbuild = require("esbuild");

test("src/data/seo-landing-pages.ts is valid TypeScript", () => {
  const out = esbuild.transformSync(readFileSync("src/data/seo-landing-pages.ts", "utf8"), { loader: "ts" });
  assert.ok(out.code.includes("laravelAiIntegration"));
});
