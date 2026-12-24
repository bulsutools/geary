import { collectHrefsFromJson } from '#lib/acre-detect';

const OFFICE_COLLECTION = 'satellite-campus-offices';

export function officeDirectoryHref(recordId: string) {
  return '/directories/' + OFFICE_COLLECTION + '?' + new URLSearchParams({ record: recordId });
}

type DocumentReferenceSource = {
  summary?: unknown;
  requirements?: unknown;
  steps?: unknown;
  resources?: unknown;
  issuingOffice?: unknown;
  notices?: unknown;
  faqs?: unknown;
  sources?: unknown;
  additionalNotesMarkdown?: string | null;
};

function recordId(value: unknown, key: string) {
  if (!value || typeof value !== 'object') return;
  const id = (value as Record<string, unknown>)[key];
  return typeof id === 'string' && id.trim() ? id.trim() : undefined;
}

/** Stored hrefs and office directory IDs a document page can link to. */
export function collectDocumentReferenceHrefs(document: DocumentReferenceSource): string[] {
  const hrefs = new Set(collectHrefsFromJson({
    summary: document.summary,
    requirements: document.requirements,
    steps: document.steps,
    resources: document.resources,
    issuingOffice: document.issuingOffice,
    notices: document.notices,
    faqs: document.faqs,
    sources: document.sources,
    additionalNotes: document.additionalNotesMarkdown,
  }));

  const addOffice = (id?: string) => {
    if (id) hrefs.add(officeDirectoryHref(id));
  };
  addOffice(recordId(document.summary, 'issuingOfficeDirectoryRecordId'));
  addOffice(recordId(document.issuingOffice, 'directoryRecordId'));
  if (Array.isArray(document.steps)) {
    for (const step of document.steps) addOffice(recordId(step, 'officeDirectoryRecordId'));
  }
  return [...hrefs];
}
