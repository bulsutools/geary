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
      Last updated: December 24, 2026
    </p>
  </div>

  <article class="geary-prose">
    <h2>1. Overview</h2>
    <p>
      Geary is a student-managed information portal. You do not need an account to read student guides or submit a contribution. Geary stores public content and contributions in its database, and dashboard accounts are available to authorized team members.
    </p>

    <h2>2. Information We Do Not Collect</h2>
    <p>
      Geary does not require personal information to browse the site. Specifically:
    </p>
    <ul>
      <li>No reader account, login, or student number is required.</li>
      <li>No Geary-set advertising trackers, behavioral profiling, or tracking cookies.</li>
    </ul>
    <p>
      The optional Contribute form stores the type, message, any link, and the name and email you choose to provide. Geary maintainers can review and delete submissions. Submissions remain until a maintainer deletes them. Geary uses Cloudflare Turnstile to help prevent spam, so your browser connects to Cloudflare for verification. See <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare's privacy policy</a>. Optional contact details may be used to follow up and are not sold or shared for marketing.
    </p>

    <h2>3. Client-Side Search, Campus Map, Daily Rotation &amp; Ask Geary</h2>
    <p>
      When you use the search bar, your browser downloads a JSON search index containing student guide titles, headings, and summaries. Filtering and ranking run locally inside your browser. Search terms included in a page URL may be sent to Umami as part of a pageview.
    </p>
    <p>
      The interactive Campus Map page and the Home page's daily rotating student guide spotlight also run locally in your browser using bundled data and your device's local calendar date. Geary never requests GPS or browser geolocation permissions.
    </p>
    <p>
      When you use the Ask Geary chat widget, your browser first retrieves relevant student guide passages locally from a JSON ask corpus (<code>/ask-index.json</code>), so your question is not sent anywhere at that stage. When you submit a question, a request goes to Geary's <code>/api/ask</code> endpoint, which forwards the question and matched public student guide excerpts to Cloudflare Workers AI to generate a cited answer. That endpoint stores nothing, sets no cookies, and keeps no logs of your question.
    </p>

    <h2>4. Analytics</h2>
    <p>
      Geary uses Umami Cloud to understand site traffic and improve the site. Umami records pageviews, page URLs and titles, referring pages, browser and device details, screen size, language, and approximate location. Page URLs can include search terms or other information in query parameters. Umami's tracker does not use cookies.
    </p>
    <p>
      Your browser connects to Umami to load its script and send analytics. Umami processes IP addresses to derive approximate location and generate an anonymous session identifier, but does not store IP addresses as fields in standard analytics records. Umami or its infrastructure providers may retain IP addresses in operational or security logs. See <a href="https://umami.is/privacy">Umami's Privacy Policy</a> and <a href="https://docs.umami.is/docs/metric-definitions">metric definitions</a> for more information.
    </p>

    <h2>5. Hosting, Logs &amp; Authorized Team Accounts</h2>
    <p>
      Like any website on the internet, the hosting provider serving Geary’s pages may automatically record standard HTTP request logs (such as IP address, browser user-agent, requested path, and timestamp) to maintain uptime, prevent abuse, and serve pages securely. Geary enables query-string redaction in its Cloudflare Workers observability configuration so search parameters are excluded from Worker logs, and uses transient in-memory IP tracking only for burst rate limiting.
    </p>
    <p>
      Authorized maintainers and editors use separate dashboard accounts storing only account identifiers needed for authentication, role-based access control, and audit logs of content changes (<code>admin_users</code>, <code>editor_users</code>, <code>editor_invites</code>, and <code>admin_audit_logs</code>). Dashboard sessions use a signed, <code>HttpOnly</code>, <code>SameSite=Lax</code> cookie that expires after 7 days (marked <code>Secure</code> over HTTPS).
    </p>

    <h2>6. Data Retention &amp; Your Privacy Rights</h2>
    <p>
      Geary retains personal information only for the period needed for its operational purpose under the following retention schedule:
    </p>
    <ul>
      <li><strong>Resolved contributions:</strong> 90 days</li>
      <li><strong>Administrative audit logs:</strong> 12 months</li>
      <li><strong>Expired editor invitations:</strong> 30 days after expiration</li>
      <li><strong>Former editor account information:</strong> 30 days after closure, subject to justified exceptions</li>
      <li><strong>Active administrator and editor accounts:</strong> duration of authorization</li>
      <li><strong>Rate-limiting IP information:</strong> until the applicable rate-limiting window expires</li>
      <li><strong>Ask Geary prompts:</strong> no application-side retention by default</li>
      <li><strong>Observability logs:</strong> shortest practical provider-supported period</li>
      <li><strong>Backups:</strong> applicable recovery retention period</li>
    </ul>
    <p>
      Under the Philippine Data Privacy Act of 2012 (RA 10173), if you have voluntarily submitted personal information through Geary (such as your name or email in a contribution, or an editor account), you may request access to, correction of, or deletion of that information. You may also lodge a complaint with the National Privacy Commission (NPC) if you believe your data privacy rights have been violated. Contact the Geary privacy contact at <a href="mailto:geary.contact@gmail.com">geary.contact@gmail.com</a>.
    </p>

    <h2>7. External Links</h2>
    <p>
      Student guides frequently reference or link to official BulSU portals, university and student council Facebook pages, Google Forms, and external resources. Once you leave Geary, those third-party platforms operate under their own privacy practices and terms.
    </p>

    <h2>8. Updates to This Policy</h2>
    <p>
      We will update this Privacy Policy when Geary's data practices change.
    </p>
  </article>
</div>
