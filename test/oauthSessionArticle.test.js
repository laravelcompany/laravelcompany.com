import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const article=JSON.parse(fs.readFileSync('src/content/blog/fixing-google-oauth-session-leaks-laravel.json','utf8')).content;
test('OAuth article no longer redirects users to an unrelated Google help page',()=>{
 assert.ok(!article.includes('support.google.com/accounts/answer/32050'));
 assert.ok(!article.includes("redirect()->away"));
});
test('OAuth article makes no unevidenced symptom claims',()=>{
 assert.ok(!article.includes('duplicate session'));
 assert.ok(!article.includes('unbounded'));
 assert.ok(!article.includes('tens of thousands'));
 assert.ok(!article.includes('eliminates the ghost session problem entirely'));
});
test('OAuth article uses the session lifetime key and cites Google policy and Laravel sources',()=>{
 assert.ok(article.includes("'lifetime' => 120"));
 assert.ok(!article.includes("'expiration' => 120"));
 assert.ok(article.includes('developers.google.com/identity/protocols/oauth2/policies'));
 assert.ok(article.includes('laravel.com/framework/docs/12.x/session'));
});
test('Generic wv pattern that matches any user agent containing wv is gone',()=>{
 assert.ok(!article.includes("'wv',"));
 assert.ok(article.includes('; wv\\)'));
});
