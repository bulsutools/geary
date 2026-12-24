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

/** Phone and email contacts as tel:/mailto: icon links; invalid entries are dropped. */
export function contactLinks(phone?: string, emails: string[] = []): DirectoryLink[] {
  const tel = phone?.replace(/[^+0-9]/g, '') ?? '';
  return [
    ...(phone?.trim() && /[0-9]/.test(tel) ? [{ kind: 'phone' as const, label: 'Call ' + phone.trim(), url: 'tel:' + tel }] : []),
    ...emails.flatMap((email) => {
      const address = email.trim();
      const parsed = directoryLinkSchema.safeParse({ kind: 'email', label: 'Email ' + address, url: 'mailto:' + address });
      return parsed.success && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) ? [parsed.data] : [];
    }),
  ];
}
