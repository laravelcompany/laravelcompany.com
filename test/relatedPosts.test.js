import test from "node:test";
import assert from "node:assert/strict";
import { buildRelatedPosts, titleTokens } from "../src/utils/relatedPosts.mjs";

const posts = [
  { id: "1-run-specific-migration", title: "How can I run specific migration in Laravel" },
  { id: "2-rollback-specific-migration", title: "Rollback one specific migration in Laravel" },
  { id: "3-oauth-jwt", title: "OAuth or JWT? Which one to use and why?" },
  { id: "4-jwt-passport", title: "Laravel Passport vs JWT vs OAuth2" },
  { id: "5-unrelated", title: "Display PDF documents in the browser" },
];

test("titleTokens drops stop words and numbers", () => {
  const t = titleTokens("How to fix Laravel 419 error in the migration");
  assert.ok(t.has("migration"));
  assert.ok(!t.has("laravel"));
  assert.ok(!t.has("419"));
});

test("related posts share title words and never include the post itself", () => {
  const rel = buildRelatedPosts(posts, { maxShare: 1, rareDocs: 2 });
  assert.deepEqual(rel.get("1-run-specific-migration"), ["2-rollback-specific-migration"]);
  assert.ok(rel.get("3-oauth-jwt").includes("4-jwt-passport"));
  for (const [id, list] of rel) assert.ok(!list.includes(id));
});

test("unrelated posts get no related links and output is deterministic", () => {
  const a = buildRelatedPosts(posts, { maxShare: 1, rareDocs: 2 });
  const b = buildRelatedPosts([...posts].reverse(), { maxShare: 1, rareDocs: 2 });
  assert.deepEqual(a.get("5-unrelated"), []);
  assert.deepEqual(a.get("3-oauth-jwt"), b.get("3-oauth-jwt"));
});
