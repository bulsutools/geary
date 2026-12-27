interface VerificationEnv {
  PUBLIC_HCAPTCHA_SITE_KEY?: string;
  HCAPTCHA_SECRET_KEY?: string;
}

export function getTurnstileKeys(env?: VerificationEnv) {
  return {
    siteKey: env?.PUBLIC_HCAPTCHA_SITE_KEY || process.env.PUBLIC_HCAPTCHA_SITE_KEY || '',
    secretKey: env?.HCAPTCHA_SECRET_KEY || process.env.HCAPTCHA_SECRET_KEY || '',
  };
}

export async function verifyTurnstile(token: string, secret: string, request: typeof fetch = fetch): Promise<boolean> {
  if (!token || token.length > 4096 || !secret) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    const response = await request('https://api.hcaptcha.com/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return false;
    const result: unknown = await response.json();
    return typeof result === 'object' && result !== null && 'success' in result && result.success === true;
  } catch {
    return false;
  }
}
