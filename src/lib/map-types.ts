export type LocationCategory =
  | 'administration'
  | 'student-services'
  | 'academic'
  | 'library'
  | 'food-housing'
  | 'sports-events';

export const LOCATION_CATEGORY_LABELS: Record<LocationCategory, string> = {
  administration: 'Admin & Records',
  'student-services': 'Student Services',
  academic: 'Colleges & Labs',
  library: 'Libraries',
  'food-housing': 'Food & Housing',
  'sports-events': 'Sports & Events',
};

export interface CampusLocation {
  id: string;
  name: string;
  floor?: string;
  category: LocationCategory;
  keywords?: string[];
  notes?: string;
  articleSlug?: string;
}

export interface CampusCollege {
  id: string;
  name: string;
  keywords?: string[];
}

export interface CampusBuilding {
  id: string;
  name: string;
  shortLabel: string;
  interactive?: boolean;
  floors?: number | null;
  svgPath: string;
  center: { x: number; y: number };
  summary: string;
  colleges?: CampusCollege[];
  locations: CampusLocation[];
}

export interface CampusPark {
  id?: number;
  name: string;
  svgPath: string;
  center: { x: number; y: number };
}

export interface CampusGate {
  id?: number;
  kind?: 'gate' | 'building-entrance';
  name: string;
  x: number;
  y: number;
}

export const SHOW_CAMPUS_2 = true;
export const CAMPUS_MAP_VIEWBOX = SHOW_CAMPUS_2 ? '-120 -520 1240 1380' : '0 0 1000 850';

export interface MapApiResponse {
  showCampus2: boolean;
  viewBox: string;
  categoryLabels: Record<LocationCategory, string>;
  perimeterPath: string;
  paths: readonly string[];
  campus2Paths: readonly string[];
  parks: readonly CampusPark[];
  gates: readonly CampusGate[];
  buildings: readonly CampusBuilding[];
}
