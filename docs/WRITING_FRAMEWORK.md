# Geary article writing framework

## 1. Editorial goals and publishing workflow

Help students find the answer, understand it on the first read, and know what to do next. Write for the task at hand. Use the [design system](./DESIGN_SYSTEM.md) for how Geary presents and navigates the information.

**Rule levels.** MUST marks a requirement, SHOULD marks an expected default, and MAY marks an option. This standard covers Geary’s Student Guides.

- Use **Student Guides** for the public feature and editorial record, and **guide** when referring to a procedural format or approved UI wording.
- Prefer a one-word `category`. Use multiple short words when useful, such as `student-life`. Geary normalizes and lowercases the value and displays the label in Title Case. You MAY set `categoryIcon` using the [supported icon names](../src/data/categories.ts), including `admission`, `academics`, `document`, `scholarship`, `policy`, `organizations`, or `campus`.
- On any article edit, including links, sources, formatting or frontmatter, you MUST set `updatedDate` to the current date in `YYYY-MM-DD` format.
- You MUST use the repository’s `humanizer` skill when writing or editing an article. Review the final copy before publishing for stiff transitions, filler and robotic phrasing.

## 2. Content architecture

### Title and opening

Use a specific, recognizable title that matches the student's task. Examples include “How to Apply for a Transfer to BulSU,” “BulSU Enrollment Requirements and Procedures,” and “BulSU Scholarship Programs and Requirements.”

Start with the answer, requirement or first action. Add at most two opening sentences only when readers immediately need scope, a major prerequisite or a direct answer. Omit generic introductions, background history, a preview of sections, repetitions of the title or frontmatter summary, and redundant conclusions.

Long guides with several branches MAY open with a short summary that helps readers choose the path that applies to them. This is an exception to the two-sentence limit and the rule against section previews. Short guides do not use this exception.

### Procedural guides

Order the guide by what readers need to decide and do. Adapt or omit stages when they do not apply.

1. **Decide whether to proceed.** Put eligibility, coverage, windows, deadlines, disqualifiers, rules, fees and restrictions before the actions they govern. A scanning reader should be able to tell what applies and what could prevent them from proceeding.
2. **Prepare.** List required documents, forms and where to get them, accounts, portals or credentials, fees and accepted payment methods. Make mandatory, conditional and optional items distinct.
3. **Act.** Use numbered, chronological steps. Start each with a verb and cover one action. Name the office, portal or form that makes it executable. Briefly explain the purpose of a step when it is unclear. Include the next outcome when it matters. Split branches such as online and walk-in into labeled subsections. Add screenshots or links only when they materially help. Screenshots and other visuals MUST sit next to the step they explain.
4. **Follow up.** Cover useful processing times, selection criteria, follow-up, contacts and office locations, common mistakes and fixes, and alternative procedures. Put decision-critical conditions at the relevant earlier point. Put other caveats or supporting details beside the action they affect.

Use topic-specific headings such as “Eligibility and Grade Cutoffs,” “Documents to Prepare,” “Application Steps,” “How Qualifiers Are Selected” or “Processing Time and Contacts.” Generic framework labels like “Must-Know Information,” “Requirements and Prerequisites,” “How-To / Step-by-Step Process,” and “Additional Useful Information” do not belong in a published guide.

### Contextual resources

