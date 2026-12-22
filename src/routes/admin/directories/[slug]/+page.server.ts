import { loadDocumentBySlugFromDb } from '#lib/server/repositories/documents';
import { loadDocumentOffices } from '#lib/server/document-offices';
import { loadCalendarDataset } from '#lib/server/repositories/calendar';
import { calendarMonths } from '#lib/calendar';
import { upsertDocument, verifyDocumentToday } from '#lib/server/repositories/admin';
import { actions as calendarActions } from '#lib/server/directories/event-actions';
import { loadLocationEditRecord, saveLocationEditRecord } from '#lib/server/directories/location-editor';
import { renamedDirectorySlug, structuredCollection } from '#lib/directory-collections';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type { DirectorySlug, DirectorySource } from '#lib/directory-schema';
import { getArticleFreshness } from '#lib/freshness';
import {
  deleteDirectoryRecord,
  getArticleVerifierName,
  resolveArticleVerification,
  updateDirectoryCollection,
  saveDirectoryTableRecord,
  verifyDirectoryToday,
} from '#lib/server/repositories/admin';
import { loadDirectoryBySlugFromDb } from '#lib/server/repositories/directories';
import { directoryColumnsSchema } from '#lib/directory-columns';

function collectionSaveError(err: unknown, fallback: string) {
  const cause = err instanceof Error ? err.cause : undefined;
  if (cause instanceof Error && /(?:no such column|has no column named):?\s+(?:directory_collections\.)?["'`]?(?:columns_json|notes|show_entry_details)\b/i.test(cause.message)) {
    return fail(503, { error: 'Apply the directory columns database migration, then try saving again.' });
  }
  return fail(400, { error: err instanceof Error ? err.message : fallback });
}

export const load: PageServerLoad = async ({ params, locals, platform, url }) => {
  const renamed = renamedDirectorySlug(params.slug);
  if (renamed) redirect(301, `/admin/directories/${renamed}${url.search}`);
  const typed = structuredCollection(params.slug);
  const [directory, verifierName] = await Promise.all([
    loadDirectoryBySlugFromDb(params.slug, platform?.env, true),
    getArticleVerifierName(locals.adminUser!, platform?.env),
  ]);
  if (!directory) error(404, 'Directory not found');
  const documentSlug = params.slug === 'university-documents' ? url.searchParams.get('record') : null;
  const typedDocument = documentSlug ? await loadDocumentBySlugFromDb(documentSlug, platform?.env) : undefined;
  const offices = typedDocument ? (await loadDocumentOffices(platform?.env)).offices : [];
  const calendar = params.slug === 'academic-calendar-ay-2026-2027' && url.searchParams.has('record') ? await loadCalendarDataset(platform?.env, true) : undefined;

  return {
    directory,
    typed: Boolean(typed),
    typedDocument,
    offices,
    typedCalendar: calendar ? { ...calendar, months: calendarMonths(calendar.events) } : undefined,
    typedRecord: typed && params.slug === 'campus-map-directory' && url.searchParams.get('record') ? await loadLocationEditRecord(url.searchParams.get('record')!, platform?.env) : undefined,
    verifierName,
    freshness: getArticleFreshness({
      updatedDate: directory.updatedDate,
      category:
        directory.slug === 'bulsu-programs-ay-2027-2028'
          ? 'academics'
          : directory.slug === 'satellite-campus-offices'
            ? 'campus'
            : 'organizations',
      body: '',
      freshnessMode: 'time-sensitive',
    }),
  };
};

export const actions: Actions = {
  save: async ({ request, params, url, locals, platform }) => {
    if (params.slug !== 'university-documents') return fail(400, { error: 'Choose a document.' });
    const slug = url.searchParams.get('record');
    const existing = slug ? await loadDocumentBySlugFromDb(slug, platform?.env) : undefined;
    if (!existing) return fail(404, { error: 'Document not found.' });
    const form = await request.formData();
    try {
      const parsed = JSON.parse(String(form.get('payloadJson') ?? ''));
      const verifiedBy = await resolveArticleVerification(String(form.get('verificationAction') ?? 'unchanged'), locals.adminUser!, platform?.env);
      await upsertDocument({ ...parsed, slug: existing.slug, verifiedBy: verifiedBy === undefined ? existing.verifiedBy : verifiedBy ?? undefined }, locals.adminUser!.githubLogin, platform?.env);
      return { savedDocument: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Could not save document.' });
    }
  },
  saveMeta: async (event) => {
    if (event.params.slug !== 'academic-calendar-ay-2026-2027') return fail(400, { error: 'Choose the Academic Calendar (A.Y. 2026-2027) collection.' });
    return calendarActions.saveMeta!(event);
  },
  saveEvent: async (event) => {
    if (event.params.slug !== 'academic-calendar-ay-2026-2027') return fail(400, { error: 'Choose the Academic Calendar (A.Y. 2026-2027) collection.' });
    return calendarActions.saveEvent!(event);
  },
  deleteEvent: async (event) => {
    if (event.params.slug !== 'academic-calendar-ay-2026-2027') return fail(400, { error: 'Choose the Academic Calendar (A.Y. 2026-2027) collection.' });
    return calendarActions.deleteEvent!(event);
  },
  saveTypedRecord: async ({ request, params, locals, platform }) => {
    if (params.slug !== 'campus-map-directory') return fail(400, { error: 'Use the specialized editor for this collection.' });
    const form = await request.formData();
    try {
      await saveLocationEditRecord(String(form.get('recordId') ?? ''), form, locals.adminUser!.githubLogin, platform?.env);
      return { savedTyped: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Could not save record.' });
    }
  },
  saveCollection: async ({ request, params, locals, platform }) => {
    const form = await request.formData();
    const title = String(form.get('title') ?? '');
    const description = String(form.get('description') ?? '');
    const updatedDate = String(form.get('updatedDate') ?? '');
    const sourcesRaw = String(form.get('sourcesJson') ?? '[]');
    const verificationAction = String(form.get('verificationAction') ?? 'unchanged');

    try {
      const sources = JSON.parse(sourcesRaw) as DirectorySource[];
      const resolved = await resolveArticleVerification(
        verificationAction,
        locals.adminUser!,
        platform?.env,
      );
      let verifiedBy: string | null | undefined = resolved;
      if (verifiedBy === undefined) {
        const existing = await loadDirectoryBySlugFromDb(params.slug, platform?.env, true);
        verifiedBy = existing?.verifiedBy ?? null;
      }

      await updateDirectoryCollection(
        {
          slug: params.slug as DirectorySlug,
          title,
          description,
          updatedDate,
          verifiedBy,
          sources,
          icon: String(form.get('icon') ?? ''),
          notes: form.has('notes') ? String(form.get('notes') ?? '') : undefined,
          showEntryDetails: form.has('showEntryDetails'),
        },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { savedCollection: true };
    } catch (err) {
      return collectionSaveError(err, 'Failed to update directory collection.');
    }
  },

  saveColumns: async ({ request, params, locals, platform }) => {
    const form = await request.formData();
    try {
      const columns = directoryColumnsSchema.parse(JSON.parse(String(form.get('columns') ?? 'null')));
      await updateDirectoryCollection({ slug: params.slug, columns }, locals.adminUser!.githubLogin, platform?.env);
      return { savedColumns: true };
    } catch (err) {
      return collectionSaveError(err, 'Failed to update directory columns.');
    }
  },

  verifyToday: async ({ params, url, locals, platform }) => {
    try {
      if (params.slug === 'university-documents') {
        const slug = url.searchParams.get('record');
        if (!slug || !await loadDocumentBySlugFromDb(slug, platform?.env)) return fail(404, { error: 'Document not found.' });
        await verifyDocumentToday(slug, locals.adminUser!.githubLogin, platform?.env);
        return { savedDocument: true };
      }
      await verifyDirectoryToday(
        params.slug as DirectorySlug,
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { savedCollection: true };
    } catch (err) {
      return fail(400, {
        error: err instanceof Error ? err.message : 'Failed to verify directory.',
      });
    }
  },

  saveRecord: async ({ request, params, locals, platform }) => {
    const form = await request.formData();
    const rawRecord = String(form.get('recordJson') ?? '');
    try {
      const parsed = JSON.parse(rawRecord) as unknown;
      await saveDirectoryTableRecord(
        params.slug as DirectorySlug,
        parsed,
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { savedRecord: true };
    } catch (err) {
      return fail(400, {
        error: err instanceof Error ? err.message : 'Failed to save directory record.',
      });
    }
  },

  deleteRecord: async ({ request, params, locals, platform }) => {
    const form = await request.formData();
    const recordId = String(form.get('recordId') ?? '').trim();
    if (!recordId) return fail(400, { error: 'Missing record ID.' });

    try {
      await deleteDirectoryRecord(
        params.slug as DirectorySlug,
        recordId,
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { deletedRecord: recordId };
    } catch (err) {
      return fail(400, {
        error: err instanceof Error ? err.message : 'Failed to delete record.',
      });
    }
  },
};
