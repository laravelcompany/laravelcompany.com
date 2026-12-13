import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleVisitorChat } from '../functions/api/visitor-chat.js';
import { whatsappContactConfig } from '../src/utils/whatsappContact.mjs';

const origin = 'https://laravelcompany.com';
const env = { WHATSAPP_VISITOR_CHAT_ORIGIN: origin, WHATSAPP_VISITOR_CHAT_KEY: 'test-only-key' };
const id = '82cb7306-6f84-4815-8ade-404308dd2f81';
const ip = '192.0.2.1';
const stop = async () => { assert.fail('unexpected upstream call'); };
const call = (options, fetcher, bindings = env) => handleVisitorChat({
  request: new Request(`${options?.host ?? origin}/api/visitor-chat`, {
    method: options?.body ? 'POST' : 'GET',
    headers: {
      'CF-Connecting-IP': ip, 'Origin': options?.origin ?? origin, 'Content-Type': 'application/json',
      ...(options?.cookie && { Cookie: options.cookie }),
      ...(options?.headers ?? {}),
    },
    ...(options?.body && { body: JSON.stringify(options.body) }),
  }), env: bindings,
}, fetcher);

const start = async () => {
  const response = await call({}, stop);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { messages: [] });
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
    return Response.json({ messages: chats.get(key) ?? [], upstreamOnly: key }, { status: init.method === 'POST' ? 202 : 200 });
  };
  const sent = await call({ cookie: a, body: { id, message: ' hello ', recipient: '+123456789', session: 'some-other-session' } }, fixture);
  assert.equal(sent.status, 202);
  assert.equal(sent.headers.get('Cache-Control'), 'no-store');
  const messages = [{ from: 'visitor', text: 'hello' }, { from: 'team', text: 'your isolated reply' }];
  assert.deepEqual(await sent.json(), { messages });
  assert.deepEqual(await (await call({ cookie: a }, fixture)).json(), { messages });
  assert.deepEqual(await (await call({ cookie: b }, fixture)).json(), { messages: [] });
  const denied = await call({ cookie: a }, async () => Response.json({ reason: 'internal' }, { status: 401 }));
  assert.equal(denied.status, 503);
  assert.deepEqual(await denied.json(), { error: 'unavailable' });
});
