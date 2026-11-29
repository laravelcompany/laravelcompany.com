import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const data = readFileSync("src/data/seo-landing-pages.ts", "utf8");
const start = data.indexOf("laravelDevelopmentCompanyUk: {");
const entry = data.slice(start, data.indexOf("laravelMigrationServices: {"));

function* walk(d) { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) yield* walk(p); else if (/\.(astro|ts)$/.test(p)) yield p; } }

test("/laravel-development-company-uk/ page uses the landing component with its data", () => {
  assert.ok(start > 0);
  assert.match(readFileSync("src/pages/laravel-development-company-uk.astro", "utf8"), /seoLandingPages\.laravelDevelopmentCompanyUk/);
});

test("/laravel-development-company-uk/ copy has no unevidenced numeric or superlative claims", () => {
  const copy = entry.replace(/href: "[^"]*"|icon: "[^"]*"/g, "");
  assert.ok(!/\d+\+|\d+\s*%|\d+x\b|\$\d|\u00a3\d|\bbest\b|guarantee|certified|clients served/i.test(copy));
});

test("/laravel-development-company-uk/ has at least 3 inbound link sources", () => {
  let c = 0;
  for (const r of ["src/pages", "src/components", "src/layouts", "src/data"]) for (const f of walk(r)) if (readFileSync(f, "utf8").includes('"/laravel-development-company-uk/')) c++;
  assert.ok(c >= 3, "inbound sources: " + c);
});
