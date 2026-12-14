const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
export const VISITOR_CHALLENGE_ACTION = 'visitor_chat_send';

export async function validateVisitorChallenge({ token, secret, hostname, ip }, verify = fetch) {
  if (typeof token !== 'string' || !token || token.length > 2048) return 'required';
  if (!secret) return 'unavailable';
  try {
    const response = await verify(VERIFY_URL, {
      method: 'POST',
      redirect: 'error',
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return 'unavailable';
    const result = await response.json();
    if (result.success === true && result.hostname === hostname && result.action === VISITOR_CHALLENGE_ACTION) return 'verified';
    return 'required';
  } catch {
    return 'unavailable';
  }
}
