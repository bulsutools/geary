import { fail } from '@sveltejs/kit';
import type { FreshnessResourceType } from '#lib/freshness';
import {
  configureResourceReview,
  openReviewFlag,
  resolveReviewFlag,
  verifyResource,
} from '#lib/server/repositories/admin/verification';
import { getArticleVerifierName } from '#lib/server/repositories/admin/users';

type Actor = { githubLogin: string; role: 'admin' | 'editor' };

export async function handleVerifyAction(
  type: FreshnessResourceType,
  id: string,
  form: FormData,
  actor: Actor,
  env: App.Platform['env'] | undefined,
) {
  try {
    const verifiedBy = await getArticleVerifierName(actor, env);
    await verifyResource(type, id, actor.githubLogin, env, {
      verifiedBy,
      verificationSource: String(form.get('verificationSource') ?? ''),
      note: String(form.get('note') ?? ''),
    });
    return { saved: true, verified: true };
  } catch (err) {
    return fail(400, { error: err instanceof Error ? err.message : 'Failed to verify resource.' });
  }
}

export async function handleConfigureReviewAction(
  type: FreshnessResourceType,
  id: string,
  form: FormData,
  actor: Actor,
  env: App.Platform['env'] | undefined,
) {
  try {
    const intervalRaw = String(form.get('reviewIntervalDays') ?? '').trim();
    await configureResourceReview(type, id, actor.githubLogin, {
      volatility: String(form.get('volatility') ?? ''),
      reviewIntervalDays: intervalRaw ? Number(intervalRaw) : null,
      validUntil: String(form.get('validUntil') ?? ''),
      verificationStatus: String(form.get('verificationStatus') ?? ''),
    }, env);
    return { saved: true };
  } catch (err) {
    return fail(400, { error: err instanceof Error ? err.message : 'Failed to save review settings.' });
  }
}

export async function handleFlagReviewAction(
  type: FreshnessResourceType,
  id: string,
  form: FormData,
  actor: Actor,
  env: App.Platform['env'] | undefined,
) {
  try {
    await openReviewFlag(type, id, String(form.get('trigger') ?? ''), String(form.get('note') ?? ''), actor.githubLogin, env);
    return { saved: true };
  } catch (err) {
    return fail(400, { error: err instanceof Error ? err.message : 'Failed to flag resource.' });
  }
}

export async function handleResolveFlagAction(
  form: FormData,
  actor: Actor,
  env: App.Platform['env'] | undefined,
) {
  try {
    await resolveReviewFlag(String(form.get('flagId') ?? ''), actor.githubLogin, env);
    return { saved: true };
  } catch (err) {
    return fail(400, { error: err instanceof Error ? err.message : 'Failed to resolve flag.' });
  }
}
