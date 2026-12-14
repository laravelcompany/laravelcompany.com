import { validateVisitorChallenge } from '../_lib/visitorChallenge.js';

const CHAT_ENDPOINT = 'https://chat.izdrail.com/api/integrations/laravel-company/visitor-chat';
const COOKIE = '__Host-lc_visitor_chat';
const TOKEN = /^[a-f0-9]{64}$/;
const MAX_BODY = 16_384;
const publicHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

function json(body, status = 200, cookie) {
  return Response.json(body, { status, headers: { ...publicHeaders, ...(cookie && { 'Set-Cookie': cookie }) } });
}

async function readMessage(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') ?? '')) return null;
  const stream = request.body?.getReader();
  if (!stream) return null;
  try {
    let size = 0;
    let body = '';
    const decoder = new TextDecoder('utf-8', { fatal: true });
    for (;;) {
      const { done, value } = await stream.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY) { await stream.cancel(); return null; }
      body += decoder.decode(value, { stream: true });
    }
    const input = JSON.parse(body + decoder.decode());
    const message = typeof input?.message === 'string' ? input.message.trim() : '';
    const id = input?.id;
    if (!message || message.length > 1000 || typeof id !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)) return null;
    return { message, id, challenge: input.challenge };
  } catch {
    return null;
  } finally {
    stream.releaseLock();
  }
}

function cookieFor(token) {
  return `${COOKIE}=${token}; Max-Age=${token ? 86400 : 0}; Path=/; HttpOnly; Secure; SameSite=Strict`;
}

export async function handleVisitorChat({ request, env }, upstream = fetch, verify = fetch) {
  if (!['GET', 'POST'].includes(request.method)) return json({ error: 'method_not_allowed' }, 405);
  // The build-time launcher flag does not protect this public route.
  if (env?.WHATSAPP_VISITOR_CHAT_RUNTIME_ENABLED !== 'true') return json({ error: 'unavailable' }, 503);
  const url = new URL(request.url);
  const expectedOrigin = env?.WHATSAPP_VISITOR_CHAT_ORIGIN;
  const serviceKey = env?.WHATSAPP_VISITOR_CHAT_KEY;
  const ip = request.headers.get('CF-Connecting-IP');
  if (!serviceKey || !expectedOrigin || !ip || expectedOrigin !== url.origin) return json({ error: 'unavailable' }, 503);
  if ((request.method === 'POST' && request.headers.get('Origin') !== expectedOrigin)
      || (request.headers.has('Sec-Fetch-Site') && request.headers.get('Sec-Fetch-Site') !== 'same-origin')) {
    return json({ error: 'forbidden' }, 403);
  }

  const token = request.headers.get('Cookie')?.split(';').map(part => part.trim())
    .find(part => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!TOKEN.test(token ?? '')) {
    if (request.method === 'POST') return json({ error: 'conversation_expired' }, 410, cookieFor(''));
    const id = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
    return json({ messages: [], expires_at: null }, 200, cookieFor(id));
  }
  const input = request.method === 'POST' ? await readMessage(request) : undefined;
  if (request.method === 'POST' && !input) return json({ error: 'invalid_message' }, 422);

  if (input) {
    const result = await validateVisitorChallenge({
      token: input.challenge, secret: env.WHATSAPP_VISITOR_TURNSTILE_SECRET, hostname: url.hostname, ip,
    }, verify);
    if (result === 'unavailable') return json({ error: 'unavailable' }, 503);
    if (result !== 'verified') return json({ error: 'verification_required' }, 403);
  }

  try {
    const response = await upstream(CHAT_ENDPOINT, {
      method: request.method,
      redirect: 'error',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${serviceKey}`,
        'X-Visitor-Address': ip,
        'X-Visitor-Session': token,
        ...(input && { 'Content-Type': 'application/json' }),
      },
      ...(input && { body: JSON.stringify({ message: input.message, id: input.id }) }),
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 429) return json({ error: 'try_later' }, 429);
    if (response.status === 404 || response.status === 410) {
      return json({ error: 'conversation_expired' }, 410, cookieFor(''));
    }
    if (!response.ok) return json({ error: 'unavailable' }, 503);
    const payload = await response.json();
    if (!Array.isArray(payload.messages)) return json({ error: 'unavailable' }, 503);
    // Only send the visitor transcript fields, never service headers or IDs.
    const messages = payload.messages.slice(-100).filter(item => ['visitor', 'team'].includes(item?.from) && typeof item.text === 'string')
      .map(({ from, text }) => ({ from, text: text.slice(0, 4096) }));
    const date = typeof payload.expires_at === 'string' ? Date.parse(payload.expires_at) : NaN;
    const expires = Number.isFinite(date) ? new Date(date).toISOString() : null;
    if (messages.length && !expires) return json({ error: 'unavailable' }, 503);
    if (expires && date <= Date.now()) return json({ error: 'conversation_expired' }, 410, cookieFor(''));
    return json({ messages, expires_at: expires }, input ? 202 : 200);
  } catch {
    return json({ error: 'unavailable' }, 503);
  }
}

export const onRequest = context => handleVisitorChat(context);
