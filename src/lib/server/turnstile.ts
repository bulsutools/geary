interface TurnstileEnv {
  PUBLIC_TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
}

export function getTurnstileKeys(env?: TurnstileEnv) {
  return {
    siteKey: env?.PUBLIC_TURNSTILE_SITE_KEY || process.env.PUBLIC_TURNSTILE_SITE_KEY || '',
    secretKey: env?.TURNSTILE_SECRET_KEY || process.env.TURNSTILE_SECRET_KEY || '',
  };
}

export async function verifyTurnstile(token: string, secret: string, request: typeof fetch = fetch): Promise<boolean> {
  if (!token || token.length > 2048 || !secret) return false;
  try {
    const response = await request('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ secret, response: token }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return false;
    const result: unknown = await response.json();
    return typeof result === 'object' && result !== null && 'success' in result && result.success === true;
  } catch {
    return false;
  }
}
