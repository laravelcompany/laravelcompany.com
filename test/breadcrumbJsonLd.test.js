import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import { buildBreadcrumbSchema } from '../src/utils/breadcrumbSchema.mjs';

test('breadcrumb schema has absolute URLs and positions that match the trail order',()=>{
 const s=buildBreadcrumbSchema([{label:'Home',href:'/'},{label:'Services',href:'/laravel-services/'},{label:'Audit',href:'/laravel-code-audit/'}]);
 assert.equal(s['@type'],'BreadcrumbList');
 assert.deepEqual(s.itemListElement.map(i=>[i.position,i.name,i.item]),[
  [1,'Home','https://laravelcompany.com/'],
  [2,'Services','https://laravelcompany.com/laravel-services/'],
  [3,'Audit','https://laravelcompany.com/laravel-code-audit/'],
 ]);
});
test('breadcrumb schema refuses malformed crumbs instead of emitting wrong data',()=>{
 assert.throws(()=>buildBreadcrumbSchema([{label:'Home',href:'https://elsewhere.test/'}]));
 assert.throws(()=>buildBreadcrumbSchema([{label:'',href:'/x/'}]));
 assert.equal(buildBreadcrumbSchema([]),null);
});
test('keyword landing page emits the schema from the same array it renders',()=>{
 const src=fs.readFileSync('src/components/KeywordLandingPage.astro','utf8');
 assert.ok(src.includes('buildBreadcrumbSchema(breadcrumbs)'));
 assert.ok(src.includes('{breadcrumbs.map('));
 assert.ok(src.includes('JSON.stringify(breadcrumbSchema)'));
});
test('every keyword landing page breadcrumb list is valid for the schema',async()=>{
 const src=fs.readFileSync('src/data/seo-landing-pages.ts','utf8');
 const blocks=[...src.matchAll(/breadcrumbs:\s*\[([\s\S]*?)\],/g)];
 assert.ok(blocks.length>=4);
 for(const b of blocks){
  const crumbs=[...b[1].matchAll(/label:\s*"([^"]+)",\s*href:\s*"([^"]+)"/g)].map(m=>({label:m[1],href:m[2]}));
  assert.ok(crumbs.length>=2);
  assert.ok(buildBreadcrumbSchema(crumbs));
 }
});
