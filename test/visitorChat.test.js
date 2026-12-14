import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleVisitorChat } from '../functions/api/visitor-chat.js';
import { whatsappContactConfig } from '../src/utils/whatsappContact.mjs';

const origin = 'https://laravelcompany.com';
const env = { WHATSAPP_VISITOR_CHAT_RUNTIME_ENABLED: 'true', WHATSAPP_VISITOR_CHAT_ORIGIN: origin, WHATSAPP_VISITOR_CHAT_KEY: 'test-only-key', WHATSAPP_VISITOR_TURNSTILE_SECRET: 'fixture-secret' };
const id = '82cb7306-6f84-4815-8ade-404308dd2f81';
const ip = '192.0.2.1';
const stop = async () => { assert.fail('unexpected upstream call'); };
const pass = async () => Response.json({ success: true, hostname: 'laravelcompany.com', action: 'visitor_chat_send' });
const call = (options, fetcher, bindings = env, verify = pass) => handleVisitorChat({
  request: new Request(`${options?.host ?? origin}/api/visitor-chat`, {
    method: options?.body ? 'POST' : 'GET',
    headers: {
      'CF-Connecting-IP': ip, 'Origin': options?.origin ?? origin, 'Content-Type': 'application/json',
      ...(options?.cookie && { Cookie: options.cookie }),
      ...(options?.headers ?? {}),
    },
    ...(options?.body && { body: JSON.stringify(options.body) }),
  }), env: bindings,
}, fetcher, verify);

const start = async () => {
  const response = await call({}, stop);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { messages: [], expires_at: null });
  const cookie = response.headers.get('Set-Cookie');
  assert.match(cookie, /^__Host-lc_visitor_chat=[a-f0-9]{64}; Max-Age=86400; Path=\/; HttpOnly; Secure; SameSite=Strict$/);
  return cookie.split(';')[0];
};

test('production is opt-in and Pages fails closed without configuration', async () => {
  assert.equal(whatsappContactConfig({}).visible, false);
  assert.equal(whatsappContactConfig({ DEV: true }).visible, true);
  assert.equal(whatsappContactConfig({ PUBLIC_WHATSAPP_VISITOR_CHAT: 'true' }).visible, true);
  assert.equal((await call({}, stop, {})).status, 503);
  assert.equal((await call({ host: 'https://preview.example' }, stop)).status, 503);
});

test('same-origin guard and bounded payload fail without contacting Chat', async () => {
  const cookie = await start();
  assert.equal((await call({ cookie, headers: { 'Sec-Fetch-Site': 'same-site' } }, stop)).status, 403);
  assert.equal((await call({ body: { message: 'hello', id }, origin: 'https://elsewhere.example' }, stop)).status, 403);
  assert.equal((await call({ body: { message: 'hello', id } }, stop)).status, 410);
  for (const message of ['  ', 'a'.repeat(1001), '\u0000'.repeat(12000)]) {
    assert.equal((await call({ cookie, body: { message, id } }, stop)).status, 422);
  }
});

