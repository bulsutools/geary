import type { Snippet } from 'svelte';

export const workspaceHeaderActions = Symbol('workspaceHeaderActions');
export interface WorkspaceHeaderOptions {
  title?: string;
  backHref?: string;
}
export type RegisterWorkspaceActions = (
  actions?: Snippet,
  trailingActions?: Snippet,
  options?: WorkspaceHeaderOptions,
) => () => void;
