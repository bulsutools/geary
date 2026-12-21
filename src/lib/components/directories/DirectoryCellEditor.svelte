<script lang="ts">
  import { cellText, type DirectoryColumn, type DirectoryCell } from '#lib/directory-columns';
  import type { DirectoryLink } from '#lib/directory-schema';
  let { column, value = $bindable() }: { column: DirectoryColumn; value?: DirectoryCell } = $props();
  const links = $derived(Array.isArray(value) ? value : []);
  const group = $derived(value && typeof value === 'object' && !Array.isArray(value) ? value : { kind: 'category' as const, value: '' });
  const field = 'w-full rounded-lg border border-border-strong bg-canvas-paper px-3 py-2 text-sm';
  function changeLink(index: number, patch: Partial<DirectoryLink>) {
    value = links.map((link, i) => i === index ? { ...link, ...patch } : link);
  }
</script>

{#if column.type === 'text'}
  <label class="grid gap-1 text-sm">{column.label}
    <textarea class={field} rows="2" value={cellText(value)} maxlength="2000" oninput={(e) => (value = e.currentTarget.value)}></textarea>
  </label>
{:else if column.type === 'checkbox'}
  <label class="flex gap-2 text-sm"><input type="checkbox" checked={value === true} onchange={(e) => (value = e.currentTarget.checked)} />{column.label}</label>
{:else if column.type === 'category-college'}
  <fieldset class="space-y-2">
    <legend class="text-sm font-semibold">{column.label}</legend>
    <label class="grid gap-1 text-xs">Group type
      <select class={field} value={group.kind} onchange={(e) => {
        value = e.currentTarget.value === 'college' ? { kind: 'college', name: '', abbr: '' } : { kind: 'category', value: '' };
      }}>
        <option value="category">Category</option><option value="college">College</option>
      </select>
    </label>
    {#if group.kind === 'college'}
      <label class="grid gap-1 text-xs">College name<input required class={field} value={group.name} oninput={(e) => (value = { ...group, name: e.currentTarget.value })} /></label>
      <label class="grid gap-1 text-xs">College abbreviation<input class={field} value={group.abbr} oninput={(e) => (value = { ...group, abbr: e.currentTarget.value })} /></label>
    {:else}
      <label class="grid gap-1 text-xs">Category<input class={field} value={group.value} oninput={(e) => (value = { ...group, value: e.currentTarget.value })} /></label>
    {/if}
  </fieldset>
{:else if column.type === 'links'}
  <fieldset class="space-y-2">
    <legend class="text-sm font-semibold">{column.label}</legend>
    {#each links as link, index (index)}
      <div class="grid gap-2 rounded-lg border border-border-subtle p-2 sm:grid-cols-3">
        <label class="text-xs">Type<select class={field} value={link.kind} onchange={(e) => changeLink(index, { kind: e.currentTarget.value as DirectoryLink['kind'] })}>
          <option value="facebook">Facebook</option><option value="website">Website</option><option value="email">Email</option><option value="phone">Phone</option><option value="other">Other</option>
        </select></label>
        <label class="text-xs">Accessible label<input class={field} value={link.label} oninput={(e) => changeLink(index, { label: e.currentTarget.value })} /></label>
        <label class="text-xs">
          {link.kind === 'email' ? 'Email address' : 'Address'}
          <input
            required
            type={link.kind === 'email' ? 'email' : 'text'}
            class={field}
            value={link.kind === 'email' ? link.url.replace(/^mailto:/i, '') : link.url}
            oninput={(e) => changeLink(index, { url: e.currentTarget.value })}
          />
        </label>
        <button type="button" class="justify-self-start text-xs text-brand-crimson" onclick={() => (value = links.filter((_, i) => i !== index))}>Remove link</button>
      </div>
    {/each}
    <button type="button" class="text-sm font-medium text-brand-crimson" onclick={() => (value = [...links, { url: '', label: '', kind: 'website' }])}>Add link</button>
  </fieldset>
{/if}
