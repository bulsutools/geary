import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { checkRateLimit, resolveClientIp } from '#lib/server/rate-limit';
import { contributionSchema, createContribution } from '#lib/server/repositories/contributions';
import { getTurnstileKeys, verifyTurnstile } from '#lib/server/turnstile';

export const load: PageServerLoad = ({ platform }) => ({
  turnstileSiteKey: getTurnstileKeys(platform?.env).siteKey,
});

export const actions: Actions = {
  default: async ({ request, platform, getClientAddress, fetch }) => {
    const form = await request.formData();
    const values = {
      type: String(form.get('type') ?? '').slice(0, 40),
      message: String(form.get('message') ?? '').slice(0, 10001),
      sourceUrl: String(form.get('sourceUrl') ?? '').slice(0, 2049),
      name: String(form.get('name') ?? '').slice(0, 101),
      email: String(form.get('email') ?? '').slice(0, 255),
      privacyAccepted: form.get('privacyAccepted') === 'yes' ? 'yes' : '',
    };
    const rate = checkRateLimit(`contribution:${resolveClientIp(request, getClientAddress)}`, 5, 60_000);
    if (!rate.allowed) return fail(429, { error: 'Too many attempts. Please wait a minute and try again.', values });
    if (values.privacyAccepted !== 'yes') return fail(400, { error: 'Please agree to the Privacy Policy before submitting.', values });
    const parsed = contributionSchema.safeParse(values);
    if (!parsed.success) return fail(400, { error: 'Check the contribution type, message, link, and contact details, then try again.', values });
    const { secretKey } = getTurnstileKeys(platform?.env);
    const token = String(form.get('cf-turnstile-response') ?? '');
    if (!(await verifyTurnstile(token, secretKey, fetch))) {
      return fail(400, { error: 'Verification could not be completed. Please try again.', values });
    }
    try {
      await createContribution(parsed.data, platform?.env);
    } catch {
      return fail(503, { error: 'Your contribution could not be saved. Please try again.', values });
    }
    return { success: true };
  },
};
