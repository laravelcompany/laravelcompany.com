import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const slug = fs.readFileSync("src/pages/prompts/[slug].astro", "utf8");
const index = fs.readFileSync("src/pages/prompts/[...page].astro", "utf8");

// Prompt bodies are injected with <Fragment set:html>, so Astro's scoped
// styles (which need the data-astro-cid attribute) never reach them. The
// Tailwind typography plugin's prose-slate defaults then win and render
// headings and links navy (#0f172a) on the navy page background.
// Every .prose child selector in the template must be :global() so the
// dark-theme colors actually apply to injected content.

test("prompt page styles every prose child selector with :global()", () => {
  const styleBlock = slug.slice(slug.indexOf("<style>"), slug.indexOf("</style>"));
  const bareChild = styleBlock.match(/\.prose\s+(?!:global)([a-z:#][^\{]*)\{/g);
  assert.equal(
    bareChild,
    null,
    `scoped .prose child selectors do not reach set:html content: ${bareChild}`,
  );
});

test("prompt page covers all heading levels and links with legible colors", () => {
  for (const level of ["h1", "h2", "h3", "h4", "h5", "h6"]) {
    assert.ok(
      slug.includes(`:global(${level})`),
      `missing :global(${level}) heading style`,
    );
  }
  assert.match(slug, /:global\(a\)\s*\{[^}]*color:\s*#c4b5fd/);
});

test("prompt listing avoids low-contrast purple text on the dark theme", () => {
  for (const src of [slug, index]) {
    assert.equal(
      src.includes("text-payflo-purple"),
      false,
      "text-payflo-purple (#7c3aed) is illegible on the navy background",
    );
    assert.equal(
      src.includes("group-hover:text-payflo-purple"),
      false,
      "card titles turn illegible purple on hover",
    );
  }
});
