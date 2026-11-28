import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Stefan 2026-11-28: the only evidence is a data protection exam taken in 2020.
const src = readFileSync("src/pages/gdpr-europrise-certified.astro", "utf8");

test("gdpr page makes no company certification claim", () => {
  for (const bad of [/EuroPriSe Certified/i, /Certified Data Processor/i, /GDPR Compliant/i, /"@type": "Certification"/, /View All Certifications/]) {
    assert.doesNotMatch(src, bad);
  }
});

test("gdpr page states only the 2020 exam", () => {
  assert.match(src, /data protection exam in 2020/);
});
