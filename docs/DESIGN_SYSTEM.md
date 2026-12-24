# Geary design system

## 1. Design goals and information architecture

Help students find, recognize, and use university information with minimal effort. Use the shared visual language so that pages and controls behave predictably across contributions. This specification governs presentation, discovery, navigation and interaction. The [writing framework](./WRITING_FRAMEWORK.md) governs the information and wording students encounter.

The approved MVP baseline (v1.0, 2026-11-17) follows ISO/IEC 25010:2011/2023 usability and interaction capability and WCAG 2.1 Level AA.

- **Recognizability.** Use BulSU crimson and Gear Gold, the geometric gear mark, and task-oriented student categories. The MVP used seven categories.
- **Learnability.** Repeat page templates, hierarchical breadcrumbs such as Home → Category → Article, and card patterns so a first-time student can navigate without training.
- **Operability and accessibility.** Keep essential paths available on touch and keyboard. Use semantic HTML landmarks and keep navigation, category browsing, and reading stable and legible before controls hydrate.
- **Error protection.** Give students a clear recovery path when search is empty or unavailable. The branded HTTP 404 page must offer a Home link.
- **Reading comfort.** Use cool paper surfaces, light structural borders instead of heavy shadows, and a comfortable reading measure. Keep the reading area free of decorative interruptions.
- **Contextual discovery.** Place a Geary resource card beside the instruction it materially helps the student complete. The guide must remain useful if the destination disappears. See [resource placement](./WRITING_FRAMEWORK.md#contextual-resources) for editorial use and [resource resolution](./ARCHITECTURE.md#34-guide-resource-cards) for data behavior.

**Rule levels.** MUST marks a requirement, SHOULD marks an expected default, and MAY marks an option. Tables marked as specifications give the required values for their listed roles.

## 2. Visual language

### 2.1 Semantic tokens and contrast

Contributors MUST use shared tokens and the spacing scale. Define light values at `:root` and dark overrides at `:root.dark`. Use utilities such as `bg-canvas-paper` and `text-ink-primary`. The token names below omit the CSS prefix `--color-`. Read their definitions in [global.css](../src/styles/global.css).

| Token | Slate-Paper light | Obsidian Slate & Luminous Crimson dark | Role |
| --- | --- | --- | --- |
| `canvas-paper` | `#F8F9FA` | `#0F1317` | Page canvas and hero gear cut-outs |
| `surface-card` | `#FFFFFF` | `#171C22` | Cards, search inputs/results, menus, ToC, source card and map inspector |
| `surface-subtle` | `#EEF1F4` | `#212830` | Table headings, code and kbd chips, neutral hover |
| `brand-crimson` | `#8B1538` | `#F26B8A` | Links, active navigation, category/icon accents and selected states |
| `brand-crimson-hover` | `#6E0F2B` | `#F78DA7` | Hover/active accents. In dark mode use for text accents only |
| `brand-crimson-solid` | `#8B1538` | `#A81C44` | Filled primary controls with white labels, ≥7:1 in dark mode |
| `brand-crimson-wash` | `#FDF2F4` | `#2D161E` | Badges, selected rows, search/map match and informational callouts |
| `brand-gold` | `#D4A017` | `#E5B32E` | Decorative gear ring, borders and icons. Never small body text |
| `brand-gold-wash` | `#FEF9E7` | `#292112` | Tip/notice surface, paired with gold ink |
| `brand-gold-ink` | `#785300` | `#F2C94C` | Text on gold wash |
| `ink-primary` | `#181C20` | `#F1F3F5` | Headings and body |
| `ink-secondary` | `#495057` | `#B0B8C1` | Summaries, breadcrumbs, updated date, ToC and footer |
| `ink-muted` | `#636C74` | `#88929D` | Search placeholders and quiet kbd hints |
| `border-subtle` | `#DEE2E6` | `#2A323C` | 1px structural borders, chrome hairlines and table dividers |
| `border-strong` | `#CED4DA` | `#3C4652` | Resting interactive borders and neutral hover emphasis |

Normal text and boundaries that themselves identify a control MUST reach 4.5:1. Large text and other meaningful non-text indicators MUST reach 3:1. Quiet borders can structure a layout or supplement a separate control cue. Gold stays decorative outside its approved wash/ink treatment. Verify the actual foreground and background pair.

Light baseline ratios against canvas/card are crimson 8.81/9.28, hover above 11, primary ink 16.25/17.13, secondary ink 7.76/8.18, and muted ink 5.07/5.35. Gold decoration is about 2.25:1 and gold ink on gold wash is 6.56:1. Structural reference steps are about 1.1:1 for subtle surfaces and ≥1.2:1 for light hairlines. The old hover alternate `#800020` is retained as a baseline reference.

### 2.2 Dark mode design contract

- **Resolve preference.** The header MUST offer **Light**, **Dark**, and **System default**. Store `light`, `dark`, or `system` in `localStorage` as `geary-theme`. Explicit choices override the OS. System follows `prefers-color-scheme`, including OS changes. On first visit or missing, invalid, or blocked storage, use System without breaking rendering. With no OS preference, use light.
- **Expose the selection.** The icon-only trigger MUST have a name such as “Choose color theme,” `aria-haspopup="menu"`, and `aria-expanded`. Use a keyboard-operable radio menu and a visible selected state with a cue beyond color. The trigger and options follow the [focus and target rules](#keyboard-focus-touch-and-motion). Use sun, crescent moon and monitor for Light, Dark and System default, respectively. The trigger icon reflects the resolved mode. Keep option labels visible and available to assistive technology.
- **Apply before paint.** Use an inline head bootstrap to set `html.dark` as needed and resolve native `color-scheme` before paint. Hydration MUST reconcile with the initial state. A short color transition MAY run when `prefers-reduced-motion: no-preference`. No overlay crossfade, reload or layout shift.
- **Change color only.** Use the same markup, hierarchy, type, spacing, anatomy and breakpoints in both themes. Preserve the light palette. Avoid pure black (`#000000`) canvas, pure white (`#FFFFFF`) body text and component-local palettes. Audit Header, Footer, SearchBar, ExploreSpotlight, CategoryCard, ArticleCard, ArticleLayout, TableOfContents, VerificationBanner, and CampusMap for hard-coded light colors. Use `fill="var(--color-canvas-paper)"` in hero gear holes and token-backed map states.
- **Verify.** Apply the [theme completion gates](#6-validation) for BL-22 and RTM-22.

### 2.3 Typography and prose presentation

Use Plus Jakarta Sans for headings, Inter for prose and UI, and JetBrains Mono for monospace. The heading and sans stacks use the matching metric-adjusted fallback, then `system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`. The mono stack falls back to `ui-monospace, SFMono-Regular, Consolas, monospace`. Self-host Latin subsets via `@fontsource`, with `font-display: swap` and weights 600–800 for headings and 400–700 plus 400 italic for Inter. Fallbacks keep text visible on slow mobile connections.

Sizes are in rem. The desktop column applies from 768px.

| Role | Mobile / desktop | Line height | Weight | Tracking | Spacing |
| --- | --- | --- | --- | --- | --- |
| Home hero H1 | 1.875 / 2.5 | 1.15 | 800 | −0.025em | `mb-4` |
| Page/article H1 | 1.75 / 2.25 | 1.2 | 700 | −0.02em | `mt-3 mb-3` |
| Prose H2 | 1.375 / 1.5 | 1.3 | 700 | −0.015em | `mt-9 mb-3` (2.25em above, 0.75em below) |
| Prose H3 | 1.125 / 1.25 | 1.35 | 600 | −0.01em | `mt-7 mb-2` |
| Prose H4 | 1 / 1.0625 | 1.4 | 600 | 0 | `mt-5 mb-1.5` |
| Article prose | 1 / 1.0625 | 1.75 | 400 | 0 | `mb-5` |
| UI/card body | 0.9375 / 0.9375 | 1.5 | 400 | 0 | `mb-2` |
| Caption/metadata/badge | 0.75 / 0.8125 | 1.4 | 500–600 | 0.01em | Inline, `gap-2` |

Cap prose at about 65ch using `max-w-prose`. Give H2s more space above than below to associate them with the following section. Keep mobile prose and search inputs at least 16px for legibility and to avoid browser input zoom.

## 3. Responsive layout

Center the global container at `max-w-6xl` (1152px), using `mx-auto px-4 sm:px-6 lg:px-8`. Use a 4px base spacing scale.

| Token | px | Typical use |
| --- | ---: | --- |
| `space-1` | 4 | Inline icons and badge padding |
| `space-2` | 8 | Breadcrumbs, badge/title gaps, kbd |
| `space-3` | 12 | Card internals and mobile ToC |
| `space-4` | 16 | Mobile gutters, small grids and prose lists |
| `space-5` | 20 | Mobile card padding and paragraphs |
| `space-6` | 24 | Tablet gutters, desktop card padding and grids |
| `space-8` | 32 | Desktop gutters and article header divider margin |
| `space-12` | 48 | Major section separation on mobile/tablet |
| `space-16` | 64 | Desktop directory sections and hero padding scale |

The MVP hero used `min-h-[calc(100svh-9.3125rem)]` to fill the space above the footer. Keep viewport fill responsive to the surrounding layout.

| Width | Header layout baseline | Home spotlight / related grid | Article |
| --- | --- | --- | --- |
| <768px | Brand, search trigger and drawer | 1 column / 1 column | Header, collapsed ToC, prose up to 65ch, related items |
| 768–1023px | Brand, inline navigation and compact search | 3 / 2 columns | Centered prose and collapsed ToC |
| ≥1024px | Full single-row navigation, 64px high | 3 / 2–3 columns | `minmax(0,65ch) 260px` with sticky ToC at `top-24` |

Every route MUST satisfy `document.documentElement.scrollWidth <= window.innerWidth` at 375, 768 and 1280px. Wide prose tables MAY scroll locally where wrapping and sensible column widths cannot preserve their meaning.

## 4. Accessible interaction and component patterns

### Keyboard, focus, touch and motion

- Provide keyboard parity for header and drawer, theme menu, search, and native ToC. Expose drawer expanded state. Search supports `/`, `Ctrl+K` or `Cmd+K`, arrows, Enter and Escape.
- Every interactive control MUST have visible focus. Use a 2px theme-crimson `:focus-visible` outline with a 2px offset, or an equally visible replacement when needed. Mobile targets MUST be at least 44 × 44px, including header/menu controls, search close/clear, ToC summary and category pills.
- Transitions SHOULD stay within 150–300ms ease-out on color, border or transform. The hero may use slower ambient motion, such as the original rotating watermark. Disable motion when reduced motion is requested. Inside article prose, do not place autoplaying carousels, page-load modals, floating chat widgets or decorative watermarks.

### Navigation, search and cards

- **Header and footer.** Show the Geary brand, Home, a theme control and compact search. The MVP named the main discovery entry Explore. Student Resources groups Student Guides, Documents, Directories, Academic Calendar and Campus Map. About Geary and Contribute currently sit in Miscellaneous. Mobile navigation collapses. The footer uses canvas, a subtle top border and `py-8`, with current-year Geary copyright on the left and [Terms of Service](/terms) and [Privacy Policy](/privacy) aligned to the right where space allows. On narrow screens the row can wrap.
- **Search.** Show up to eight ranked page and article results across hero and header. Arrow keys move selection and Enter opens it. Enter without a hero selection opens the filtered Student Guides page. If the index fails, offer category links. Show a clear message for zero matches.
- **Category and article cards.** Use an anchor for the whole card, a surface and subtle border, `rounded-xl`, `p-5`, and restrained color feedback. Category cards lead to `/guides?category=…`, with a 40px rounded crimson-wash icon block, bold title and right-aligned crimson arrow. Article cards lead to `/guides/…`, with a semibold title and a two-line muted preview. On hover, accent the border and title, and deepen the category arrow accent. The MVP article cards also used a right-aligned crimson arrow that nudged on hover. Current article cards use the title as the destination cue. Any arrow feedback follows the global motion rule.
- **Breadcrumbs.** Use a wrapping `nav` named “Breadcrumb,” small secondary text and a compact gap. Use crimson plus underline on link hover, hide the muted separator from assistive tech, and mark the current page with primary ink, medium weight and `aria-current="page"`.

### Admin management workspaces

Use a shared sticky workspace header aligned with the sidebar brand. Put the page title at the start and theme and account controls at the end. On narrow screens, open the same navigation from the header. Management lists use fluid width with consistent gutters.

Place search and creation actions in the first toolbar and filters or sorting beneath it. Keep tables scannable with understated headers, row dividers, links on records that have a detail view, and compact overflow actions. Keep destructive confirmation and review workflows intact. Let wide tables scroll within their own region. Show the visible record range and pagination below the table. Offer selection only when there is a supported bulk operation.

### Admin Overview

Put outstanding work and freshness before routine counts. Use a roughly two-to-one split at wide widths, with work, health and activity given room to scan. Keep secondary summaries compact and allow modules to stack on narrower screens. Link actionable counts to the corresponding management view and distinguish unavailable data from zero.

Resource Health covers Student Guides, Documents, directory collections, calendar events, and map locations. Freshness is verification recency against each resource's review interval. Averages exclude static and unverified resources, and those counts are reported separately. Confirmed outdated, expired, superseded, and disputed states stay separate from time-based review classes. Public pages show a last verified date, and a verifier name only when that date is recorded. They reserve notices for confirmed reliability problems or consequential pages without a recorded verification. Inventory counts describe each domain separately and have no combined total. Use retained audit entries, current contribution statuses and dated active events. Omit historical freshness, source-link health and search analytics without tracked data.

### Guide reading and sources

- **ToC.** Render only when there are at least two headings and leave no gap when omitted. Below 1024px, use native `details` inside a bordered, rounded card surface with `p-4 mb-6` and a touch-sized summary. On desktop, use the sticky “On this page” aside with a small uppercase secondary label and subtle vertical rule. Indent subsection links further than section links (`pl-6` and `pl-3`).
- **Rendered Markdown.** Use crimson semibold step markers and `space-y-2`. Use gold wash with gold border and ink for notices, or crimson wash with a crimson border for appropriate callouts. Keep the left border at 4px with rounded right corners and `px-4 py-3`. Use primary ink for crimson-wash callouts. Give table headers a subtle surface, wrapping text and balanced padding. Protect the notes-column measure and provide local overflow for wide three-column tables.
- **Source card.** When source metadata exists, show the card immediately after the article, with `mt-8 rounded-xl border p-4 sm:p-5` on a card surface. Render “Source” or “Sources” in small uppercase secondary text, followed by primary-ink labels or crimson links. Accept legacy single-source metadata and the current list. [Editorial citation rules](./WRITING_FRAMEWORK.md#5-sources-and-verification) govern what appears there.

## 5. Feature presentation

### Campus Map

Keep `/map` full-bleed and viewport-locked below the header, with a screen-reader H1 and no global footer. The map and floating search stay in view.

- **Desktop from 1024px.** Use a roughly 360px wide floating top-left search/results/locations stack. Show the selected building, count, optional college chips above the divider, close action, and floor accordions that scroll inside the card. Let points outside the panels receive map gestures. Keep zoom/reset reachable near the lower right. The current desktop legend sits at lower right and the attribution pill at lower left, where the MVP put the legend.
- **Below 1024px.** Use a pill search above the results and floating zoom/reset at the right. The draggable locations sheet starts at a peek without a selection, opens halfway for a selected building or match, and can snap to peek, half or expanded. Show housed-college chips above the scrollable list.
- **States and gestures.** Use canvas ground, subtle paths and building surfaces, structural outlines, crimson wash/outline for hover, and a crimson-solid selected fill with a gold outline at least 2px wide. The light rendering baseline uses `#F8F9FA`/`#F1F3F5` ground, `#DEE2E6` paths, `#E8F3EA` parks, and white resting buildings with strong borders. Token-backed states adapt across themes. Center search matches with an offset that clears the desktop overlay or mobile sheet. Keep pan and pinch scaling uniform and aspect-aware across portrait and widescreen.

### Academic Calendar

Keep search, category discovery and month navigation accessible in the [calendar workspace](/calendar). Current views are Month and Schedule. The MVP used a constrained `max-w-5xl` single-column view with scrollable filters, quick month pills and month-grouped cards. Preserve discoverability of All Events, Universal, Undergraduate, Graduate School, Laboratory High School, College of Law, College of Medicine, and Holiday.

Use readable category names and high-contrast dots with subtle, dark-aware tints. The OSR mapping uses blue for Undergraduate, orange for Graduate School, amber/gold for Laboratory High School, purple for College of Law, green for College of Medicine, crimson/red for Holiday, and neutral ink for All/University-Wide.

### Ask Geary and retired flows

Show conversation history, loading, numbered inline citations and a cited-source list. Provide short fallbacks for missing evidence, missing citations, and service failure. On mobile, selecting a source closes the panel. Keep the launcher clear of the footer when it comes into view.

The document request wizard is retired.

## 6. Validation

- Verify navigation, search recovery and reading across the supported widths. Check page overflow at all three test widths, stable core content before hydration, keyboard parity, focus, touch and reduced motion.
- Dark mode is complete only when the theme control, bootstrap and token migrations are in place. `TC-E2E-08` checks persistence, no flash, keyboard and reduced motion. `TC-A11Y-03` requires zero WCAG 2.1 AA violations on Home, Category, Article, Map and 404. Existing responsive overflow, search, ToC, map and focus requirements MUST pass in both themes.
- Verify that contextual links help with the current task and that a missing resource leaves the original task usable. See [testing procedures](./TESTING.md#35-dark-mode-verification) for the theme cases.
