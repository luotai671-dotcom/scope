/**
 * Rehype plugin that ensures every `/go/<slug>` affiliate redirect link
 * rendered from Markdown carries `rel="sponsored nofollow noopener noreferrer"`
 * and opens safely in a new tab without leaking referrers.
 */
export function rehypeSponsoredGoLinks() {
  function visit(node) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'element' && node.tagName === 'a' && node.properties) {
      const href = typeof node.properties.href === 'string' ? node.properties.href : '';
      if (href.startsWith('/go/')) {
        node.properties.target = '_blank';
        node.properties.rel = 'sponsored nofollow noopener noreferrer';
      }
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        visit(child);
      }
    }
  }

  return function transformer(tree) {
    visit(tree);
  };
}
