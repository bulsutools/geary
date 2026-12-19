import { loadArticleBySlug } from '#lib/server/repositories/articles';
import { loadDocumentBySlugFromDb } from '#lib/server/repositories/documents';
import { loadDirectoryBySlugFromDb } from '#lib/server/repositories/directories';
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
    const contextSlug = String(form.get('contextSlug') ?? form.get('guideSlug') ?? '');
    const contextType = String(form.get('contextType') ?? 'guide');
    if (contextSlug) {
      const improvement = String(form.get('improvement') ?? '');
      if (contextSlug.length > 200 || !['guide', 'document', 'directory'].includes(contextType) ||
          !['Outdated information', 'Incorrect information', 'Missing information', 'Other improvement'].includes(improvement)) {
        return fail(400, { error: 'Choose an improvement type and try again.', values });
      }
      let title: string | undefined;
      let path: string;
      if (contextType === 'document') {
        title = (await loadDocumentBySlugFromDb(contextSlug, platform?.env))?.name;
        path = `/documents/${contextSlug}`;
      } else if (contextType === 'directory') {
        title = (await loadDirectoryBySlugFromDb(contextSlug, platform?.env))?.title;
        path = `/directories/${contextSlug}`;
      } else {
        title = (await loadArticleBySlug(contextSlug, platform?.env))?.data.title;
        path = `/guides/${contextSlug}`;
      }
      if (!title) return fail(400, { error: 'This page is unavailable. Please try again later.', values });
      values.type = 'correction';
      if (!values.message.trim()) return fail(400, { error: 'Enter your suggested changes.', values });
      const label = contextType === 'guide' ? 'Student guide' : contextType === 'document' ? 'Document' : 'Directory';
      values.message = `${label}: ${title}
${contextType === 'guide' ? 'Guide' : label} slug: ${contextSlug}
Page path: ${path}
Improvement: ${improvement}

${values.message}`;
    }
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
