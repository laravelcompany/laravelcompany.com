import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const hubs = JSON.parse(fs.readFileSync("src/data/blogHubs.json", "utf8"));

test("every hub post exists in the blog collection", () => {
  for (const hub of hubs) {
    assert.ok(hub.title && hub.posts.length > 0);
    for (const id of hub.posts) {
      assert.ok(fs.existsSync(`src/content/blog/${id}.json`), `missing post ${id}`);
    }
  }
});

test("no post is listed twice across hubs", () => {
  const all = hubs.flatMap((h) => h.posts);
  assert.equal(new Set(all).size, all.length);
});
