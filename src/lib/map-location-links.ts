import { directoryLinkSchema, type DirectoryLink } from './directory-schema';
import type { CampusLocation } from './map-types';

/** Convert stored map links into the contact links shared by both presentations. */
export function mapLocationLinks(links: CampusLocation['links']): DirectoryLink[] {
  return (links ?? []).flatMap((link) => {
    if (typeof link?.url !== 'string' || !link.url.trim()) return [];
    const kind = directoryLinkSchema.shape.kind.safeParse(link.kind ?? 'website');
    const parsed = directoryLinkSchema.safeParse({
      kind: kind.success ? kind.data : 'other',
      label: (typeof link.label === 'string' ? link.label.trim() : '') || link.url,
      url: link.url.trim(),
    });
    return parsed.success ? [parsed.data] : [];
  });
}
