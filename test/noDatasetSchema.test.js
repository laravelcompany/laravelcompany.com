import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
test('no Dataset JSON-LD without license and creator (Search Console Data sets warning)',()=>{
 const files=['src/components/CollaborativeMoneyManagement.astro','src/layouts/Layout.astro','src/pages/collaborative-money-management.astro'];
 for(const f of files){
  const s=fs.readFileSync(f,'utf8');
  if(/"@type"\s*:\s*"Dataset"/.test(s)){
   assert.ok(/"license"/.test(s)&&/"creator"/.test(s),f+' emits Dataset without license/creator');
  }
 }
 const c=fs.readFileSync('src/components/CollaborativeMoneyManagement.astro','utf8');
 assert.ok(!c.includes('statsSchema'));
});
