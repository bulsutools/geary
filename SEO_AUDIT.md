# Technical SEO and Indexability Audit

Audit date: 24 December 2026. Production checks ran between 19:36 and 19:50 Asia/Manila.

Site: [https://geary.bulsu.tools](https://geary.bulsu.tools)

Code inspected: commit `59808c0` on `cursor/related-resources-style-70fd`. The cited SEO routes, `SeoHead`, sitemap, and robots handlers match `origin/main` at `be92569`. Production responses were fetched separately. Where production and the inspected code could differ, the live response is the evidence.

This audit did not change application code, production configuration, or Search Console settings. It does not claim that any URL is indexed. Search Console data below comes only from the supplied export.

## Executive Summary

Google Search Console lists 57 URLs under **Crawled - currently not indexed**. Google’s Page indexing help defines that status as: the page was crawled, and Google chose not to index it. The same help page says this status is common and does not by itself prove a site defect. It also says important pages in that bucket should be checked with URL Inspection.

The export covers one issue only. Metadata names the sitemap filter `All known pages` and the issue `Crawled - currently not indexed`. The chart runs from 23 November 2026 through 21 December 2026. Affected-page counts rise from 2 to 57. The table’s last-crawled dates run from 21 November 2026 to 21 December 2026. There is no indexed-URL list, no URL Inspection result, no crawl-stats report, and no sitemap-submission status in the export. This audit therefore cannot say which Geary URLs Google has indexed, or what Googlebot received on each last crawl.

Live checks on 24 December 2026 do not match a single indexing failure:

- 8 of the 57 URLs currently return HTTP 200, `index, follow`, and a self-referencing canonical. Those pages are eligible for indexing on the signals this audit could see. Why Google left them unindexed is unproven.
- 39 URLs currently redirect to a live 200 page. Google documents redirecting URLs under **Page with redirect**, which is a different status from **Crawled - currently not indexed**.
- 10 URLs currently end at HTTP 404 with `noindex, follow`. Seven are former `/categories/.../` URLs. Three are legacy `/articles/...` URLs whose redirects land on missing guides.

The most important current defects are the three legacy redirects that end on 404, the guides listing that server-renders only the Academics category, HTTP pages that return 200 instead of redirecting to HTTPS, and query-parameter views that return 200 for unknown records or map buildings.

`robots.txt` does not disallow Googlebot. The checked production pages did not send `X-Robots-Tag`. Sitemap URLs checked in this audit returned 200. Those facts rule out a robots block as the explanation for the export. They do not explain Google’s decision on the 8 live canonical URLs.

Core Web Vitals were not measured in the lab. Time to first byte was measured. Slow responses and large HTML are recorded as performance observations. They are not treated as indexing blockers.

## Scope and method

Checked:

- Production `robots.txt`, sitemap, status codes, canonical tags, robots meta tags, titles, descriptions, and headings.
- Raw HTML for representative guide, document, directory, map, calendar, and listing pages.
- Rendered DOM for `/guides` and `/map` in headless Chrome. Additional Chrome dumps wrote a document and then failed to exit, so rendered comparisons for `/calendar`, the graduation guide, and the transcript document were not completed.
- The 57 Search Console URLs, followed without assuming the export status still matches the live response.
- HTTP, `www`, and a guessed `workers.dev` host.
- Local responses from the development server on port 5173, for comparison only.

Not available:

- Search Console URL Inspection, including live tests and Google-selected canonicals.
- The list of indexed URLs, and Page indexing examples for statuses other than the exported issue.
- Crawl Stats, sitemap submission history, and Manual Actions.
- Cloudflare dashboard, DNS administration, and origin logs.
- A real Googlebot fetch. Requests that sent a Googlebot user-agent are spoofed clients.
- Field Core Web Vitals, Lighthouse, LCP, INP, and CLS.

Primary references:

- [Page indexing report](https://support.google.com/webmasters/answer/7440203)
- [JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)
- [Canonical URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)
- [Redirects and Google Search](https://developers.google.com/search/docs/crawling-indexing/301-redirects)
- [Build and submit a sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [Robots.txt introduction](https://developers.google.com/search/docs/crawling-indexing/robots/intro)

Google can discover links from `<a href>` values in HTML, including HTML produced after rendering. Buttons are not links. A URL that returns 200 can still be left unindexed. A redirecting URL should normally be reported as a redirect, not as crawled content.

## Search Console export

### What the files contain

| File | Contents used |
| --- | --- |
| `Metadata.csv` | Sitemap filter `All known pages`. Issue `Crawled - currently not indexed`. |
| `Chart.csv` | Daily affected-page counts from 2026-11-23 through 2026-12-21. |
| `Table.csv` | 57 URLs and a last-crawled date for each. |

Chart counts:

| Dates | Affected pages |
| --- | --- |
| 2026-11-23 | 2 |
| 2026-11-24 to 2026-11-27 | 47 |
| 2026-11-28 to 2026-11-30 | 49 |
| 2026-12-01 to 2026-12-14 | 50 |
| 2026-12-15 to 2026-12-18 | 55 |
| 2026-12-19 to 2026-12-21 | 57 |

The rise means more URLs entered this issue bucket. It does not show a site-wide outage, and it does not show how many URLs were indexed.

`All known pages` is the export filter. It does not prove that `/sitemap.xml` was submitted, successfully read, or used as the only discovery source. Many table URLs are absent from the current sitemap, including every `/articles` URL and every `/categories` URL.

### Live status of the 57 URLs

Checked 24 December 2026 with redirects followed one hop at a time.

| Live result | Count | Meaning for this export |
| --- | --- | --- |
| HTTP 200, `index, follow`, self canonical | 8 | Still the URLs Google would evaluate as pages. Indexing refusal is unexplained without URL Inspection. |
| Redirect chain ends at HTTP 200 | 39 | Current responses are redirects or trailing-slash redirects. Search Console still labels them crawled and not indexed. |
| Ends at HTTP 404, `noindex, follow` | 10 | Current responses are missing pages. Seven category URLs 404 directly. Three legacy article URLs redirect to a missing guide. |

The 8 live canonical URLs:

| URL | Last crawled | Live title |
| --- | --- | --- |
| `/guides/how-internships-work-at-bulsu` | 2026-12-21 | How Internships and Job Placement Work at BulSU |
| `/contribute` | 2026-12-21 | Contribute - Geary |
| `/guides` | 2026-12-21 | Student Guides - Geary |
| `/documents/student-id-replacement` | 2026-12-20 | Student ID Replacement - Documents - Geary |
| `/guides/bulsu-graduation-requirements` | 2026-12-19 | BulSU Graduation Requirements |
| `/map` | 2026-12-19 | Main Campus - Geary |
| `/privacy` | 2026-11-27 | Privacy Policy - Geary |
| `/calendar` | 2026-11-27 | Academic Calendar (AY 2026–2027) - Geary |

These pages returned substantial or at least crawlable HTML. `/guides` extracted text was about 730 characters because only one category of cards is rendered. `/contribute` extracted text was about 550 characters. `/map` extracted visible text was 946 characters and included building names. `/privacy` extracted text was about 5,500 characters and is still in the not-indexed export. Thin text is therefore not a sufficient explanation for every URL in the bucket.

The other 25 current guide URLs in the sitemap are not in this export. Their index status is unknown.

### Timing relative to the route change

Git history on the inspected branch shows `/articles` page routes removed and redirect handlers present in commits dated 18 December 2026, including `a1b3956`. Category routes were also removed in that change. Production deploy time was not independently verified.

Last-crawled dates on or after 18 December 2026:

- `/guides/how-internships-work-at-bulsu`, `/contribute`, `/articles`, and `/guides` on 21 December.
- `/articles/how-to-replace-a-lost-student-id` and `/documents/student-id-replacement` on 20 December.
- `/articles/bulsu-graduation-requirements`, `/guides/bulsu-graduation-requirements`, and `/map` on 19 December.

On 24 December, `/articles` returns 301 to `/guides`, and the two legacy article URLs in that list return 301 to their current pages. If production already redirected those URLs on the last-crawled date, Search Console would ordinarily classify a redirecting URL as **Page with redirect**. The export does not. Possible explanations, none verified:

- Production still returned 200 HTML for those URLs on the last-crawled date.
- The report has not been refreshed since a later change.
- URL Inspection would show a different coverage state than this export.

Do not treat the export label as proof of the status code Google received.

Most category URLs were last crawled on 22 or 23 November 2026, before the 18 December route removal. Their presence in a report that runs through 21 December means Google had not replaced that November classification by the chart end date. Today those URLs return 404.

## Findings Register

Severity is about indexing, canonicalization, or discovery. Ranking and Core Web Vitals are marked separately.

Status values:

- **Verified defect**: observed in production or in the inspected code, with a concrete incorrect or incomplete behavior.
- **Suspected cause**: a plausible contributor that the available evidence does not prove.
- **Observation**: confirmed behavior that is working, limited, or outside the exported issue.

### SEO-001

- Severity: High
- Status: Observation, with an unresolved indexing decision
- Routes: the 8 live 200 URLs listed above
- Evidence: Search Console export labels all 57 URLs `Crawled - currently not indexed`. Live fetches of these 8 URLs returned 200, `index, follow`, a matching canonical, a title, a description, and an H1. No `X-Robots-Tag` was present on the checked responses. Google’s help page says this status means Google crawled the page and did not index it, and that the status is not automatically a defect.
- Impact: These are the URLs in the export that can still be indexed as pages. The export does not say whether their canonical targets are indexed under another URL.
- Root cause: Not established. URL Inspection was not available.
- Remediation: Run URL Inspection on each of the 8 URLs. Record crawl status, indexing status, user-declared canonical, Google-selected canonical, and the rendered HTML. Request indexing only after the live test shows the page is eligible and the rendered content is the intended page.
- Verification: Each URL Inspection result is saved. A later Page indexing export shows whether the URL left this bucket. Do not treat a request-indexing click as proof of indexing.

### SEO-002

- Severity: High
- Status: Verified defect
- Routes: `/articles/bulsu-admission-requirements`, `/articles/bulsu-admission-requirements/`, `/articles/how-to-apply-to-bulsu`, `/articles/how-to-apply-to-bulsu/`, `/articles/how-to-request-transcript-and-certificates`, `/articles/how-to-request-transcript-and-certificates/`
- Files: `src/routes/articles/[slug]/+server.ts`
- Evidence: The handler redirects a legacy slug to a document or directory when a legacy mapping exists. Otherwise it returns 301 to `/guides/{slug}` even when that guide does not exist. Live checks: `/articles/bulsu-admission-requirements` 301s to `/guides/bulsu-admission-requirements`, which returns 404. `/articles/how-to-apply-to-bulsu` 301s to `/guides/how-to-apply-to-bulsu`, which returns 404. `/articles/how-to-request-transcript-and-certificates` 301s to `/guides/how-to-request-transcript-and-certificates`, which returns 404. The trailing-slash forms add a 308 before that 301. Current replacements that do exist include `/guides/admission-test-for-bulsu-atbulsu` and `/documents/transcript-of-records`. This audit did not find a stored legacy mapping from those three old slugs to the replacement URLs. The editorial replacement for “how to apply to BulSU” is not established by a current article file of that slug.
- Impact: Old URLs that Google already crawled now pass through a permanent redirect to a missing page. Google’s redirect documentation says a permanent redirect is a signal that the target should be canonical. A 301 to a 404 spends the old URL’s signals on a missing page. The Search Console rows for the trailing-slash admission, apply, and transcript URLs were last crawled on 22 to 25 November, before the redirect code date, so the November classification may describe the old 200 pages. The broken redirect is a current defect either way.
- Root cause: The fallback redirect assumes every unmapped legacy slug still exists as `/guides/{slug}`.
- Remediation: Map each retired slug to the current canonical URL, or return 404 when no replacement exists. Do not 301 to a URL that 404s. Add the three current examples as tests. After deploy, confirm each old URL ends at the intended 200 page or at a direct 404.
- Verification: `curl` the six URLs and record every hop. Search Console URL Inspection after recrawl should show the redirect target, and that target should be 200 or the old URL should be a direct 404.

### SEO-003

- Severity: High
- Status: Verified defect
- Routes: `/guides`, `/guides?category={slug}`
- Files: `src/routes/guides/+page.svelte`, `src/routes/guides/+page.server.ts`
- Evidence: `/guides` loads all articles on the server, then renders only `filteredArticles` for the active category. The default active category is the first category, Academics. Raw HTML for `/guides` contained 4 guide links: academic load, add/change/drop, grading system, and failing a subject. Headless Chrome’s rendered `/guides` DOM contained the same 4 links. Category controls are `<button>` elements. `/guides?category=graduation` server-rendered 2 guide links. `/guides?category=enrollment` server-rendered 5. Those query URLs canonicalize to `/guides`. `/guides?category=all` fell back to Academics and again showed 4 links. A homepage-and-listing crawl that followed HTML links found 49 URLs and missed 23 sitemap guide URLs. The sitemap lists all 27 guides, and each sitemap URL returned 200.
- Impact: Google can discover the missing guides from the sitemap or from other pages that link to them. The canonical guides listing does not expose them as links. Google’s JavaScript SEO documentation says links need an `href`, and that button-only category switching does not create crawlable URLs. This weakens internal discovery. It does not prove why `/guides` itself is unindexed. `/guides` is one of the 8 live URLs in SEO-001.
- Root cause: The listing is a client-filtered view of one category, and the canonical URL always points at `/guides`, which renders only the default category.
- Remediation: Put a crawlable link to every published guide in the HTML of `/guides`, or give each category a stable URL that lists that category and is linked from `/guides`. If category URLs should remain filters, keep their canonical on `/guides` only after `/guides` itself links every guide. Do not rely on button clicks for discovery.
- Verification: Fetch `/guides` and confirm the HTML contains one `/guides/{slug}` link for every sitemap guide. Repeat after JavaScript rendering. Confirm `/guides` remains the canonical listing.

### SEO-004

- Severity: High
- Status: Observation
- Routes: 39 exported URLs that now redirect
- Files: `src/routes/articles/+server.ts`, `src/routes/articles/[slug]/+server.ts`
- Evidence: Examples that currently redirect and end at 200 include `/articles` to `/guides`, `/articles/bulsu-graduation-requirements` to `/guides/bulsu-graduation-requirements`, and `/articles/how-to-obtain-transfer-credentials` to `/documents/transfer-credentials`. Trailing-slash article URLs return 308 to a relative `Location` such as `../bulsu-library-guide`, then 301 to the current page. Google’s redirect documentation treats 301 and 308 as permanent redirects and says the redirect target should become canonical. Search Console’s help page lists redirecting URLs as **Page with redirect**.
- Impact: The export still groups these URLs with crawled pages that were not indexed. Their current live behavior is a redirect. Indexing work should target the destination URL, after confirming what URL Inspection reports for the old URL.
- Root cause: Unverified. The report may predate the redirect, or the last crawl may have received a 200. See the timing section.
- Remediation: Keep the permanent redirects, after fixing SEO-002. Collapse the trailing-slash hop in SEO-006. In Search Console, inspect a sample of old URLs whose last crawl is after 18 December 2026, starting with `/articles` and `/articles/bulsu-graduation-requirements`.
- Verification: URL Inspection shows the redirect. The destination URL’s inspection shows whether that destination is indexed.

### SEO-005

- Severity: Medium
- Status: Verified defect
- Routes: `/categories/organizations/`, `/categories/documents/`, `/categories/scholarships/`, `/categories/academics/`, `/categories/policies/`, `/categories/enrollment/`, `/categories/campus/`, and the same paths without a trailing slash
- Evidence: Each checked category URL returned 404 and `noindex, follow`. No `/categories` route exists in the inspected code. The removal commit is dated 18 December 2026. Current category browsing uses `/guides?category=...`, and those URLs canonicalize to `/guides`. The old category URLs are in the Search Console table with last-crawled dates of 22 or 23 November 2026.
- Impact: If those URLs had inbound links or earlier rankings, the 404 drops that URL. A 404 is the correct response for a removed page with no replacement. The missing piece is a replacement map. `/guides?category=organizations` returns 200, but it is a filtered view whose canonical is `/guides`, and `/guides` does not list the organizations guides.
- Root cause: Category landing pages were removed. Old category URLs were not redirected to a replacement listing.
- Remediation: Choose the replacement deliberately. If a category URL should survive, redirect it to a crawlable category listing. If the category page is retired, leave the 404 and make sure `/guides` links the guides that page used to list. Do not redirect every old category URL to `/guides` unless that is the intended canonical and `/guides` exposes the guides.
- Verification: Each old category URL returns either 404 or one permanent redirect to the chosen replacement. The replacement HTML links the guides in that category.

### SEO-006

- Severity: Medium
- Status: Verified defect
- Routes: trailing-slash URLs, including `/map/`, `/terms/`, `/guides/`, and `/articles/{slug}/`
- Evidence: `/map/` returned 308 with `Location: ../map`, then `/map` returned 200. `/terms/` did the same. `/guides/bulsu-graduation-requirements/` returned 308 with `Location: ../bulsu-graduation-requirements`. Trailing-slash legacy article URLs take two redirects: 308 to the slashless article URL, then 301 to the current page. Google follows redirects. The relative `Location` resolved correctly in this audit.
- Impact: Extra hops slow consolidation of the slash and non-slash URLs. The exported `/map/` and `/terms/` rows were last crawled on 21 and 23 November. Their current 308 means a later recrawl should classify them as redirects if the 308 is what Google receives.
- Root cause: The framework slash normalization and the legacy article redirect are separate steps. The 308 `Location` is relative.
- Remediation: Redirect a trailing-slash URL directly to the final canonical HTTPS URL, in one hop, with an absolute `Location`. Keep the status permanent.
- Verification: `/map/`, `/terms/`, and one legacy `/articles/{slug}/` URL each reach the canonical 200 URL in one redirect.

### SEO-007

- Severity: Medium
- Status: Verified defect
- Routes: `http://geary.bulsu.tools/` and `http://geary.bulsu.tools/guides`
- Evidence: Both HTTP URLs returned 200 and the HTML body, with no `Location` redirect. The HTTP homepage HTML included `index, follow` and canonical `https://geary.bulsu.tools/`. The checked HTTP response did not include `Strict-Transport-Security`. Google’s canonicalization documentation says Google prefers HTTPS, and recommends an HTTP-to-HTTPS redirect, a canonical, or HSTS. The HTTPS canonical is present. The redirect is not.
- Impact: HTTP and HTTPS are duplicate URLs. The canonical tag is a signal, and a redirect is the stronger signal. None of the 57 exported URLs use HTTP, so this defect is not shown as the cause of that export.
- Root cause: The edge or origin serves the site on HTTP without redirecting to HTTPS.
- Remediation: Redirect every HTTP URL to the same path on `https://geary.bulsu.tools` with 301 or 308. Enable HSTS after the redirect is confirmed. Keep the HTTPS canonical.
- Verification: `curl -I http://geary.bulsu.tools/` returns a permanent redirect to the HTTPS URL. The HTTPS URL returns 200.

### SEO-008

- Severity: Low
- Status: Verified defect
- Routes: `http://www.geary.bulsu.tools/`, `https://www.geary.bulsu.tools/`
- Evidence: `www.geary.bulsu.tools` resolved to `198.18.128.12`. HTTP connected and the server closed with an empty reply. HTTPS connected and the TLS handshake failed. The canonical host `geary.bulsu.tools` resolved to `198.18.128.10` and served the site.
- Impact: `www` is not currently a duplicate content host, because it does not return the site. A visitor or crawler that tries `www` gets a failed connection. That is a host configuration defect, separate from the Search Console export.
- Root cause: Not determined. DNS exists. The HTTP and TLS behavior was observed from this audit environment only.
- Remediation: Either serve `www` and redirect it to `https://geary.bulsu.tools`, or remove the `www` DNS record if that hostname should not exist. Confirm from more than one network.
- Verification: `www` either fails DNS or permanently redirects to the canonical host. It should not complete a connection and return an empty or TLS-failed response.

### SEO-009

- Severity: Medium
- Status: Verified defect
- Routes: `/directories/{slug}?record=`, `/map?building=`, `/calendar?event=&month=`
- Files: `src/routes/directories/[slug]/+page.svelte`, `src/routes/directories/[slug]/+page.server.ts`, `src/routes/map/+page.svelte`, `src/routes/calendar/+page.svelte`
- Evidence: `/directories/satellite-campus-offices?record=main-campus-cashiers-office` returned 200, the same title as the collection, canonical `/directories/satellite-campus-offices`, and the same extracted visible text as the collection URL. `?record=does-not-exist` also returned 200 with that collection title and canonical. `/map?building=does-not-exist` returned 200, title `Main Campus - Geary`, and canonical `/map`. `/calendar?event=2027-05-10&month=2027-05` returned 200 with the calendar title and canonical `/calendar`. Directory record names in the table are buttons, so the collection page does not expose record URLs as links.
- Impact: Unknown query values look like successful pages. Google’s JavaScript SEO documentation warns about soft 404s when a missing resource still returns 200. The canonical tag tells Google to prefer the listing, which is appropriate if the query URL is only a view of that listing. These query URLs are not in the 57-row export.
- Root cause: Query parameters select client-side detail state. The server still returns the listing document for unknown values.
- Remediation: If a query value does not match a published record, building, or event, return 404 or the listing without treating the unknown value as a found resource. Keep the canonical on the listing unless a record URL is meant to be indexed. If record URLs should be indexed, give each record a stable path, unique title, self canonical, and crawlable link.
- Verification: A valid record query and an invalid record query are distinguishable by status or by an explicit noindex decision. The chosen behavior is covered by a test.

### SEO-010

- Severity: Medium
- Status: Suspected cause
- Routes: `/map`, `/guides`, `/contribute`
- Evidence: `/map` raw HTML and the rendered DOM both had 946 characters of extracted visible text, including building names. The strings `Cashier` and `Registrar` appeared in the raw HTML and were absent from that extracted visible text. `/guides` visible text was about 730 characters and listed 4 guides. `/contribute` visible text was about 550 characters. `/calendar` visible text included event names. Guide and document pages checked in this audit contained their main article or document text in the raw HTML. For example, the graduation guide contained “Graduation”, and the transcript document contained cashier text.
- Impact: Google indexes rendered content. A map page whose visible text is a building list, and a guides page whose visible text is one category, may be treated as less useful than the full interactive page. This is a suspected contributor to SEO-001 for those URLs. It is not proven. `/privacy` has much more text and is also in the export.
- Root cause: Map office details and non-default guide categories are not part of the initial visible listing. Some of that data is present in the HTML payload without being visible text.
- Remediation: After SEO-003, recheck `/guides`. For `/map`, put the location and office names that the page is meant to answer into crawlable HTML, or accept that the indexable document is the building list and judge the URL Inspection result on that basis. Do not hide the primary answer behind a click if that answer is the reason the URL should be indexed.
- Verification: URL Inspection rendered HTML for `/map` and `/guides` contains the text the page is supposed to represent. A later indexing decision is recorded separately from this content check.

### SEO-011

- Severity: Low
- Status: Observation
- Routes: all 27 guide URLs
- Files: `src/routes/guides/[slug]/+page.svelte`
- Evidence: Guide titles are the guide title alone, for example `BulSU Graduation Requirements`. Document titles use the pattern `Transcript of Records (TOR) - Documents - Geary`. Guide pages otherwise had unique descriptions, self canonicals, `index, follow`, and Article JSON-LD.
- Impact: This affects the search snippet and title consistency. It is not an indexing block. The internship and graduation guides in the export are unindexed, so a title-suffix change would not by itself explain the current Search Console status.
- Root cause: The guide page passes `data.title` straight through to `SeoHead`.
- Remediation: Add a consistent site suffix if the snippet should identify Geary. Keep titles unique.
- Verification: A guide response title includes the chosen suffix, and two guides still have different titles.

### SEO-012

- Severity: Low
- Status: Observation
- Routes: `/about`, `/map`, `/calendar`, `/contribute`, `/privacy`
- Evidence: The production crawl recorded JSON-LD on `/`, `/guides`, guide pages, and document pages. It recorded no JSON-LD on `/about`, `/map`, `/calendar`, `/contribute`, and `/privacy`. The graduation guide emitted two JSON-LD blocks, Article and BreadcrumbList, which is valid. Structured data helps Google understand a page. It is not required for indexing.
- Impact: Missing JSON-LD is a weaker understanding signal. It is not shown to be the cause of the export.
- Root cause: Those routes do not pass `jsonLd` to `SeoHead`.
- Remediation: Add JSON-LD only where the visible page supports it, such as `WebPage` or a breadcrumb. Do not add markup for content the page does not show.
- Verification: The added JSON-LD parses, matches visible content, and uses the canonical URL.

### SEO-013

- Severity: Low
- Status: Observation
- Routes: `/sitemap.xml`, `robots.txt`
- Files: `src/routes/sitemap.xml/+server.ts`, `src/routes/robots.txt/+server.ts`
- Evidence: Production sitemap returned 200 and `application/xml` with 56 absolute HTTPS URLs: 10 static paths, 13 documents, 6 directories, and 27 guides. No sitemap URL used a trailing slash. Every sitemap URL checked in the production crawl returned 200. Static sitemap entries have no `lastmod`. Document, directory, and guide entries include `lastmod`. Production `robots.txt` includes the sitemap URL. The inspected app route allows `/` and names the sitemap. Production `robots.txt` also contains a Cloudflare managed block. That block disallows several training crawlers, including `Google-Extended`, `GoogleOther`, and `Google-CloudVertexBot`. It does not disallow `Googlebot`. The managed block sets `Content-Signal: search=yes,ai-train=no,use=reference` and `Allow: /` for `*`. Local `robots.txt` contained only the app rules and pointed at the production sitemap.
- Impact: Googlebot is allowed to crawl the site. The sitemap lists the current canonical pages and omits redirects, query views, admin, and `/booths`. Whether Search Console has successfully processed the sitemap is unknown. Google’s sitemap documentation says a sitemap is a hint, and `lastmod` is used when it is accurate.
- Root cause: Cloudflare managed robots rules are prepended in production. Static sitemap entries omit `lastmod` by implementation.
- Remediation: Confirm in Search Console that `https://geary.bulsu.tools/sitemap.xml` was submitted and read without errors. Keep Googlebot allowed. Add `lastmod` to static URLs only when the date reflects a real content change. Leave the sitemap limited to canonical 200 URLs.
- Verification: Search Console sitemap report shows a successful read and a discovered URL count consistent with the sitemap. `robots.txt` still allows Googlebot and still references the sitemap.

### SEO-014

- Severity: Low
- Status: Observation
- Routes: `/search-index.json`, `/corpus.json`, `/ask-index.json`, `/api/v1/map`
- Evidence: Those JSON endpoints returned 200. The three index files were about 323 KB, 188 KB, and 480 KB. None of the checked responses sent `X-Robots-Tag`. The HTML crawl found a link to `/api/v1/map`. These URLs are not in the sitemap and not in the Search Console export.
- Impact: Google may crawl large JSON files. That can consume crawl capacity. It is not evidence that HTML pages were blocked.
- Root cause: Public JSON endpoints are crawlable and indexable by default.
- Remediation: If these files should not appear in Search, send `X-Robots-Tag: noindex` on the JSON responses. Do not block them in `robots.txt` if page rendering needs them. Google’s robots documentation says blocking a resource can prevent Google from rendering the page that depends on it.
- Verification: JSON responses carry the intended robots header, and guide, map, and calendar HTML still render their content.

### SEO-015

- Severity: Low
- Status: Observation
- Routes: `/admin`, `/admin/login`, `/booths`, unknown paths
- Files: `src/routes/admin/+layout.svelte`, `src/routes/booths/+page.svelte`, `src/routes/+error.svelte`
- Evidence: `/admin` returned 303 to `/admin/login`. `/admin/login` returned 200 with `noindex, follow`. `/booths` returned 200 with `noindex, follow` because the booth directory flag is off. Unknown guide, document, and directory slugs returned 404 with `noindex, follow` and no canonical. This matches the intended exclusion of admin, the disabled booth page, and missing pages.
- Impact: These responses are appropriate. They are not in the exported URL list.
- Root cause: Intentional `noindex` and login redirect.
- Remediation: Keep admin and error pages out of the index. If `/booths` is enabled later, give it a canonical and remove `noindex` only when the page should be indexed.
- Verification: Admin remains `noindex`. A missing slug remains 404 and `noindex`.

### SEO-016

- Severity: Low
- Status: Observation
- Routes: `/`, `/guides/bulsu-graduation-requirements`, `/documents/transcript-of-records`, `/robots.txt`, `/sitemap.xml`
- Evidence: Browser, curl, and spoofed desktop and mobile Googlebot user-agents all received HTTP 200 and the same byte length for the homepage, graduation guide, and transcript document. Response hashes differed. Two homepage fetches became identical after the CSP nonce was removed. Spoofed Googlebot is not Googlebot. This comparison found no status or size difference. It does not prove what verified Googlebot receives.
- Impact: No cloaking defect was verified.
- Root cause: Per-request CSP nonces change the HTML without changing the page length.
- Remediation: None for indexing, unless URL Inspection shows Googlebot received a different status or body.
- Verification: URL Inspection live test for the homepage shows 200 and the public page content.

### SEO-017

- Severity: Low
- Status: Observation
- Routes: `/map`, `/calendar`, `/guides`, `/documents/transcript-of-records`, `/directories/student-organizations`
- Evidence: Measured time to first byte on 24 December 2026: homepage about 0.07 s, graduation guide about 1.09 s, `/guides` about 1.80 s, transcript document about 1.77 s, calendar about 1.98 s, map about 2.71 s, sitemap about 1.57 s. The homepage response was consistent with an edge cache hit. `/directories/student-organizations` returned about 756 KB of HTML. LCP, INP, CLS, and Lighthouse were not measured. Field Core Web Vitals were not available.
- Impact: These timings can affect users and crawl efficiency. Google does not use Core Web Vitals as the definition of **Crawled - currently not indexed**. Slow map and calendar responses are performance work, separate from the indexing decision.
- Root cause: Not fully isolated. Map and calendar HTML are large, and uncached SSR was slower than the cached homepage.
- Remediation: Measure LCP, INP, and CLS with a lab tool and with Search Console’s Core Web Vitals report when that access exists. Reduce map and directory HTML size if those measurements fail. Do not treat a performance fix as the indexing fix for SEO-001.
- Verification: Record lab metrics and, separately, the Search Console indexing state. A faster response is not acceptance that the URL is indexed.

### SEO-018

- Severity: Low
- Status: Observation
- Routes: local `http://127.0.0.1:5173`
- Evidence: Local homepage, graduation guide, and transcript document returned 200, `index, follow`, and canonicals on `https://geary.bulsu.tools`. Local `robots.txt` pointed at the production sitemap. Local sitemap contained 55 URLs. It included fixture URLs `/directories/directory-columns-fixture` and `/guides/relationship-authoring-guide-fixture`, and it omitted production directories `student-cultural-groups`, `student-governments`, and `student-publications`. Local data is not a replica of production.
- Impact: Local SEO tags use the production origin, which is correct for canonical generation when `PUBLIC_SITE_URL` is set. Local sitemap contents cannot be used as the production URL inventory.
- Root cause: The local database differs from production.
- Remediation: Use production sitemap and production responses for indexing checks. Keep fixture URLs out of any submitted sitemap.
- Verification: Production sitemap remains the 56 canonical URLs, or the new count after intentional content changes, with no fixture URLs.

## What this audit does not conclude

- It does not conclude that Geary is blocked from Google.
- It does not conclude that the 8 live canonical URLs are low quality. Google’s reason for not indexing them is unknown.
- It does not conclude that the 39 redirecting URLs were redirects on the last-crawled date.
- It does not conclude that fixing redirects will index the destination pages. A destination can itself remain in **Crawled - currently not indexed**.
- It does not use spoofed Googlebot responses as Search Console evidence.
- It does not treat Core Web Vitals as the cause of this export.

## Remediation Roadmap

Do these in order. Later coding work should not start with snippet or performance changes while redirects still end on 404.

### 1. Stop redirects that end on missing pages

Fix SEO-002. Map or retire the three legacy slugs. Confirm every `/articles/{slug}` URL ends at a 200 canonical page or returns 404 directly.

### 2. Make the current canonical pages discoverable and inspectable

Fix SEO-003 so `/guides` links every published guide. Run URL Inspection for the 8 live URLs in SEO-001 and for the destination of each redirected export URL. Record Google-selected canonicals before requesting indexing.

### 3. Consolidate host, slash, and retired category URLs

Fix SEO-007, SEO-006, SEO-005, and SEO-008. One permanent redirect should reach the HTTPS canonical URL. Decide the replacement for each old category URL.

### 4. Tighten query-parameter and non-page URLs

Fix SEO-009 and SEO-014. Unknown record, building, and event values should not look like distinct successful pages. Keep JSON endpoints crawlable if rendering needs them, and noindex them if they should stay out of Search.

### 5. Improve supporting signals and measure again

Fix SEO-011 and SEO-012 if snippet and structured-data consistency are still wanted. Add sitemap `lastmod` only where accurate. Measure Core Web Vitals separately under SEO-017. Re-export Page indexing after Google recrawls. Compare the new export with this one. Do not close the issue because a URL was submitted for indexing.

## Maintainer Checklist

- [ ] URL Inspection completed for the 8 live canonical URLs in the export.
- [ ] URL Inspection completed for `/articles` and `/articles/bulsu-graduation-requirements`, whose last crawl is after 18 December 2026.
- [ ] Search Console sitemap report checked for `https://geary.bulsu.tools/sitemap.xml`.
- [ ] `/articles/bulsu-admission-requirements`, `/articles/how-to-apply-to-bulsu`, and `/articles/how-to-request-transcript-and-certificates` no longer redirect to 404.
- [ ] `/guides` HTML contains a link for every published guide.
- [ ] `http://geary.bulsu.tools/` permanently redirects to HTTPS.
- [ ] `/map/` and one `/articles/{slug}/` URL reach the canonical page in one redirect.
- [ ] Old `/categories/...` URLs either 404 or redirect to the chosen replacement.
- [ ] `www.geary.bulsu.tools` either redirects to the canonical host or no longer resolves.
- [ ] Unknown `?record=` and `?building=` values no longer return an indistinguishable 200 page.
- [ ] `robots.txt` still allows Googlebot and still references the sitemap.
- [ ] A new Page indexing export is compared with the 21 December 2026 export.

## Post-Remediation Acceptance Criteria

Indexing eligibility and indexing outcome are separate.

A remediation is accepted only when all of the following are true:

1. Each legacy article URL in SEO-002 ends at the intended current 200 URL, or returns 404 with no redirect to a missing guide.
2. `/guides` raw HTML links every guide URL that the production sitemap lists.
3. HTTP requests to the canonical host redirect permanently to HTTPS.
4. Trailing-slash checks for `/map/` and one legacy article URL finish in one redirect.
5. URL Inspection live tests for `/guides`, `/map`, `/calendar`, `/guides/bulsu-graduation-requirements`, and `/documents/student-id-replacement` show HTTP 200, indexing allowed, and rendered HTML that contains the page’s main content.
6. The sitemap submitted in Search Console is the production sitemap of canonical 200 URLs.
7. A later Search Console export is attached. Success means the inspected canonical URLs are indexed, or the export records a different specific status with the URL Inspection evidence. A request for indexing is not acceptance.
8. Core Web Vitals, if measured, are reported in their own section. Passing or failing those metrics does not by itself accept or reject the indexing work.

Until URL Inspection and a newer Search Console export exist, the 8 live URLs in this report remain eligible on the checked signals and unconfirmed as indexed.
