# Product requirements document (PRD): Geary (Unofficial BulSU Student Information Portal)

## 1. Document control and purpose

### 1.1 Document metadata

| Attribute | Details |
| :--- | :--- |
| Document title | Product Requirements Document: Geary - Unofficial BulSU Student Information Portal |
| Version | `1.0 (MVP Baseline)` |
| Date | `2026-11-17` |
| Standard reference | Adapted from ISO/IEC/IEEE 29148:2018 (*Systems and software engineering - Life cycle processes - Requirements engineering*, Clauses 9.4 [StRS] and 9.5 [SRS]) |
| Related baseline | [PROJECT_CHARTER.md](./PROJECT_CHARTER.md) (`v1.0 MVP Baseline`) |
| Specification directory | `docs/` (companion technical spec: [SRS.md](./SRS.md)) |
| Status | Approved for Implementation |

### 1.2 Purpose

This PRD defines the MVP feature set, expected product behavior, release priorities, and acceptance criteria for Geary so contributors across engineering, design, and writing work from the same contract. Scope is bounded to nine confirmed capabilities:

1. Articles and Markdown content (`F-01`)
2. Categories and purposeful organization (`F-02`)
3. Instant client-side search bar (`F-03`)
4. Low-cognitive-load UI/UX and BulSUan identity (`F-04`)
5. Interactive 2D campus map (`F-05`)
6. Interactive Academic Calendar (`F-06`)
7. Read-only MCP server for AI assistants (`F-07`)
8. Ask-the-Handbook Q&A (`F-08`)
9. `F-09` (document request wizard) is retired.

## 2. Prioritization framework

Every requirement in this PRD carries a release priority:

| Priority level | Meaning | Release gate |
| :--- | :--- | :--- |
| `P0` (Must-Have / Core MVP) | Required for Geary to work as a centralized, searchable student information portal. | Mandatory for MVP launch; release is blocked if any `P0` acceptance criterion fails. |
| `P1` (Should-Have / MVP UX Polish) | Usability, orientation, and skimming features included in the MVP baseline. | Included in the MVP target release to keep cognitive load low and discovery fast. |
| `Won't Have` (Out of Scope) | Capabilities excluded under [PROJECT_CHARTER.md](./PROJECT_CHARTER.md) (general-purpose AI chatbot, user accounts, databases, official SIS integration). | Excluded from the MVP. |

## 3. Features, product behavior, and acceptance criteria

### 3.1 Feature 1: Articles and Markdown content (`F-01`)

#### Requirements specification

| Req ID | Priority | Requirement statement |
| :--- | :--- | :--- |
| `REQ-ART-01` | `P0` | The system shall publish student articles authored in Markdown and validate required metadata fields (`title`, `category`, and `updatedDate`) during site compilation. |
| `REQ-ART-02` | `P0` | The system shall render standard and tabular Markdown elements (headings, numbered procedures, bulleted lists, tables, callout blockquotes, and links) into clear, readable HTML pages. |
| `REQ-ART-03` | `P0` | Every article view shall display an informative header containing breadcrumbs, article title, and a formatted *Last Updated* date. |
| `REQ-ART-04` | `P1` | The system shall automatically generate an "On this page" Table of Contents from an article's major and minor section headings, displayed as a sticky sidebar on desktop and a collapsible disclosure panel above the article on mobile, and hide it completely when fewer than 2 headings exist. |
| `REQ-ART-05` | `P1` | The system shall display a related articles section showing up to 3 sibling articles from the same category alongside an unofficial verification notice at the bottom of each article. |

#### Product behavior

Every article needs valid metadata matching one of the seven approved category identifiers. Missing fields, invalid dates, or unknown categories fail the build with a clear error message so broken articles never go live or pass pull request checks.

When a student opens an article, the header immediately shows the breadcrumb trail, title, and *Last Updated* date. On articles with 2 or more section headings, mobile readers get a collapsed-by-default `"On this page"` panel near the top so the text starts right away, while desktop readers get a sticky sidebar to jump between sections. At the bottom of the article, a verification notice reminds students to confirm time-sensitive fees and deadlines with official BulSU offices, followed by up to 3 sibling articles from the same category (omitted if no sibling articles exist yet).

#### Acceptance criteria

