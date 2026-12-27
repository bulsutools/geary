export type LocationCategory =
  | 'offices'
  | 'classrooms'
  | 'laboratories'
  | 'student-services'
  | 'libraries'
  | 'food'
  | 'events';

export const LOCATION_CATEGORY_LABELS: Record<LocationCategory, string> = {
  offices: 'Offices',
  classrooms: 'Classrooms',
  laboratories: 'Laboratories',
  'student-services': 'Student Services',
  libraries: 'Libraries',
  food: 'Food',
  events: 'Events',
};

export interface CampusLocation {
  id: string;
  name: string;
  floor?: string;
  category: LocationCategory;
  keywords?: string[];
  notes?: string;
  articleSlug?: string;
  phone?: string;
  emails?: string[];
  links?: { kind?: string; label: string; url: string }[];
}

export interface CampusCollege {
  id: string;
  name: string;
  keywords?: string[];
}

export interface CampusBuilding {
  id: string;
  campusId?: string;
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

export interface CampusLabel {
  id: string;
  name: string;
  placements: { x: number; y: number; rotation: number; scale?: number; campus2?: boolean }[];
  style?: 'highway';
}

export const SHOW_CAMPUS_2 = true;
export const CAMPUS_MAP_VIEWBOX = SHOW_CAMPUS_2 ? '-120 -520 1240 1380' : '0 0 1000 850';

export interface CampusSummary {
  id: string;
  name: string;
  shortName: string;
  municipality: string;
  latitude: number | null;
  longitude: number | null;
  isPublished: boolean;
}

export interface MapApiResponse {
  campus: CampusSummary;
  campuses: readonly CampusSummary[];
  showCampus2: boolean;
  viewBox: string;
  categoryLabels: Record<LocationCategory, string>;
  perimeterPath: string;
  paths: readonly string[];
  campus2Paths: readonly string[];
  waterPaths: readonly string[];
  labels: readonly CampusLabel[];
  parks: readonly CampusPark[];
  gates: readonly CampusGate[];
  buildings: readonly CampusBuilding[];
}
