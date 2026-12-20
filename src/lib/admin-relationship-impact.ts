import { goto } from '$app/navigation';
import { relationshipEditor, type ResourceRef } from '#lib/cross-feature';

export async function confirmResourceRemoval(ref: ResourceRef) {
  try {
    const response = await fetch('/admin/integrations/impact?' + new URLSearchParams(ref));
    if (!response.ok) throw new Error();
    const { name, affected }: { name: string; affected: { name: string; domain: string; kind: string }[] } = await response.json();
    if (!affected.length) return window.confirm(`Permanently delete "${name}"? No incoming references were found.`);
    const first = affected.slice(0, 5).map((entry) => `• ${entry.name} (${entry.domain})`).join('\n');
    if (window.confirm(`"${name}" has ${affected.length} incoming references. Resolve them before deleting this resource.\n\n${first}\n\nOpen the impact summary?`)) {
      await goto(relationshipEditor(ref));
    }
  } catch {
    window.alert('Geary could not check incoming references. Try again before deleting this resource.');
  }
  return false;
}


export async function confirmApplicabilityChange(ref: ResourceRef) {
  try {
    const response = await fetch('/admin/integrations/impact?' + new URLSearchParams({ ...ref, change: 'applicability' }));
    if (!response.ok) throw new Error();
    const { name, affected }: { name: string; affected: { name: string; domain: string }[] } = await response.json();
    if (!affected.length) return true;
    const names = [...new Set(affected.map((entry) => entry.name))].slice(0, 5).join(', ');
    return window.confirm(`Changing "${name}" can affect ${affected.length} reference(s), including ${names}. Continue and review any newly flagged references in Integration?`);
  } catch {
    window.alert('Geary could not check affected references. Try again before changing applicability.');
    return false;
  }
}