- `AC-ART-01` (`REQ-ART-01`):
  - *Given* a Markdown article with complete, valid metadata, *When* the site builds, *Then* a dedicated static article page is generated without errors.
  - *Given* an article missing required metadata or using an unrecognized category identifier, *When* the site builds, *Then* compilation fails with a clear message identifying the offending file and field.
- `AC-ART-02` (`REQ-ART-02`):
  - *Given* an article containing headings, numbered steps, bullet lists, tables, blockquotes, and links, *When* viewed on mobile and desktop screens, *Then* all elements render cleanly and tables do not push the page wider than the viewport.
- `AC-ART-03` (`REQ-ART-03`):
  - *Given* any published article page, *When* opened by a student, *Then* the breadcrumb, main title, and formatted *Last Updated* date appear clearly above the body text.
- `AC-ART-04` (`REQ-ART-04`):
  - *Given* an article with 2 or more section headings, *When* viewed on desktop, *Then* the "On this page" navigation appears as a sticky side rail; *When* viewed on mobile, *Then* it appears as a collapsible toggle above the prose.
  - *Given* an article with fewer than 2 section headings, *When* viewed on any screen size, *Then* no Table of Contents box or empty column is rendered.
- `AC-ART-05` (`REQ-ART-05`):
  - *Given* an article in a category containing multiple articles, *When* scrolling to the end of the article, *Then* up to 3 different sibling articles from the same category appear beneath the verification notice without duplicating the active article.

### 3.2 Feature 2: Categories and purposeful organization (`F-02`)

#### Requirements specification

| Req ID | Priority | Requirement statement |
| :--- | :--- | :--- |
| `REQ-CAT-01` | `P0` | The system shall organize all content under seven student-intent categories: `enrollment` (*Enrollment*), `academics` (*Academics*), `documents` (*Documents*), `scholarships` (*Scholarships*), `policies` (*Policies*), `organizations` (*Organizations*), and `campus` (*Campus*). |
| `REQ-CAT-02` | `P0` | The Articles page shall provide category filters and article search. |
| `REQ-CAT-03` | `P0` | Each category page shall display its articles in a grid. |
| `REQ-CAT-04` | `P1` | Category and article pages shall display clickable breadcrumb navigation (`Home › [Category Name]` and `Home › [Category Name] › [Article Title]`) for spatial orientation. |
| `REQ-CAT-05` | `P1` | Removed from MVP: the Home hero no longer displays a daily article spotlight. |

#### Product behavior

Geary organizes articles around what a student needs to get done, not when a post was published. The Home hero provides search and links to the academic calendar, campus map, and contribution page.

Opening any category page shows breadcrumbs, a short category summary, and articles grouped under sub-topic headings (such as *Shifting & Transferring*, *Document Requests*, or *Food & Dining*). If a category has zero articles yet, the page renders a clear empty-state message with a link back to Home.

#### Acceptance criteria

- `AC-CAT-01` (`REQ-CAT-01`):
  - *Given* the seven defined categories, *When* the site builds, *Then* dedicated directory pages exist for all seven category slugs.
- `AC-CAT-02` (`REQ-CAT-02`):
  - *Given* the Home page, *When* loaded, *Then* the hero provides search and quick links to the calendar, map, and contribution page.
- `AC-CAT-03` (`REQ-CAT-03`):
  - *Given* a category with articles, *When* visiting that category page, *Then* its articles appear in a grid.
- `AC-CAT-04` (`REQ-CAT-04`):
  - *Given* any category or article page, *When* clicking `Home` or `[Category Name]` in the breadcrumb trail, *Then* the browser navigates cleanly to the corresponding parent page.
- `AC-CAT-05` (`REQ-CAT-05`): Retired with the spotlight feature.

### 3.3 Feature 3: Instant client-side search bar (`F-03`)

#### Requirements specification

