import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("footer links the pages Ahrefs flagged as orphans", () => {
  const f = readFileSync("src/components/Footer.astro", "utf8");
  for (const h of ["/hire-aws-consultant/", "/gdpr-europrise-certified/", "/collaborative-money-management/"]) {
    assert.ok(f.includes(`href="${h}"`), h);
  }
});

test("no unevidenced Certification JSON-LD on compliance pages", () => {
  for (const p of ["src/pages/compliance.astro", "src/pages/cra-compliant-software-vendor.astro"]) {
    const s = readFileSync(p, "utf8");
    assert.ok(!s.includes('"@type": "Certification"'), p);
    assert.ok(!s.includes('"award"'), p);
  }
});

test("contact page has no standalone ContactPoint JSON-LD", () => {
  const s = readFileSync("src/pages/contact.astro", "utf8");
  assert.ok(!s.includes("contactPointSchema"));
  assert.ok(s.includes("localBusinessSchema"));
});
