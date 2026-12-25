import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from '@astrojs/compiler';

const source = readFileSync(new URL('../src/pages/privacy-policy.astro', import.meta.url), 'utf8');

test('privacy policy keeps a revision date rather than the site build date', () => {
  assert.match(source, /const revisedOn = "\d{4}-\d{2}-\d{2}"/);
  assert.match(source, /<time datetime=\{revisedOn\}>\{revisedLabel\}<\/time>/);
  assert.doesNotMatch(source, /new Date\(\s*\)/);
});

test('privacy policy exposes a single title and named sections with no nested main', async () => {
  const { ast } = await parse(source);
  const elements = [];
  function walk(node) {
    if (node.type === 'element') elements.push(node);
    for (const child of node.children ?? []) walk(child);
  }
  walk(ast);
  assert.equal(elements.filter(({ name }) => name === 'h1').length, 1);
  assert.equal(elements.some(({ name }) => name === 'main'), false);
  const id = node => node.attributes.find(attr => attr.name === 'id')?.value;
  const sectionHeadings = new Set(elements.filter(({ name }) => name === 'h2').map(id));
  for (const section of elements.filter(({ name }) => name === 'section')) {
    assert.ok(sectionHeadings.has(section.attributes.find(attr => attr.name === 'aria-labelledby')?.value));
  }
  for (const section of ['tracking', 'retention', 'rights', 'contact']) {
    assert.ok(sectionHeadings.has(section), `missing policy section: ${section}`);
  }
});
