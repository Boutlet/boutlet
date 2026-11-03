/**
 * Public geometry only. Never add document strings, IDs, URLs, image hashes or
 * media-derived colors here: CSS blur is decoration, not access control.
 * Kept identical in Server and WebApp so legacy caches and editor previews agree.
 */
export type PostPaywallPreviewItem = {
  type:
    | 'paragraph'
    | 'heading'
    | 'quote'
    | 'list'
    | 'code'
    | 'table'
    | 'media'
    | 'divider';
  size: 1 | 2 | 3;
};

export type PostPaywallPreview = {
  version: 2;
  items: PostPaywallPreviewItem[];
  density: 'short' | 'medium' | 'long';
  truncated: boolean;
};

export const PAYWALL_PREVIEW_MAX_ITEMS = 48;
const MAX_VISITS = 2048;
const MAX_DEPTH = 8;
const MAX_TEXT_LENGTH = 401;
const ITEM_TYPES = new Set<PostPaywallPreviewItem['type']>([
  'paragraph',
  'heading',
  'quote',
  'list',
  'code',
  'table',
  'media',
  'divider',
]);

type RecordValue = Record<string, unknown>;
function record(value: unknown): RecordValue | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as RecordValue)
    : null;
}
function positiveNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}
function textSize(length: number): 1 | 2 | 3 {
  return length > 400 ? 3 : length > 120 ? 2 : 1;
}
function countSize(count: number): 1 | 2 | 3 {
  return count > 5 ? 3 : count > 2 ? 2 : 1;
}
function finish(items: PostPaywallPreviewItem[], truncated: boolean): PostPaywallPreview {
  const weight = items.reduce(
    (sum, item) => sum + (item.type === 'divider' ? 1 : item.size * 2),
    0,
  );
  return {
    version: 2,
    items,
    density: truncated || weight > 64 ? 'long' : weight > 24 ? 'medium' : 'short',
    truncated,
  };
}

/** Whitelist old and current DB JSON; never spread an untrusted cached object. */
export function normalizePostPaywallPreview(value: unknown): PostPaywallPreview | null {
  const input = record(value);
  if (
    !input ||
    (input.version !== 1 && input.version !== 2) ||
    !Array.isArray(input.items)
  )
    return null;
  const items: PostPaywallPreviewItem[] = [];
  const maxVisits = Math.min(input.items.length, MAX_VISITS);
  let index = 0;
  for (; index < maxVisits && items.length < PAYWALL_PREVIEW_MAX_ITEMS; index += 1) {
    const item = record(input.items[index]);
    if (!item) continue;
    if (input.version === 2) {
      if (
        !ITEM_TYPES.has(item.type as PostPaywallPreviewItem['type']) ||
        ![1, 2, 3].includes(item.size as number)
      )
        continue;
      items.push({
        type: item.type as PostPaywallPreviewItem['type'],
        size: item.size as 1 | 2 | 3,
      });
      continue;
    }
    switch (item.type) {
      case 'text': {
        const length = positiveNumber(item.textLength);
        if (
          length <= 0 ||
          !['paragraph', 'heading', 'quote'].includes(item.blockType as string)
        )
          break;
        items.push({
          type: item.blockType as 'paragraph' | 'heading' | 'quote',
          size: textSize(length),
        });
        break;
      }
      case 'list':
        if (positiveNumber(item.itemCount) > 0)
          items.push({ type: 'list', size: countSize(positiveNumber(item.itemCount)) });
        break;
      case 'code':
        if (positiveNumber(item.textLength) > 0)
          items.push({ type: 'code', size: textSize(positiveNumber(item.textLength)) });
        break;
      case 'table':
        items.push({ type: 'table', size: 2 });
        break;
      case 'image':
      case 'video':
      case 'html':
      case 'embed':
      case 'linkPreview':
      case 'cryptoTicker':
        // Protected ticker identities are represented by the same anonymous media shape.
        items.push({ type: 'media', size: 2 });
        break;
      case 'divider':
        items.push({ type: 'divider', size: 1 });
        break;
    }
  }
  return finish(items, index < input.items.length || input.truncated === true);
}

/**
 * Build bounded, approximate shapes on save/backfill, never on a feed read.
 * Text lengths stop at the largest bucket; nesting and node visits are bounded.
 */
export function buildPaywallStructurePreview(value: unknown): PostPaywallPreview {
  const document = record(value);
  if (!document || !Array.isArray(document.blocks)) return finish([], false);
  const items: PostPaywallPreviewItem[] = [];
  let visits = 0;
  let truncated = false;
  const visit = (depth: number) => {
    if (depth > MAX_DEPTH || visits >= MAX_VISITS) {
      truncated = true;
      return false;
    }
    visits += 1;
    return true;
  };
  const textLength = (nodes: unknown, depth = 0): number => {
    if (!Array.isArray(nodes) || !visit(depth)) return 0;
    let length = 0;
    for (const value of nodes) {
      if (!visit(depth)) break;
      const node = record(value);
      if (!node) continue;
      if (node.type === 'text' && typeof node.text === 'string')
        length += Math.min(node.text.length, MAX_TEXT_LENGTH);
      else if (node.type === 'link') length += textLength(node.children, depth + 1);
      else if (node.type === 'mention') length += 8;
      else if (node.type === 'br') length += 1;
      if (length >= MAX_TEXT_LENGTH) return MAX_TEXT_LENGTH;
    }
    return length;
  };
  const listCount = (values: unknown, depth = 0): number => {
    if (!Array.isArray(values) || !visit(depth)) return 0;
    let count = 0;
    for (const value of values) {
      if (!visit(depth)) break;
      const item = record(value);
      if (!item) continue;
      count += 1 + listCount(item.children, depth + 1);
      if (count > 5) return 6;
    }
    return count;
  };
  let index = 0;
  for (
    ;
    index < document.blocks.length && items.length < PAYWALL_PREVIEW_MAX_ITEMS;
    index += 1
  ) {
    if (!visit(0)) break;
    const block = record(document.blocks[index]);
    if (!block) continue;
    switch (block.type) {
      case 'paragraph':
      case 'heading':
      case 'quote': {
        const length = textLength(block.content);
        if (length > 0) items.push({ type: block.type, size: textSize(length) });
        break;
      }
      case 'code':
        if (typeof block.code === 'string' && block.code.length > 0)
          items.push({ type: 'code', size: textSize(block.code.length) });
        break;
      case 'list': {
        const count = listCount(block.items);
        if (count > 0) items.push({ type: 'list', size: countSize(count) });
        break;
      }
      case 'table':
        items.push({
          type: 'table',
          size: countSize(Array.isArray(block.rows) ? block.rows.length : 1),
        });
        break;
      case 'imageCarousel': {
        const count = Array.isArray(block.items) ? block.items.length : 0;
        const remaining = PAYWALL_PREVIEW_MAX_ITEMS - items.length;
        for (let slide = 0; slide < Math.min(count, remaining); slide += 1)
          items.push({ type: 'media', size: 2 });
        if (count > remaining) truncated = true;
        break;
      }
      case 'image':
      case 'video':
      case 'embed':
      case 'html':
      case 'linkPreview':
      case 'cryptoTicker':
        // Ticker identity stays private until the protected body is unlocked.
        items.push({ type: 'media', size: 2 });
        break;
      case 'divider':
        items.push({ type: 'divider', size: 1 });
        break;
    }
  }
  return finish(items, truncated || index < document.blocks.length);
}
