# Geary API v1 Reference

Public, read-only JSON API for Geary's structured BulSU datasets (`/api/v1/*`).

## Base & Conventions

- **Base path:** `/api/v1` (e.g., `https://geary.bulsu.tools/api/v1`)
- **Methods:** `GET`, `OPTIONS` (CORS preflight returns `204`)
- **CORS:** `Access-Control-Allow-Origin: *`
- **Caching:** `200` responses set `Cache-Control: public, max-age=0, s-maxage=3600, stale-while-revalidate=86400`; `400`/`404` responses set `Cache-Control: no-store`.
- **Errors:** Non-2xx responses return JSON `{ "error": "<message>" }`.

---

## `GET /api/v1/calendar`

Returns AY 2026–2027 BulSU academic calendar metadata, category definitions, and events.

### Query Parameters

| Parameter | Type | Description |
| :--- | :--- | :--- |
| `category` | `string` | Filter by category ID (`all`, `undergraduate`, `graduate-school`, `laboratory-high-school`, `college-of-law`, `college-of-medicine`, `holiday`). Repeat param or comma-separate for multiple. |
| `month` | `string` | Filter by `YYYY-MM`. A valid month with no matching active events returns an empty list. |
| `q` | `string` | Multi-token case-insensitive search across event title, date text, month label, and category label. |

Invalid `category` or `month` values return `400 Bad Request`.

### Response (`200 OK`)

```ts
interface CalendarApiResponse {
  meta: {
    academicYear: string;
    sourceLabel: string;
    sourceUrl: string;
    presidentialNote: string;
  };
  categories: Array<{ id: CalendarCategory; label: string }>;
  events: Array<{
    id: string;
    month: string;       // YYYY-MM
    monthLabel: string;
    dateText: string;
    title: string;
    category: CalendarCategory;
    subjectToPresidentialChange?: boolean;
  }>;
}
```

### Example

```bash
curl "https://geary.bulsu.tools/api/v1/calendar?category=holiday&month=2026-12"
```

---

## `GET /api/v1/map`

Returns BulSU campus map geometry, parks, gates, and building/office directory entries for the requested campus (defaults to `main` — Malolos Main Campus).

### Query Parameters

| Parameter | Type | Description |
| :--- | :--- | :--- |
| `campus` | `string` | Campus slug (`main`, `sarmiento`, `bustos`, `meneses`, `hagonoy`, `san-rafael`). Defaults to `main`. Unknown values return `404 Not Found`. |
| `q` | `string` | Search across building names, short labels, summaries, colleges, and indoor locations. |
| `category` | `string` | Filter by location category (`offices`, `classrooms`, `laboratories`, `student-services`, `libraries`, `food`, `events`). |
| `building` | `string` | Filter to a single building `id`. |

Invalid `category` values return `400 Bad Request`; unknown `campus` values return `404 Not Found`.

### Response (`200 OK`)

```ts
interface CampusSummary {
  id: string;
  name: string;
  shortName: string;
  municipality: string;
  latitude: number | null;
  longitude: number | null;
  isPublished: boolean;
}

interface MapApiResponse {
  campus: CampusSummary;
  campuses: CampusSummary[];
  showCampus2: boolean;
  viewBox: string;
  categoryLabels: Record<LocationCategory, string>;
  perimeterPath: string;
  paths: string[];
  campus2Paths: string[];
  waterPaths: string[];
  labels: Array<{
    id: string;
    name: string;
    placements: Array<{ x: number; y: number; rotation: number; scale?: number; campus2?: boolean }>;
    style?: 'highway';
  }>;
  parks: Array<{ name: string; svgPath: string; center: { x: number; y: number } }>;
  gates: Array<{ name: string; x: number; y: number; kind?: 'building-entrance' }>;
  buildings: CampusBuilding[];
  attribution: MapDataAttribution;
}

interface MapDataAttribution {
  credit: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
  scope: string;
  datasetUrl: string;
}
```

Building entrance markers are included in `gates` with `kind: 'building-entrance'`; existing campus gates omit `kind`.

Each label has a stable ID and a shared name across its placements. Coordinates use the map viewBox and rotation is in degrees. Each placement has an optional scale multiplier from 0.25 to 4, defaulting to 1. Show placements marked `campus2` only when `showCampus2` is true. The `highway` style anchors text at the start instead of the center.

`attribution` identifies the OpenStreetMap-derived geographic data and its ODbL 1.0 terms. Keep the attribution and license information with redistributed geographic data. `datasetUrl` is an origin-relative link to the unfiltered dataset. The response also includes independently collected campus information, so the notice is scoped to the OpenStreetMap-derived portion. See [Campus map licensing](../CAMPUS-MAP-LICENSING.md) for details.

### Example

```bash
curl "https://geary.bulsu.tools/api/v1/map?q=CICT"
```

---

## `GET /api/v1/map/buildings/{id}`

Returns a single campus building and its indoor locations/colleges.

### Response

- `200 OK`: `{ "building": CampusBuilding, "attribution": MapDataAttribution }`
- `404 Not Found`: `{ "error": "Building not found: <id>" }`

### Example

```bash
curl "https://geary.bulsu.tools/api/v1/map/buildings/pimentel-hall"
```

---

## `GET /api/v1/directories`

Returns the catalog of all published, API-exposed directories directly from `directory_collections`. Adding a directory or updating its columns in the database automatically exposes it without manual route registration.

Each item includes `slug`, `title`, `description`, `icon`, `entryCount`, `lastUpdated`, `verifiedAt` (`null` when unverified), `source`, `filterableFields`, and `links` (`self`, `schema`, `entries`, `web`). Responses include a weak `ETag` header.

---

## `GET /api/v1/directories/{slug}`

Returns the full normalized directory payload: metadata envelope, `schema.fields`, optional `notes`, and `entries[]`.

### Query Parameters

| Parameter | Type | Description |
| :--- | :--- | :--- |
| `q` | `string` | Multi-token case-insensitive search across name, subtitle, aliases, and text fields. |
| `<facet>` | `string` | Dynamic exact-match filter for any field with `filterable: true` in `schema.fields` (e.g., `?campus=Malolos&exam=Board`). |
| `fields` | `string` | Comma-separated projection of entry keys to include (e.g., `?fields=id,name,campus`). |
| `limit` | `integer` | Page size (`1`–`500`, default `500`). |
| `offset` | `integer` | Zero-based pagination offset (default `0`). |

Invalid `limit`, `offset`, `fields`, or unsupported filter parameters return `400 Bad Request`. Unknown slugs return `404 Not Found`.

### Normalized Field Types

`schema.fields[].type` is standardized to `string`, `number`, `boolean`, `enum`, `date`, `url`, or `contact_map`. Contact/link columns serialize consistently as `{ email, phone, facebook, website, other }`.

---

## `GET /api/v1/directories/{slug}/schema`

Returns only the metadata summary and `schema.fields` descriptor for `{slug}`.

## `GET /api/v1/directories/{slug}/entries`

Returns only paginated/filterable `{ slug, entryCount, totalCount, limit, offset, entries }` for `{slug}` using the same query parameters as `GET /api/v1/directories/{slug}`.

---

## `GET /llms.txt`

Returns a dynamically generated `text/plain; charset=utf-8` index following the [llmstxt.org](https://llmstxt.org/) format, listing core pages, public API and machine-readable endpoints, campuses, exposed directories, documents, and published student guides. Cached with `LONG_CACHE_HEADERS`.

