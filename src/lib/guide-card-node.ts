import { $node, $remark } from '@milkdown/kit/utils';
import { parseGuideCardBlock } from './guide-card-blocks';

export const guideCardMarkdown = $remark('gearyCardMarkdown', () => () => (tree) => {
  // Keep card blocks at the guide level. Ordinary code fences in examples keep their syntax.
  tree.children = tree.children.filter((node) => {
    if (node.type !== 'code' || node.lang !== 'geary-card') return true;
    if (!parseGuideCardBlock(node.value ?? '')) return false;
    Object.assign(node, { type: 'gearyCard' });
    return true;
  });
});

export const guideCardNode = $node('geary_card', () => ({
  group: 'block',
  atom: true,
  draggable: true,
  attrs: { value: { default: '', validate: 'string' } },
  parseDOM: [{ tag: 'div[data-geary-editor-card]', getAttrs: (element) => ({
    value: (element as HTMLElement).dataset.gearyEditorCard,
  }) }],
  toDOM: (node) => ['div', { 'data-geary-editor-card': node.attrs.value }],
  parseMarkdown: {
    match: (node) => node.type === 'gearyCard',
    runner: (state, node, type) => { state.addNode(type, { value: node.value }); },
  },
  toMarkdown: {
    match: (node) => node.type.name === 'geary_card',
    runner: (state, node) => { state.addNode('code', undefined, node.attrs.value, { lang: 'geary-card' }); },
  },
}));
