const src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

type Turnstile = {
  render(target: HTMLElement, options: Record<string, unknown>): string;
  execute(target: HTMLElement): void;
  remove(id: string): void;
};
const runtime = () => (window as Window & { turnstile?: Turnstile }).turnstile;
let loading: Promise<Turnstile> | undefined;
function load(): Promise<Turnstile> {
  const ready = runtime();
  if (ready) return Promise.resolve(ready);
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    const fail = () => {
      clearTimeout(timeout);
      script.remove();
      loading = undefined;
      reject(new Error('Verification is unavailable'));
    };
    const timeout = window.setTimeout(fail, 6000);
    script.onerror = fail;
    script.onload = () => {
      const api = runtime();
      if (!api) return fail();
      clearTimeout(timeout);
      resolve(api);
    };
    document.head.append(script);
  });
  return loading;
}

export async function visitorChallenge(target: HTMLElement, sitekey: string, signal: AbortSignal) {
  if (!sitekey) throw new Error('Verification is unavailable');
  const api = await load();
  signal.throwIfAborted();
  return new Promise<string>((resolve, reject) => {
    let id: string | undefined;
    const finish = (token?: string) => {
      clearTimeout(timeout);
      signal.removeEventListener('abort', cancel);
      if (id !== undefined) api.remove(id);
      if (token) resolve(token);
      else reject(new Error('Verification was not completed'));
    };
    const cancel = () => finish();
    const timeout = window.setTimeout(cancel, 120_000);
    signal.addEventListener('abort', cancel, { once: true });
    try {
      id = api.render(target, {
        sitekey, action: 'visitor_chat_send', appearance: 'interaction-only', execution: 'execute', size: 'flexible', tabindex: 0,
        callback: finish, 'error-callback': cancel, 'expired-callback': cancel, 'timeout-callback': cancel,
      });
      api.execute(target);
    } catch {
      cancel();
    }
  });
}