| Req ID | Priority | Requirement statement |
| :--- | :--- | :--- |
| `REQ-SRCH-01` | `P0` | The system shall generate a static client-side search index at build time containing each published article's route identifier, title, body preview, category label and section headings. |
| `REQ-SRCH-02` | `P0` | The system shall provide an interactive search bar prominently in the Home hero and accessibly inside the global header across all pages. |
| `REQ-SRCH-03` | `P0` | The search bar shall match user queries instantaneously in the browser against titles, section headings, subcategories, category labels, and body previews, presenting ranked results. |
| `REQ-SRCH-04` | `P1` | The search bar shall support complete keyboard operation: `/` or `Ctrl+K` (`Cmd+K`) to focus, `ArrowUp`/`ArrowDown` to move through results, `Enter` to open the selected article, and `Escape` to close. |
| `REQ-SRCH-05` | `P1` | When a query produces zero matching articles (or when the search index cannot load), the search overlay shall show a no-results message; an index-loading failure offers category links. |

#### Product behavior

Focusing or typing in the search bar fetches the static search index once and caches it in browser memory for the session. Multi-word queries (such as `"tor request"` or `"latin honors"`) rank title matches highest, followed by heading matches, then body preview and category matches, showing up to 8 top results.

Clicking outside the search box, pressing `Escape`, or clearing the input dismisses the overlay. Special punctuation in queries is matched as literal plain text.

#### Acceptance criteria

- `AC-SRCH-01` (`REQ-SRCH-01`):
  - *Given* a completed build, *When* inspecting the generated search index, *Then* every published article is present with its slug, title, body preview, category metadata and extracted headings.
- `AC-SRCH-02` (`REQ-SRCH-02`):
  - *Given* any page on the site (Home, Category, Article, or 404), *When* a user interacts with the hero or header search bar, *Then* the search interface activates with no runtime errors.
- `AC-SRCH-03` (`REQ-SRCH-03`):
  - *Given* an article titled `"How to Request a Transcript of Records (TOR)"` or containing a section heading `"INC Grade Completion"`, *When* a student types `"TOR"` or `"INC"`, *Then* the article appears immediately in the ranked dropdown with its category badge and opens upon selection.
- `AC-SRCH-04` (`REQ-SRCH-04`):
  - *Given* a user pressing `/` or `Ctrl+K` (`Cmd+K`) outside text inputs, *Then* the search input focuses; *When* cycling results with `ArrowDown`/`ArrowUp` and pressing `Enter`, *Then* the browser navigates to the highlighted article; *When* pressing `Escape`, *Then* the results overlay closes.
- `AC-SRCH-05` (`REQ-SRCH-05`):
  - *Given* a query matching zero articles, *When* typed into the search bar, *Then* a no-results notice appears.

### 3.4 Feature 4: Low-cognitive-load UI/UX and BulSUan identity (`F-04`)

#### Requirements specification

| Req ID | Priority | Requirement statement |
| :--- | :--- | :--- |
| `REQ-UI-01` | `P0` | The system shall present a BulSUan visual identity built around BulSU Crimson primary accents, Gear Gold secondary highlights, a warm low-glare reading background, clean white card surfaces, and high-contrast dark typography. |
| `REQ-UI-02` | `P0` | Article views shall maintain a comfortable reading width, generous line spacing, and clear visual distinction between steps, callouts, and tables to keep cognitive load low on mobile and desktop screens. |
| `REQ-UI-03` | `P0` | Every page shall include a responsive global Header (Geary gear brand mark, category navigation, and search access), and all standard content pages shall include the global Footer (unofficial student information portal disclaimer and category directory links; `/map` omits the Footer to preserve a non-scrolling full-viewport map canvas). |
| `REQ-UI-04` | `P1` | Subtle "Geary" geometric gear motifs and BulSU accents shall reinforce brand identity in navigation and hero areas while keeping article reading containers distraction-free. |
| `REQ-UI-05` | `P1` | The system shall provide a custom `404` recovery page styled in the Geary theme containing a message and a link to Home. |

#### Product behavior

Long university articles sit on a warm paper-toned canvas inside a focused reading column to reduce glare and eye fatigue. Below tablet width, header navigation collapses into an accessible menu toggle.

Visiting an outdated bookmark or broken URL loads the branded `404` page with a link to Home.

#### Acceptance criteria

- `AC-UI-01` (`REQ-UI-01`):
  - *Given* any rendered page, *When* inspected visually, *Then* the interface consistently displays the warm paper canvas, crisp card surfaces, dark high-contrast body text, BulSU Crimson links and accents, and restrained Gear Gold highlights.
