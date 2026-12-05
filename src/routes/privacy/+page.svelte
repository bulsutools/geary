<script lang="ts">
  import type { PageProps } from './$types';
  import Breadcrumbs from '#lib/components/Breadcrumbs.svelte';
  import SeoHead from '#lib/components/SeoHead.svelte';

  const { data }: PageProps = $props();

  const canonicalUrl = $derived(new URL('/privacy', data.siteOrigin).href);
  const ogImageUrl = $derived(new URL('/og-image.png', data.siteOrigin).href);
</script>

<SeoHead
  title="Privacy Policy - Geary"
  description="Learn how Geary handles search, analytics, and other data."
  {canonicalUrl}
  {ogImageUrl}
/>

<div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
  <div class="mb-8 border-b border-border-subtle pb-6 max-w-[65ch]">
    <Breadcrumbs
      items={[
        { label: 'Home', href: '/' },
        { label: 'Privacy Policy' },
      ]}
    />

    <h1 class="font-heading text-[1.75rem] sm:text-[2.25rem] font-bold leading-[1.2] tracking-[-0.02em] text-ink-primary">
      Privacy Policy
    </h1>

    <p class="mt-4 text-xs font-medium text-ink-secondary">
      Last updated: December 5, 2026
    </p>
  </div>

  <article class="geary-prose">
    <h2>1. Overview</h2>
    <p>
      Geary is a student-managed information portal with no user accounts or database storage. You do not need an account to read any article, and we design the site to collect as little data as technically possible.
    </p>

    <h2>2. Information We Do Not Collect</h2>
    <p>
      Geary does not require personal information to browse the site. Specifically:
    </p>
    <ul>
      <li>No user accounts, logins, or student number inputs.</li>
      <li>No Geary-operated comment sections or submission databases.</li>
      <li>No Geary-set advertising trackers, behavioral profiling, or tracking cookies.</li>
    </ul>
    <p>
      On the optional Contribute page, Geary embeds a third-party Google Form with email collection and sign-in limits turned off. Loading that <code>docs.google.com</code> form connects your browser directly to Google under Google's own privacy policy. Any contributor credit name or follow-up contact you voluntarily enter is reviewed solely by Geary maintainers to attribute credit or ask clarification questions, and is never sold or shared for marketing.
    </p>

    <h2>3. Client-Side Search, Campus Map, Daily Rotation &amp; Ask Geary</h2>
    <p>
      When you use the search bar, your browser downloads a JSON search index containing article titles, headings, and summaries. Filtering and ranking run locally inside your browser. Search terms included in a page URL may be sent to Umami as part of a pageview.
    </p>
    <p>
      The interactive Campus Map page and the Home page's daily rotating article spotlight also run locally in your browser using bundled data and your device's local calendar date. Geary never requests GPS or browser geolocation permissions.
    </p>
    <p>
      When you use the Ask Geary chat widget, your browser first retrieves relevant article passages locally from a JSON ask corpus (<code>/ask-index.json</code>), so your question is not sent anywhere at that stage. When you submit a question, a request goes to Geary's <code>/api/ask</code> endpoint, which forwards the question and matched public article excerpts to Cloudflare Workers AI to generate a cited answer. That endpoint stores nothing, sets no cookies, and keeps no logs of your question.
    </p>

    <h2>4. Analytics</h2>
    <p>
      Geary uses Umami Cloud to understand site traffic and improve the site. Umami records pageviews, page URLs and titles, referring pages, browser and device details, screen size, language, and approximate location. Page URLs can include search terms or other information in query parameters. Umami's tracker does not use cookies.
    </p>
    <p>
      Your browser connects to Umami to load its script and send analytics. Umami processes IP addresses to derive approximate location and generate an anonymous session identifier, but does not store IP addresses as fields in standard analytics records. Umami or its infrastructure providers may retain IP addresses in operational or security logs. See <a href="https://umami.is/privacy">Umami's Privacy Policy</a> and <a href="https://docs.umami.is/docs/metric-definitions">metric definitions</a> for more information.
    </p>

    <h2>5. Hosting &amp; Standard Server Logs</h2>
    <p>
      Like any website on the internet, the hosting provider serving Geary’s pages may automatically record standard HTTP request logs (such as IP address, browser user-agent, requested path, and timestamp) to maintain uptime, prevent abuse, and serve pages securely. Geary does not use these logs to identify individual students.
    </p>

    <h2>6. External Links</h2>
    <p>
      Articles frequently reference or link to official BulSU portals, university and student council Facebook pages, Google Forms, and external resources. Once you leave Geary, those third-party platforms operate under their own privacy practices and terms.
    </p>

    <h2>7. Updates to This Policy</h2>
    <p>
      We will update this Privacy Policy when Geary's data practices change.
    </p>
  </article>
</div>
