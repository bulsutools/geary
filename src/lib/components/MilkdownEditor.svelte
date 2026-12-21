<script lang="ts">
  import { Dialog } from 'bits-ui';
  import AdminResourcePicker from '#lib/components/AdminResourcePicker.svelte';
  import { domainLabels, type Domain, type GearyResource } from '#lib/geary-resources';
  import { parseGuideCardBlock, type GuideCardBlock } from '#lib/guide-card-blocks';
  import { guideCardMarkdown, guideCardNode } from '#lib/guide-card-node';
  import { contextualTarget, type GuideCardPreview } from '#lib/resource-links';
  import GuideEditorCard from './GuideEditorCard.svelte';
  import { EditorStatus, serializerCtx } from '@milkdown/kit/core';
  import { mount, onMount, unmount } from 'svelte';
  import { Editor, defaultValueCtx, editorViewCtx, editorViewOptionsCtx, rootCtx } from '@milkdown/kit/core';
  import { clipboard } from '@milkdown/kit/plugin/clipboard';
  import { history, redoCommand, undoCommand } from '@milkdown/kit/plugin/history';
  import { listener, listenerCtx } from '@milkdown/kit/plugin/listener';
  import {
    commonmark,
    toggleBulletListCommand,
    toggleEmphasisCommand,
    toggleLinkCommand,
    toggleOrderedListCommand,
    toggleStrongCommand,
    wrapInBlockquoteCommand,
    wrapInHeadingCommand,
  } from '@milkdown/kit/preset/commonmark';
  import {
    addColAfterCommand,
    addColBeforeCommand,
    addRowAfterCommand,
    addRowBeforeCommand,
    gfm,
    insertTableCommand,
  } from '@milkdown/kit/preset/gfm';
  import { deleteColumn, deleteRow, deleteTable, isInTable } from '@milkdown/kit/prose/tables';
  import { $view as nodeView, callCommand } from '@milkdown/kit/utils';
  import { Selection } from '@milkdown/kit/prose/state';


  interface Props {
    value: string;
    resources: GearyResource[];
    ownerId?: string;
    onReady: (markdown: string) => void;
    onChange: (markdown: string) => void;
  }

  const { value, onChange, onReady, resources, ownerId }: Props = $props();
  let resourceDialog = $state(false);
  let domain = $state<Domain>('document');
  let resourceId = $state('');
  let resourceLabel = $state('');
  let query = $state('');
  let matches = $state<GearyResource[]>([]);
  let selected = $state<GearyResource>();
  let loading = $state(false);
  let failed = $state(false);
  const addedResources = new Map<string, GearyResource>();
  const destinations = $derived(selected && !matches.some((item) => item.id === selected?.id) ? [selected, ...matches] : matches);

  $effect(() => {
    if (!resourceDialog) return;
    const params = new URLSearchParams({ domain, q: query, exclude: ownerId ?? '' });
    const controller = new AbortController();
    loading = true;
    failed = false;
    const timer = setTimeout(async () => {
      try {
        const response = await fetch('/admin/guide-resources?' + params, { signal: controller.signal });
        if (!response.ok) throw new Error('Resource search failed');
        const results: GearyResource[] = await response.json();
        if (!controller.signal.aborted) matches = results;
      } catch {
        if (!controller.signal.aborted) {
          failed = true;
          matches = [];
        }
      } finally {
        if (!controller.signal.aborted) loading = false;
      }
    }, query ? 175 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  });

  function resetDestination() {
    resourceId = '';
    query = '';
    matches = [];
    selected = undefined;
  }

  function openResources() {
    domain = 'document';
    resetDestination();
    resourceLabel = '';
    resourceDialog = true;
  }

  function previewCard(block: GuideCardBlock | undefined): GuideCardPreview | undefined {
    if (!block) return;
    const ref = contextualTarget(block.href);
    const target = ref && (addedResources.get(ref.domain + ':' + ref.id) ??
      resources.find((item) => item.domain === ref.domain && item.id === ref.id));
    if (!ref) return;
    const available = target?.available && (!ref.section || target.sections.includes(ref.section));
    return {
      action: { href: available ? target.href + (ref.section ? '#' + encodeURIComponent(ref.section) : '') : '',
        label: block.label ?? target?.title ?? block.href, destination: ref.domain },
      detail: target?.domain === 'calendar' ? target.detail : undefined,
    };
  }

  const cardView = nodeView(guideCardNode, (ctx) => (node, view, getPos) => {
    const dom = document.createElement('div');
    dom.dataset.gearyCard = '';
    dom.contentEditable = 'false';
    const component = mount(GuideEditorCard, {
      target: dom,
      props: {
        card: previewCard(parseGuideCardBlock(node.attrs.value)),
        onRemove: () => {
          const position = getPos();
          if (position === undefined) return;
          view.dispatch(view.state.tr.delete(position, position + node.nodeSize));
          onChange(ctx.get(serializerCtx)(view.state.doc));
          view.focus();
        },
      },
    });
    return {
      dom,
      stopEvent: (event) => event.type === 'click' || event.type === 'mousedown' && event.target instanceof Element && Boolean(event.target.closest('button, a')),
      ignoreMutation: () => true,
      destroy: () => { void unmount(component); },
    };
  });

  function insertResource() {
    if (editor?.status !== EditorStatus.Created || !selected) return;
    addedResources.set(selected.domain + ':' + selected.id, selected);
    const block: GuideCardBlock = { href: selected.href, ...(resourceLabel.trim() ? { label: resourceLabel.trim() } : {}) };
    editor.action((ctx) => {
      const view = ctx.get(editorViewCtx);
      const { state } = view;
      const cursor = state.selection.$from;
      const position = cursor.depth ? cursor.after(1) : cursor.pos;
      const card = state.schema.nodes.geary_card!.create({ value: JSON.stringify(block) });
      const tr = state.tr.insert(position, card);
      const after = position + card.nodeSize;
      if (after === tr.doc.content.size) tr.insert(after, state.schema.nodes.paragraph!.create());
      tr.setSelection(Selection.near(tr.doc.resolve(after), 1));
      view.dispatch(tr);
      onChange(ctx.get(serializerCtx)(view.state.doc));
    });
    resourceDialog = false;
  }

  let mountEl = $state<HTMLDivElement | null>(null);
  let editor = $state<Editor | null>(null);
  let inTable = $state(false);

  onMount(() => {
    if (!mountEl) return;
    let disposed = false;
    let instance: Editor | null = null;

    Editor.make()
      .config((ctx) => {
        ctx.set(rootCtx, mountEl);
        ctx.set(defaultValueCtx, value);
        ctx.update(editorViewOptionsCtx, (prev) => ({
          ...prev,
          attributes: {
            class: 'geary-prose min-h-[55vh] outline-none',
            'aria-label': 'Article content editor',
          },
        }));
        const syncTableState = (targetCtx: { get: typeof ctx.get }) => {
          try {
            inTable = isInTable(targetCtx.get(editorViewCtx).state);
          } catch {
            inTable = false;
          }
        };
        ctx.get(listenerCtx)
          .markdownUpdated((_, markdown) => {
            onChange(markdown);
          })
          .selectionUpdated((ctx) => syncTableState(ctx))
          .updated((ctx) => syncTableState(ctx));
      })
      .use(commonmark)
      .use(gfm)
      .use(guideCardMarkdown)
      .use(guideCardNode)
      .use(cardView)
      .use(clipboard)
      .use(history)
      .use(listener)
      .create()
      .then((created) => {
        if (disposed) {
          void created.destroy();
          return;
        }
        instance = created;
        created.action((ctx) => onReady(ctx.get(serializerCtx)(ctx.get(editorViewCtx).state.doc)));
        editor = created;
      });

    return () => {
      disposed = true;
      editor = null;
      if (instance) void instance.destroy();
    };
  });

  function run<K extends Parameters<typeof callCommand>[0]>(commandKey: K, payload?: unknown) {
    if (!editor) return;
    editor.action(callCommand(commandKey, payload as never));
  }

  function runTableOp(op: typeof deleteRow) {
    if (!editor) return;
    editor.action((ctx) => {
      const view = ctx.get(editorViewCtx);
      op(view.state, view.dispatch);
      inTable = isInTable(view.state);
      view.focus();
    });
  }

  function promptLink() {
    const href = window.prompt('Enter URL (https://...)');
    if (href) run(toggleLinkCommand.key, { href });
  }
</script>

<div class="flex min-h-0 flex-1 flex-col rounded-xl border border-border-subtle bg-surface-card">
  <div
    role="toolbar"
    aria-label="Formatting toolbar"
    class="flex shrink-0 flex-wrap items-center gap-1 rounded-t-xl border-b border-border-subtle bg-canvas-paper px-3 py-2"
  >
    <button type="button" onclick={() => run(wrapInHeadingCommand.key, 2)} aria-label="Heading 2" title="Heading 2" class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-xs font-bold text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" class="h-4 w-4">
        <path stroke-linecap="round" stroke-linejoin="round" d="M3.5 5v10M10.5 5v10M3.5 10h7M13.5 8.5a2 2 0 1 1 3.4 1.4L13.5 15h3.5" />
      </svg>
    </button>
    <button type="button" onclick={() => run(wrapInHeadingCommand.key, 3)} aria-label="Heading 3" title="Heading 3" class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-xs font-bold text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" class="h-4 w-4">
        <path stroke-linecap="round" stroke-linejoin="round" d="M3.5 5v10M10.5 5v10M3.5 10h7M13.5 7.5h3l-1.5 2.5a1.75 1.75 0 1 1-1.5 2.75" />
      </svg>
    </button>
    <span aria-hidden="true" class="mx-1 h-4 w-px bg-border-subtle"></span>
    <button type="button" onclick={() => run(toggleStrongCommand.key)} aria-label="Bold" title="Bold" class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4">
        <path stroke-linecap="round" stroke-linejoin="round" d="M6 4h5a3 3 0 0 1 0 6H6V4Zm0 6h5.5a3 3 0 0 1 0 6H6v-6Z" />
      </svg>
    </button>
    <button type="button" onclick={() => run(toggleEmphasisCommand.key)} aria-label="Italic" title="Italic" class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" class="h-4 w-4">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12.5 4h-4M11.5 16h-4M11 4l-2 12" />
      </svg>
    </button>
    <button type="button" onclick={promptLink} aria-label="Insert link" title="Insert link" class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" class="h-4 w-4">
        <path stroke-linecap="round" stroke-linejoin="round" d="M8.5 11.5a3.5 3.5 0 0 0 5 0l2-2a3.5 3.5 0 0 0-5-5l-1 1M11.5 8.5a3.5 3.5 0 0 0-5 0l-2 2a3.5 3.5 0 0 0 5 5l1-1" />
      </svg>
    </button>
    <span aria-hidden="true" class="mx-1 h-4 w-px bg-border-subtle"></span>
    <Dialog.Root bind:open={resourceDialog}>
      <Dialog.Trigger type="button" disabled={!editor} onclick={openResources} class="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold text-ink-secondary hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson disabled:opacity-50">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M12 9v6m-3-3h6" />
        </svg>
        Insert Geary resource
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay class="resource-dialog-overlay fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content class="resource-dialog-panel fixed left-1/2 top-1/2 z-50 grid max-h-[85dvh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-3 overflow-y-auto rounded-xl border border-border-subtle bg-surface-card p-5 shadow-xl" onCloseAutoFocus={(event) => {
          event.preventDefault();
          editor?.action((ctx) => ctx.get(editorViewCtx).focus());
        }}>
          <Dialog.Title class="font-heading text-lg font-bold">Insert Geary resource</Dialog.Title>
          <Dialog.Description class="text-sm text-ink-secondary">Choose a Geary resource. The card will appear below the current block.</Dialog.Description>
          <label class="grid gap-1 text-sm">Resource type
            <select class="rounded-lg border border-border-strong bg-canvas-paper px-3 py-2" bind:value={domain} onchange={resetDestination}>
              {#each Object.entries(domainLabels) as [value, name] (value)}<option {value}>{name}</option>{/each}
            </select>
          </label>
          {#key domain}
            <AdminResourcePicker resources={destinations} {domain} value={resourceId} {loading} {failed}
              onQuery={(value) => { if (query !== value) matches = []; query = value; }}
              onSelect={(id) => { resourceId = id; selected = destinations.find((item) => item.id === id); }}
            />
          {/key}
          <label class="grid gap-1 text-sm">Card title (optional)
            <input class="rounded-lg border border-border-strong bg-canvas-paper px-3 py-2" bind:value={resourceLabel} placeholder={selected?.title} />
          </label>
          <div class="flex flex-wrap justify-end gap-2">
            <Dialog.Close type="button" class="rounded-lg border border-border-subtle px-3 py-2 text-sm">Cancel</Dialog.Close>
            <button type="button" disabled={!selected} onclick={insertResource} class="rounded-lg bg-brand-crimson-solid px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Insert card</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    <button type="button" onclick={() => run(toggleBulletListCommand.key)} aria-label="Bullet list" title="Bullet list" class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" class="h-4 w-4">
        <path stroke-linecap="round" stroke-linejoin="round" d="M8 6h8M8 10h8M8 14h8M4.5 6h.01M4.5 10h.01M4.5 14h.01" />
      </svg>
    </button>
    <button type="button" onclick={() => run(toggleOrderedListCommand.key)} aria-label="Numbered list" title="Numbered list" class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" class="h-4 w-4">
        <path stroke-linecap="round" stroke-linejoin="round" d="M9 6h7M9 10h7M9 14h7M4 5.5l1-.5v3M4 11.5a1 1 0 1 1 2 .5c0 .75-2 1.25-2 2h2" />
      </svg>
    </button>
    <button type="button" onclick={() => run(wrapInBlockquoteCommand.key)} aria-label="Blockquote" title="Blockquote" class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" class="h-4 w-4">
        <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 6.5h4v4h-2a2 2 0 0 0-2 2v1h4v-3M11.5 6.5h4v4h-2a2 2 0 0 0-2 2v1h4v-3" />
      </svg>
    </button>
    <button type="button" onclick={() => run(insertTableCommand.key, { row: 3, col: 3 })} aria-label="Insert table" title="Insert table" class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" class="h-4 w-4">
        <rect x="3" y="4" width="14" height="12" rx="1.5" />
        <path d="M3 8.5h14M3 12.5h14M8.5 8.5V16M12.5 8.5V16" />
      </svg>
    </button>
    <span aria-hidden="true" class="mx-1 h-4 w-px bg-border-subtle"></span>
    <button type="button" onclick={() => run(undoCommand.key)} aria-label="Undo" title="Undo" class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" class="h-4 w-4">
        <path stroke-linecap="round" stroke-linejoin="round" d="M7.5 6 4 9.5 7.5 13M4 9.5h8a4 4 0 0 1 0 8h-1" />
      </svg>
    </button>
    <button type="button" onclick={() => run(redoCommand.key)} aria-label="Redo" title="Redo" class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" class="h-4 w-4">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12.5 6 16 9.5 12.5 13M16 9.5H8a4 4 0 0 0 0 8h1" />
      </svg>
    </button>
  </div>

  {#if inTable}
    <div
      role="toolbar"
      aria-label="Table controls"
      class="flex shrink-0 flex-wrap items-center gap-1 border-b border-border-subtle bg-surface-subtle/60 px-3 py-1.5 text-xs"
    >
      <span class="mr-1 font-semibold uppercase tracking-wider text-ink-muted">Table:</span>
      <button type="button" onclick={() => run(addRowBeforeCommand.key)} class="cursor-pointer rounded px-2 py-1 font-medium text-ink-secondary hover:bg-surface-card hover:text-ink-primary">
        + Row above
      </button>
      <button type="button" onclick={() => run(addRowAfterCommand.key)} class="cursor-pointer rounded px-2 py-1 font-medium text-ink-secondary hover:bg-surface-card hover:text-ink-primary">
        + Row below
      </button>
      <button type="button" onclick={() => runTableOp(deleteRow)} class="cursor-pointer rounded px-2 py-1 font-medium text-brand-crimson hover:bg-brand-crimson-wash">
        − Row
      </button>
      <span aria-hidden="true" class="mx-1 h-4 w-px bg-border-subtle"></span>
      <button type="button" onclick={() => run(addColBeforeCommand.key)} class="cursor-pointer rounded px-2 py-1 font-medium text-ink-secondary hover:bg-surface-card hover:text-ink-primary">
        + Col left
      </button>
      <button type="button" onclick={() => run(addColAfterCommand.key)} class="cursor-pointer rounded px-2 py-1 font-medium text-ink-secondary hover:bg-surface-card hover:text-ink-primary">
        + Col right
      </button>
      <button type="button" onclick={() => runTableOp(deleteColumn)} class="cursor-pointer rounded px-2 py-1 font-medium text-brand-crimson hover:bg-brand-crimson-wash">
        − Col
      </button>
      <span aria-hidden="true" class="mx-1 h-4 w-px bg-border-subtle"></span>
      <button type="button" onclick={() => runTableOp(deleteTable)} class="cursor-pointer rounded px-2 py-1 font-medium text-brand-crimson hover:bg-brand-crimson-wash">
        Delete table
      </button>
    </div>
  {/if}

  <div class="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6 [scrollbar-width:thin]">
    <div bind:this={mountEl} class="geary-milkdown"></div>
  </div>
</div>

<style>
  @media (prefers-reduced-motion: no-preference) {
    :global(.resource-dialog-overlay[data-state="open"]),
    :global(.resource-dialog-panel[data-state="open"]) { animation: resource-dialog-fade 160ms ease-out; }
    :global(.resource-dialog-overlay[data-state="closed"]),
    :global(.resource-dialog-panel[data-state="closed"]) { animation: resource-dialog-fade 120ms ease-in reverse; }
  }
  @keyframes resource-dialog-fade {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  :global(.geary-milkdown .ProseMirror) {
    outline: none;
  }
  :global(.geary-milkdown .ProseMirror p.is-editor-empty:first-child::before) {
    content: 'Start writing...';
    color: var(--color-ink-muted);
    pointer-events: none;
    float: left;
    height: 0;
  }
</style>