- `AC-UI-02` (`REQ-UI-02`):
  - *Given* any article page on mobile or desktop, *When* reading prose and tables, *Then* text stays comfortably constrained in width with generous spacing and zero horizontal page scrolling.
- `AC-UI-03` (`REQ-UI-03`):
  - *Given* any page on mobile or desktop, *When* checking top and bottom navigation, *Then* the Header (brand mark, responsive category menu, search) and Footer (unofficial disclaimer and category links) render without overlap or clipping.
- `AC-UI-04` (`REQ-UI-04`):
  - *Given* the main article reading area, *When* scrolling through content, *Then* no background watermarks, animations, or promotional popups interfere with reading comprehension.
- `AC-UI-05` (`REQ-UI-05`):
  - *Given* an invalid URL path, *When* the `404` page displays, *Then* students see a clear recovery message, and a link to Home.

### 3.5 Feature 5: Interactive 2D campus map (`/map`) (`F-05`)

#### Requirements specification

| Req ID | Priority | Requirement statement |
| :--- | :--- | :--- |
| `REQ-MAP-01` | `P0` | The system shall render a 2D interactive SVG schematic of BulSU Malolos Main Campus derived from OpenStreetMap building footprints, walkways, gates, and landmarks without external tile servers. |
| `REQ-MAP-02` | `P0` | Clicking or selecting any campus building shall highlight it and display its name and contained locations and offices inside a floating locations card on desktop or a collapsible bottom sheet on mobile (collapsed by default when no building is selected). |
| `REQ-MAP-03` | `P0` | A dedicated campus search bar shall search across both buildings and indoor locations (such as Registrar, Clinic, Cashier, OSFAS, Library, and Canteen) and indicate which building contains each match; selecting a match highlights and centers that building on the map. |
| `REQ-MAP-04` | `P1` | The map canvas shall support pan, zoom-in, zoom-out, and reset controls alongside keyboard-accessible building elements. |

#### Acceptance criteria

- `AC-MAP-01` (`REQ-MAP-01`): *Given* `/map`, *When* loaded, *Then* the 2D BulSU Malolos SVG schematic renders with zero external map tile requests and zero horizontal overflow on mobile or desktop.
- `AC-MAP-02` (`REQ-MAP-02`): *Given* any clickable building on the map, *When* clicked, *Then* the building highlights in BulSU Crimson (`#8B1538`) and the inspector displays its name and contained locations and offices.
- `AC-MAP-03` (`REQ-MAP-03`): *Given* a query such as `"Registrar"` or `"Scholarship"` typed into the campus map search bar, *When* matching locations appear, *Then* each result shows its parent building name (`Flores Hall`, `College of Law Annex / Near College of Law`, etc.), and selecting it focuses that building on the map and shows the matched location in the inspector.
- `AC-MAP-04` (`REQ-MAP-04`): *Given* pan/zoom buttons and reset control, *When* triggered by mouse or keyboard, *Then* the SVG viewport zooms cleanly and resets back to full campus view.

### 3.6 Feature 6: Interactive Academic Calendar (`/calendar`) (`F-06`)

#### Requirements specification

| Req ID | Priority | Requirement statement |
| :--- | :--- | :--- |
| `REQ-CAL-01` | `P1` | The system shall render the official BulSU Academic Calendar (sourced from BulSU Office of the Student Regent advisories) grouped chronologically by month on `/calendar` with zero external runtime APIs. |
| `REQ-CAL-02` | `P1` | Each calendar event shall be categorized using the OSR legend (`Undergraduate`, `Graduate School`, `Laboratory High School`, `College of Law`, `College of Medicine`, `Holiday`) plus `Universal` for general university-wide events. |
| `REQ-CAL-03` | `P1` | Visitors shall be able to search calendar events by keyword or month/date and filter by category chips instantaneously on the client. |
| `REQ-CAL-04` | `P1` | The global Header navigation shall link to the calendar through the Explore menu. |

#### Acceptance criteria

