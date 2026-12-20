export const domainLabels = {
  guide: 'Student Guide', document: 'Document', directory: 'Directory',
  map: 'Campus Map', calendar: 'Academic Calendar',
} as const;

export type Domain = keyof typeof domainLabels;

export const relationshipKinds = {
  'guide-document': { owner: 'guide', target: 'document', label: 'Uses document' },
  'guide-receiving-office': { owner: 'guide', target: 'directory', label: 'Submits to office' },
  'guide-contact-office': { owner: 'guide', target: 'directory', label: 'Contact office' },
  'guide-payment-office': { owner: 'guide', target: 'directory', label: 'Pays at office' },
  'guide-office': { owner: 'guide', target: 'directory', label: 'Refers to office' },
  'guide-destination': { owner: 'guide', target: 'map', label: 'Points to destination' },
  'directory-procedure': { owner: 'directory', target: 'guide', label: 'Explains this directory' },
  'office-location': { owner: 'directory', target: 'map', label: 'Physical location' },
  'issuing-office': { owner: 'document', target: 'directory', label: 'Issuing office' },
  'map-procedure': { owner: 'map', target: 'guide', label: 'Offers procedure' },
  'event-procedure': { owner: 'calendar', target: 'guide', label: 'Supports procedure' },
  'event-form': { owner: 'calendar', target: 'document', label: 'Uses form' },
  'event-office': { owner: 'calendar', target: 'directory', label: 'Refers to office' },
  'event-venue': { owner: 'calendar', target: 'map', label: 'Event venue' },
} as const satisfies Record<string, { owner: Domain; target: Domain; label: string }>;

export type RelationshipKind = keyof typeof relationshipKinds;
export type ResourceRef = { domain: Domain; id: string };
export type IntegrationResource = ResourceRef & {
  title: string;
  href: string;
  editor: string;
  detail: string;
  campus: string;
  cycle: string;
  audience: string;
  available: boolean;
  office: boolean;
  sections: string[];
};

export function eligibleTarget(kind: RelationshipKind, resource: IntegrationResource) {
  return resource.domain === relationshipKinds[kind].target
    && (resource.domain !== 'directory' || resource.office);
}

export function relationshipEditor(ref: ResourceRef) {
  return '/admin/integrations?' + new URLSearchParams({ domain: ref.domain, id: ref.id });
}
