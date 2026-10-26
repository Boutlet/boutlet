import {
  normalizePostPaywallPreview,
  type PostPaywallPreview,
} from '~/common/utils/paywall-structure-preview';

/** Author-only BlockNote snapshot → the same coarse public shapes used by the
 * server cache. Never serialize props (URLs, file IDs, captions or embed data),
 * and never mutate the live editor or trigger its save pipeline. */
export function buildEditorPaywallPreview(blocks: unknown): PostPaywallPreview | null {
  const items: Record<string, unknown>[] = [];
  let visits = 0;
  let truncated = false;
  const record = (value: unknown): Record<string, unknown> | null =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  const allowed = (depth: number) => {
    if (depth > 8 || visits++ >= 2048 || items.length >= 48) {
      truncated = true;
      return false;
    }
    return true;
  };
  const length = (value: unknown, depth = 0): number => {
    if (!allowed(depth)) return 0;
    if (typeof value === 'string') return Math.min(value.length, 401);
    if (!Array.isArray(value)) return 0;
    let total = 0;
    for (const entry of value) {
      if (!allowed(depth)) break;
      const node = record(entry);
      if (node?.type === 'text' && typeof node.text === 'string')
        total += Math.min(node.text.length, 401);
      else if (node?.type === 'link') total += length(node.content, depth + 1);
      else if (node?.type === 'mention') total += 8;
      if (total >= 401) return 401;
    }
    return total;
  };
  const listTypes = new Set(['bulletListItem', 'numberedListItem', 'checkListItem']);
  const visit = (values: unknown, depth = 0) => {
    if (!Array.isArray(values)) return;
    for (const value of values) {
      if (!allowed(depth)) break;
      const block = record(value);
      if (!block) continue;
      if (typeof block.type === 'string' && listTypes.has(block.type)) {
        const last = items.at(-1);
        if (last?.type === 'list') last.itemCount = Number(last.itemCount) + 1;
        else items.push({ type: 'list', itemCount: 1 });
      } else {
        switch (block.type) {
          case 'paragraph':
          case 'heading':
          case 'quote': {
            const textLength = length(block.content);
            if (textLength > 0)
              items.push({ type: 'text', blockType: block.type, textLength });
            break;
          }
          case 'codeBlock': {
            const textLength = length(block.content);
            if (textLength > 0) items.push({ type: 'code', textLength });
            break;
          }
          case 'table':
          case 'divider':
            items.push({ type: block.type });
            break;
          case 'image':
          case 'imageCarousel':
          case 'video':
          case 'linkPreview':
          case 'youtubeEmbed':
          case 'xEmbed':
          case 'threadsEmbed':
          case 'instagramEmbed':
          case 'googleWorkspaceEmbed':
          case 'notionEmbed':
            items.push({ type: 'embed' });
            break;
        }
      }
      // Paid sections cannot nest; ignore malformed nested paid content.
      if (block.type !== 'paywall') visit(block.children, depth + 1);
    }
  };
  visit(blocks);
  return normalizePostPaywallPreview({ version: 1, items, truncated });
}