test('isolated two-visitor proxy round trip only sends fixed fields and renders own reply', async () => {
  const chats = new Map();
  const a = await start();
  const b = await start();
  assert.notEqual(a, b);
  const deadline = new Date(Date.now() + 60_000).toISOString();
  const fixture = async (url, init) => {
    assert.equal(url, 'https://chat.izdrail.com/api/integrations/laravel-company/visitor-chat');
    assert.equal(init.redirect, 'error');
    assert.equal(init.headers.Authorization, 'Bearer test-only-key');
    assert.equal(init.headers['X-Visitor-Address'], ip);
    const key = init.headers['X-Visitor-Session'];
    const messages = chats.get(key) ?? [];
    if (init.method === 'POST') {
      assert.deepEqual(JSON.parse(init.body), { id, message: 'hello' });
      chats.set(key, [...messages, { from: 'visitor', text: 'hello', privateField: 'not for the browser' }, { from: 'team', text: 'your isolated reply' }]);
    }
    return Response.json({ messages: chats.get(key) ?? [], expires_at: chats.has(key) ? deadline : null, upstreamOnly: key }, { status: init.method === 'POST' ? 202 : 200 });
  };
  const sent = await call({ cookie: a, body: { id, message: ' hello ', challenge: 'fixture-token', recipient: '+123456789', session: 'some-other-session' } }, fixture);
  assert.equal(sent.status, 202);
  assert.equal(sent.headers.get('Cache-Control'), 'no-store');
  const messages = [{ from: 'visitor', text: 'hello' }, { from: 'team', text: 'your isolated reply' }];
  assert.deepEqual(await sent.json(), { messages, expires_at: deadline });
  assert.deepEqual(await (await call({ cookie: a }, fixture)).json(), { messages, expires_at: deadline });
  assert.deepEqual(await (await call({ cookie: b }, fixture)).json(), { messages: [], expires_at: null });
  const denied = await call({ cookie: a }, async () => Response.json({ reason: 'internal' }, { status: 401 }));
  assert.equal(denied.status, 503);
  assert.deepEqual(await denied.json(), { error: 'unavailable' });
});

test('only POST validates the challenge and no rejected token reaches Chat', async () => {
  const cookie = await start();
  const send = { cookie, body: { id, message: 'hello', challenge: 'fixture-token' } };
  assert.equal((await call({ cookie }, async () => Response.json({ messages: [] }), env, stop)).status, 200);
  assert.equal((await call({ cookie, body: { id, message: 'hello' } }, stop, env, stop)).status, 403);
  for (const verdict of [
    { success: false, 'error-codes': ['timeout-or-duplicate'] },
    { success: true, hostname: 'wrong.example', action: 'visitor_chat_send' },
    { success: true, hostname: 'laravelcompany.com', action: 'other_action' },
  ]) {
    assert.equal((await call(send, stop, env, async () => Response.json(verdict))).status, 403);
  }
  assert.equal((await call(send, stop, env, async () => { throw Error('private fixture'); })).status, 503);
  assert.equal((await call(send, stop, { ...env, WHATSAPP_VISITOR_TURNSTILE_SECRET: '' }, stop)).status, 503);
  let verified = false;
  const response = await call(send, async (_, init) => {
    assert.ok(verified);
    assert.deepEqual(JSON.parse(init.body), { message: 'hello', id });
    return Response.json({ messages: [] });
  }, env, async (url, init) => {
    assert.equal(url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
    assert.equal(init.body.get('response'), 'fixture-token');
    assert.equal(init.body.get('remoteip'), ip);
    verified = true;
    return pass();
  });
  assert.equal(response.status, 202);
});

test('dark setup blocks both methods even if the provider and bridge secrets are configured', async () => {
  for (const value of [undefined, 'false']) {
    const dark = { ...env, WHATSAPP_VISITOR_CHAT_RUNTIME_ENABLED: value };
    assert.equal((await call({}, stop, dark, stop)).status, 503);
    const cookie = `__Host-lc_visitor_chat=${'a'.repeat(64)}`;
    assert.equal((await call({ cookie, body: { id, message: 'hello', challenge: 'fixture-token' } }, stop, dark, stop)).status, 503);
  }
});

test('the proxy refuses transcripts without a valid future expiry', async () => {
  const cookie = await start();
  const messages = [{ from: 'visitor', text: 'fixture' }];
  const invalid = await call({ cookie }, async () => Response.json({ messages, expires_at: 'invalid' }));
  assert.equal(invalid.status, 503);
  assert.deepEqual(await invalid.json(), { error: 'unavailable' });
  const expired = await call({ cookie }, async () => Response.json({ messages, expires_at: '2000-01-01T00:00:00.000Z' }));
  assert.equal(expired.status, 410);
  assert.match(expired.headers.get('Set-Cookie'), /Max-Age=0/);
  assert.deepEqual(await expired.json(), { error: 'conversation_expired' });
});