Use **Insert Geary resource** in the guide editor to add Geary resource cards as much as reasonably possible instead of plain hyperlinks whenever referencing another Geary page (guides, documents, directories, campus map locations, or academic calendar events). Reserve inline Markdown links for external destinations, or when a card would disrupt a tight table cell, list item, or inline sentence. Place each card directly in the relevant block and check the saved public guide. Keep the instruction useful if a linked resource becomes unavailable. The [design system’s contextual discovery rule](./DESIGN_SYSTEM.md#1-design-goals-and-information-architecture) applies to card placement and fallback.

### Frequently asked questions

Add an FAQ only for practical questions likely to come up that the article has not already answered. Give direct answers and point to an earlier section when useful.

## 3. Scannability and information density

### Headings and paragraphs

Provide one rendered H1 using the title metadata. Use H2 for primary sections, H3 for subsections and H4 only when genuinely necessary. You MUST keep heading levels consecutive for screen readers and outline navigation.

- Front-load the distinguishing topic so each heading makes sense out of order. Avoid generic, clever or referential labels and avoid echoing the first sentence.
- Use plain-language statements and start task headings with a verb. Reserve question headings for FAQs.
- Make headings read as a useful outline. Keep section prose understandable without the heading. For example, name the action in the first sentence instead of opening with “This requires…”.
- Keep related points together. Avoid unnecessary nesting, one-sentence sections and redundant headings.
- One to three short sentences per paragraph is an editorial default. Separate distinct ideas without breaking linked sentences into isolated one-liners. Assume students are reading on phones. Keep headings concise, lists shallow, tables compact and long workflows split into distinct steps.

### Reading efficiency and Symbol Grouping

Conciseness removes irrelevant information and extra words. Compression packs more detail into fewer words. Reading efficiency measures how much effort a student needs to understand and act. Give reading efficiency priority over word count.

**Avoid Symbol Grouping.** Excessive dates, times, numbers, ranges, codes, abbreviations, parentheses, brackets, slashes and dashes make students decode syntax before they can apply a rule. Split dense material into sentences, paragraphs, lists or tables. Move a qualification into its own statement instead of chaining parentheses. Preserve accurate dates, figures, codes and necessary exceptions. Use symbols when they clarify.

- **Scanning observations.** Readers may scan headings before reading a block (layer-cake), look for numerals, links or emphasis (spotted), skip repeated list openings (bypassing), or follow the top and left of unstructured text (F-pattern). Front-load headings and list items and add meaningful scan anchors. F-pattern scanning is an observation about reading behavior.
- **Explanatory foundations.** John Sweller’s Cognitive Load Theory explains why decoding clutter adds extraneous effort. Cognitive fluency helps explain why clear structure feels easier to use. Gestalt principles of perceptual organization explain grouping through alignment, hierarchy and spacing. Research on signaling (Schneider et al., 2017) supports cues that show how content is organized. Research on removing extraneous material (Noetel et al., 2021) supports cutting what readers do not need. Keep these explanations out of student articles.

Edit to the minimum sufficient length. Remove throat-clearing, repeated explanations, filler and unrelated background. Preserve anything needed to act, avoid a common mistake or identify an exception. Topic complexity determines length.

## 4. Language and formatting

### Tone and sentences

Write friendly, direct, professional English that is accessible to students who use English as an additional language. Avoid rare vocabulary, idioms, bureaucratic language, academic formality, clichés and unnecessary exclamation marks. State policies, fees, dates and procedures neutrally. Offer reassurance where the process is genuinely unfamiliar.

Lead with the point. Use “you” and one primary idea per sentence. You SHOULD use active voice by default. You MAY use passive voice when the actor is unknown or does not matter.

Add a sentence or a concrete example when it helps explain a term, condition or step that students could misread, especially if they use English as an additional language. For example, “Submit your application form to the Office of the University Registrar” gives a clear action and destination.

Use terms students search for, such as “shifting,” “dropping a subject,” and “TOR.” Keep official university, office, document and program names as written. Retain unfamiliar institutional terms where students will see them on a form or portal and explain them on first use. Expand abbreviations at first mention and again in any section students are likely to jump to directly. Use terms consistently.

### Choose a Markdown format

Use supported headings, paragraphs, lists, tables and blockquotes to clarify information. Do not rely on custom interactive widgets, graphical timelines or unsupported extensions. Built-in Geary resource cards are the scoped exception described under [contextual resources](#contextual-resources).

Every list SHOULD have a lead-in sentence, including lists under headings. Writers MUST NOT add nesting or split related content just to meet the paragraph or list defaults.

| Format | Use and constraints |
| --- | --- |
| Paragraph | Explain a concept or context whose parts need to stay together. Separate important restrictions into a short paragraph, list or purposeful blockquote. |
| Bullet list | Use for unordered requirements, options, facts or chronological events without numbered steps. Each item adds distinct information and MUST fit within two paragraphs. Use parallel phrasing and lead with the differentiating word. Move repeated wording into a heading or the lead-in sentence. Two to seven items is an editorial default. Divide longer lists into meaningful groups when practical. Do not use single-item lists. |
| Numbered list | Use only for steps, chronological or ranked items. Use parallel phrasing and divide long sequences into meaningful phases. |
| Table | Use for comparable fields such as event/date, fee/amount or program differences, or to disentangle branching rules. Put the defining label in the left column. Keep cells brief and consistent. Write “None” or “Not applicable” instead of leaving an empty cell or lone dash. Use prose or lists for explanations and procedures. |

You MUST use ordinary bullets instead of Markdown task lists in student articles. Do not use Markdown footnotes. Integrate necessary details where they help and omit extraneous ones.

### Emphasis and links

- Use bold for dealbreakers, critical deadlines or brief scan anchors where the detail is easy to miss. Avoid full bold paragraphs, routine terms and repeated mentions of an office or document. Bold an email address only when sending that email is a required or time-critical action.
- Use digits for figures such as counts, deadlines, dates and fees (`3`, `15 days`, `₱50`). Use italics sparingly for document titles, brief parenthetical notes or clarification. Inline code is for technical literals, commands, paths and exact input such as a portal code. Do not use code styling for emails, UI labels, nouns or general emphasis.
- Reserve blockquotes for brief official excerpts or standout rules. A restriction MUST appear before or beside the action it affects. Bold and blockquotes never replace that placement. Use capitals for official acronyms such as TOR or BOR. Never underline non-link text. Prefer plain text when emphasis adds little.
- Prefer **Insert Geary resource** cards over plain hyperlinks when pointing to another Geary resource (see [contextual resources](#contextual-resources)). For external destinations, link to the specific official page, form, post or document when it helps students act or verify information. Use descriptive text and a verified direct URL. Avoid links on peripheral mentions because skimming readers treat links as signs of importance. Follow the [attribution rules](#attribution) for source links. Avoid raw URLs and generic link text such as “here” or “this.” Place portal and form links under a relevant task heading, such as “Apply online.” “BulSU Online Application Portal” and “UAO Freshman Admission announcement on Facebook” identify useful destinations.

## 5. Sources and verification

### Authority and recency

Accuracy takes priority over brevity. Many offices post current changes to Facebook before updating their sites. Use official PDFs, verified official Facebook posts and university websites in the following order of authority and recency.

1. Recent BulSU PDFs and Board of Regents (BOR) resolutions, such as Citizen’s Charter 2026, updated admission guidelines and official memos.
2. Latest verified official Facebook announcements, including from the University Admissions Office, Registrar, OSAS, colleges, BulSU SG and LSCs. Meta AI MAY help find them. Verify the underlying announcement.
3. Official BulSU websites and portals, including `bulsu.edu.ph`.
4. Direct statements from authorized university personnel.
5. **2016 Undergraduate Student Manual (BOR Res. No. 85, S. 2016).** Fallback for standing statutory rules, such as grading, residency, graduation, student rights or disciplinary classifications, that newer sources in levels 1–3 have not superseded. Never use it for current procedures, fees, deadlines or schedules. Omit it from `sources` when newer official material fully covers the topic.

When a newer official PDF or Facebook announcement changes an older source, use the current rule and state the effective date or academic year.

### Verification and conflicting details

- You MUST verify dates, deadlines, fees, requirements and procedures. Preserve qualifications and exceptions. Distinguish confirmed facts from assumptions and unofficial practices. Never fabricate policy, office details, contacts, URLs or steps.
- When using a Meta AI summary, check the original post date and wording whenever possible. Confirm the semester or academic year and look for caveats and follow-up notices. Check a PDF’s revision or academic year and explicitly flag contradictions and missing appendices.
- Resolve mutually exclusive official details and URLs with the developer before asking students to act. If both dates legitimately apply to distinct contexts, explain when each applies. Clearly identify official information that is incomplete, unverified, or not yet announced.

### Attribution

Keep prose citations brief. Include a verified inline source link only when it helps students act or verify information. Repeated document titles, memo or resolution numbers, page numbers and Facebook dates belong in attribution, where necessary.

Put each consulted source used in the article in a separate frontmatter `sources` entry with a recognizable `label` and optional verified `url`. Cite the underlying official material and include the date or academic year when available. Omit the URL for an offline PDF or unavailable post link and give the exact document or official page name and post date where applicable. Omit the list when no external sources were used. Legacy single-source metadata is supported. The [source card](./DESIGN_SYSTEM.md#guide-reading-and-sources) renders the list at the end.

Examples include the BulSU Freshman Undergraduate Admissions Policy (*Updated Guidelines BulSU Freshmen 2027–2028*, Student Policy Development Office, PDF), the BulSU University Admissions Office’s Facebook application-schedule announcement (Nov 2026), and the Office of the University Registrar’s official page.

## 6. Publication checklist

Before publishing a high-stakes guide about admission, enrollment, scholarships, deadlines or fees, writers SHOULD ask students to answer task questions using only the guide. Start with 3 to 5 students as an editorial default. Revise any guidance they miss or misunderstand.

Use these checks before publishing.

- [ ] The opening and heading outline help students recognize what applies. The heading outline and chronological steps let students find what to prepare, what to do and what happens next. Conditions, alternate paths and dealbreakers appear where needed.
- [ ] The page works when skimmed on a phone. Headings, paragraph length, lists, tables and emphasis guide scanning without dense symbol clusters or redundant text.
- [ ] Claims are current and verified or clearly qualified. Check PDF revisions and announcements, resolve conflicting claims, confirm internal Geary references use resource cards where reasonable, check every hyperlink and confirm the Sources card credits the official material consulted.
- [ ] For a high-stakes guide, ask students to answer task questions using only the guide and revise anything they miss or misunderstand.
- [ ] Review the final copy with `humanizer` and confirm `updatedDate`. Can a student immediately find what they need, understand it on the first read and know what to do next? If not, sharpen the content before publishing.
