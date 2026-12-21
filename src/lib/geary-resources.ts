export const domainLabels = {
  guide: 'Student Guide', document: 'Document', directory: 'Directory',
  map: 'Campus Map', calendar: 'Academic Calendar',
} as const;

export type Domain = keyof typeof domainLabels;
export type ResourceRef = { domain: Domain; id: string };

export type GearyResource = ResourceRef & {
  title: string;
  href: string;
  detail: string;
  campus: string;
  cycle: string;
  audienceLabel: string;
  available: boolean;
  sections: string[];
};

export function resourceDescription(resource: GearyResource) {
  return [resource.title, resource.campus, resource.detail, resource.cycle, resource.audienceLabel].filter(Boolean).join(' · ');
}
