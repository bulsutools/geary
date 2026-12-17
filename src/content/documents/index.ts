import { Marked } from 'marked';
import { documentSchema } from '#lib/document-schema';
import type { CompiledDocument } from '#lib/documents';

import tor from './transcript-of-records.json';
import cog from './certificate-of-grades.json';
import goodMoral from './certificate-of-good-moral-character.json';
import ctc from './certified-true-copy.json';
import courseDescription from './course-description.json';
import duplicateDiploma from './duplicate-diploma.json';
import form137 from './second-copy-of-form-137.json';
import transferCredentials from './transfer-credentials.json';
import studentIdReplacement from './student-id-replacement.json';
import cav from './certification-authentication-and-verification.json';
import certsNoClearance from './certifications-not-requiring-clearance.json';
import certsWithClearance from './certifications-requiring-clearance.json';
import rleCertification from './rle-and-undertaking-certification.json';

const RAW_DOCUMENTS: readonly unknown[] = [
  tor,
  cog,
  goodMoral,
  ctc,
  courseDescription,
  duplicateDiploma,
  form137,
  transferCredentials,
  studentIdReplacement,
  cav,
  certsNoClearance,
  certsWithClearance,
  rleCertification,
];

const marked = new Marked({ gfm: true, breaks: false });

function compileDocuments(rawItems: readonly unknown[]): CompiledDocument[] {
  const seenSlugs = new Set<string>();
  const compiled: CompiledDocument[] = [];

  for (const raw of rawItems) {
    const parsed = documentSchema.safeParse(raw);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
        .join('; ');
      throw new Error(`Invalid document schema: ${issues}`);
    }

    const doc = parsed.data;
    if (seenSlugs.has(doc.slug)) {
      throw new Error(`Duplicate document slug: ${doc.slug}`);
    }
    seenSlugs.add(doc.slug);

    compiled.push({
      ...doc,
      ...(doc.additionalNotesMarkdown
        ? { additionalNotesHtml: marked.parse(doc.additionalNotesMarkdown) as string }
        : {}),
      ...(doc.faqs && doc.faqs.length > 0
        ? {
            compiledFaqs: doc.faqs.map((faq) => ({
              ...faq,
              answerHtml: marked.parse(faq.answer) as string,
            })),
          }
        : {}),
    });
  }

  return compiled.sort((a, b) => a.name.localeCompare(b.name));
}

export const ALL_DOCUMENTS: readonly CompiledDocument[] = compileDocuments(RAW_DOCUMENTS);

export const DOCUMENTS_BY_SLUG = new Map<string, CompiledDocument>(
  ALL_DOCUMENTS.map((doc) => [doc.slug, doc]),
);

export const LEGACY_ARTICLE_TO_DOCUMENT_SLUG = new Map<string, string>(
  ALL_DOCUMENTS.filter((doc): doc is CompiledDocument & { legacyArticleSlug: string } =>
    Boolean(doc.legacyArticleSlug),
  ).map((doc) => [doc.legacyArticleSlug, doc.slug]),
);

export function loadAllDocuments(): readonly CompiledDocument[] {
  return ALL_DOCUMENTS;
}

export function loadDocumentBySlug(slug: string): CompiledDocument | undefined {
  return DOCUMENTS_BY_SLUG.get(slug);
}