- `AC-CAL-01` (`REQ-CAL-01`, `REQ-CAL-02`): *Given* `/calendar`, *When* loaded, *Then* AY 2026–2027 events appear chronologically grouped by month with category badges and OSR source attribution.
- `AC-CAL-02` (`REQ-CAL-03`): *Given* a search query (e.g., `"Mid-term"` or `"Graduation"`) or a category filter selection (e.g., `Holiday` or `College of Law`), *When* applied, *Then* matching events update instantaneously without page reload, and clearing filters restores the full schedule.

### 3.7 Feature 7: Read-only MCP server for AI assistants (`F-07`)

#### Requirements specification

| Req ID | Priority | Requirement statement |
| :--- | :--- | :--- |
| `REQ-MCP-01` | `P1` | The system shall expose a public, unauthenticated Cloudflare Worker MCP endpoint speaking JSON-RPC 2.0 over Streamable HTTP (`tools/list` and `tools/call`) with no write tools. |
| `REQ-MCP-02` | `P1` | The `search_articles` tool shall accept a `query` string and optional `category` filter drawn from the 7 canonical category slugs (`SW-INT-01`) and return ranked matches across article title, subcategory, preview, and Markdown body. |
| `REQ-MCP-03` | `P1` | The `get_article` tool shall return the complete source Markdown of one article (frontmatter plus body) byte-identical to `src/content/articles/` for a valid `slug`, and shall return a clean tool-level error for unknown slugs. |
| `REQ-MCP-04` | `P1` | The `list_categories` and `get_freshness` tools shall expose the category/subcategory article tree and the oldest `updatedDate` per category so agents can discover scope and warn about stale content. |

#### Product behavior

- Build-time corpus: the Worker serves a corpus JSON emitted at request time by `src/routes/corpus.json/+server.ts` (SSR endpoint backed by the same validated articles collection), containing every published article's slug, metadata, resolved sources, preview, and raw Markdown. The Worker fetches and caches this dump; it never reads the content collection at runtime.
- Read-only public surface: all four tools are pure lookups over the static corpus. Unknown slugs, invalid categories, and malformed JSON-RPC payloads return protocol or tool-level errors without crashing the Worker.

#### Acceptance criteria

- `AC-MCP-01` (`REQ-MCP-01`): *Given* an MCP client, *When* it POSTs `initialize`, `tools/list`, and `tools/call` JSON-RPC messages to the Worker endpoint, *Then* it receives spec-shaped responses listing `search_articles`, `get_article`, `list_categories`, and `get_freshness`.
- `AC-MCP-02` (`REQ-MCP-02`): *Given* a query such as `"TOR request"` with or without a `category` filter, *When* `search_articles` runs, *Then* matching articles rank by title/body relevance and out-of-enum categories are rejected.
- `AC-MCP-03` (`REQ-MCP-03`): *Given* a published slug, *When* `get_article` runs, *Then* the returned Markdown equals the source file verbatim; *Given* an unknown slug, *Then* a clean error is returned.
- `AC-MCP-04` (`REQ-MCP-04`): *Given* the corpus, *When* `list_categories` or `get_freshness` runs, *Then* the full 7-category tree with subcategory groupings and per-category oldest `updatedDate` values is returned.

### 3.8 Feature 8: Ask Geary (`F-08`)

Ask Geary is a floating widget, not a separate route. It searches article passages, Geary information pages, calendar events, and campus locations, then submits relevant sources and up to four recent answered exchanges to `/api/ask`. Answers show inline citations and list only cited sources. Simple greetings receive local responses. Uncovered questions and service errors receive fallback messages. No conversation is stored server-side.

- `REQ-ASK-01` / `AC-ASK-01`: `/ask-index.json` supplies retrievable source entries with bounded passages and source URLs.
- `REQ-ASK-02` / `AC-ASK-02`: The widget retrieves evidence locally; follow-ups can use recent context.
- `REQ-ASK-03` / `AC-ASK-03`: The API generates source-grounded answers and validates bounded request fields.
- `REQ-ASK-04` / `AC-ASK-04`: Missing evidence, uncited answers, and service failures have clear fallbacks.
- `REQ-ASK-05` / `AC-ASK-05`: Available source dates are shown; the server stores no conversation.

### 3.9 Feature 9: Document request wizard (`F-09`) — retired

The wizard was scrapped; `REQ-WIZ-01` through `REQ-WIZ-05` and `AC-WIZ-01` through `AC-WIZ-05` are retired.
