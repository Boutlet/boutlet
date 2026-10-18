import type { SafePost } from '~/common/types/data.types';
import type {
  InlineNode,
  PostBlock,
  PostDocumentV1,
} from '~/common/types/post-blocks-v1.types';
import {
  resolvePostImage,
  resolvePostVideo,
} from '~/components/domain/post/renderer/utils/post-media';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';
import {
  getPostBoutQuote,
  getPostFeedPresentation,
} from '~/lib/posts/post-bout-presentation';

import {
  getPostArticlePreview,
  getPostArticleThumbnail,
} from './post-item/utils/post-article-preview';

export const POST_FEED_ESTIMATE_MIN = 176;
export const POST_FEED_ESTIMATE_MAX = 1200;

type TextSize = { units: number; breaks: number };
type BlockSize =
  | { kind: 'text'; text: TextSize }
  | { kind: 'box'; ratio?: number; height?: number; companion: boolean }
  | { kind: 'divider' };
type CardSize = {
  article: boolean;
  title: TextSize;
  description: TextSize;
  thumbnail: boolean;
  extra: number;
  blocks: BlockSize[];
  hasMore: boolean;
};

function textSize(text: string | null | undefined): TextSize {
  let units = 0;
  let breaks = 0;
  // Preview metadata and individual blocks can be large; seven visible lines
  // never need the complete string. Count CJK characters at their wider advance.
  for (const character of (text ?? '').slice(0, 1024)) {
    units += character.charCodeAt(0) > 255 ? 2 : 1;
    if (character === '\n') breaks++;
  }
  return { units, breaks };
}

function inlineSize(nodes: InlineNode[] | undefined): TextSize {
  const result = { units: 0, breaks: 0 };
  let budget = 128;
  const visit = (items: InlineNode[]) => {
    for (const node of items) {
      if (--budget < 0 || result.units >= 1024) break;
      if (node.type === 'link') visit(node.children);
      else if (node.type === 'br') result.breaks++;
      else {
        const size = textSize(
          node.type === 'text' ? node.text : node.label || node.handle,
        );
        result.units += size.units;
        result.breaks += size.breaks;
      }
    }
  };
  visit(nodes ?? []);
  return result;
}

function mediaRatio(width?: number | null, height?: number | null) {
  return Number.isFinite(width) && width! > 0 && Number.isFinite(height) && height! > 0
    ? Math.min(3, Math.max(0.2, height! / width!))
    : 9 / 16;
}

function blockSize(block: PostBlock, resources: HomePostsResources): BlockSize {
  switch (block.type) {
    case 'paragraph':
    case 'heading':
    case 'quote':
      return { kind: 'text', text: inlineSize(block.content) };
    case 'list': {
      const sizes = block.items.slice(0, 7).map((item) => inlineSize(item.content));
      return {
        kind: 'text',
        text: {
          units: sizes.reduce((total, size) => total + size.units, 0),
          breaks:
            Math.max(0, sizes.length - 1) +
            sizes.reduce((total, size) => total + size.breaks, 0),
        },
      };
    }
    case 'divider':
      return { kind: 'divider' };
    case 'image':
    case 'imageCarousel':
    case 'video': {
      const fileId =
        block.type === 'imageCarousel' ? block.items[0]?.fileId : block.fileId;
      const file = fileId ? resources.filesById[fileId] : undefined;
      const meta =
        block.type === 'video' ? resolvePostVideo(file) : resolvePostImage(file);
      return { kind: 'box', ratio: mediaRatio(meta.width, meta.height), companion: true };
    }
    case 'embed':
      return {
        kind: 'box',
        ratio: mediaRatio(block.width, block.height),
        companion: block.provider === 'youtube',
      };
    case 'linkPreview':
      return {
        kind: 'box',
        ratio: block.image
          ? mediaRatio(block.image.width, block.image.height)
          : undefined,
        height: 124,
        companion: true,
      };
    case 'code':
    case 'table':
      return { kind: 'box', height: 240, companion: false };
    default:
      return { kind: 'box', height: 168, companion: false };
  }
}

function cardSize(
  post: SafePost,
  resources: HomePostsResources,
  language: string,
  pinned: boolean,
): CardSize {
  const article = getPostFeedPresentation(post) === 'article';
  const preview = getPostArticlePreview(post, language);
  const document = post.document?.structure as unknown as PostDocumentV1 | null;
  // A visible text block consumes at least one of the seven clamp lines. Read
  // only a small prefix once when feed data changes, never during range updates.
  const documentBlocks =
    document?.version === 1 && Array.isArray(document.blocks) ? document.blocks : [];
  const blocks = article ? [] : documentBlocks.slice(0, 12);
  return {
    article,
    title: textSize(preview.title),
    description: textSize(preview.description),
    thumbnail: article && !!getPostArticleThumbnail(post, resources.filesById),
    extra:
      (pinned ? 28 : 0) +
      (post.boutContext ? 44 : 0) +
      (getPostBoutQuote(post) ? 160 : 0),
    blocks: blocks.map((block) => blockSize(block, resources)),
    hasMore: documentBlocks.length > blocks.length,
  };
}

function lines(text: TextSize, width: number, fontWidth = 7) {
  return text.units
    ? Math.max(1, Math.ceil(text.units / Math.max(8, width / fontWidth)) + text.breaks)
    : 0;
}

function estimate(size: CardSize, columnWidth: number) {
  const contentWidth = Math.max(120, columnWidth - 40);
  let height = size.extra;
  if (size.article) {
    height += 168 + Math.min(3, lines(size.title, contentWidth, 9)) * 25;
    height += Math.min(3, lines(size.description, contentWidth)) * 23;
    if (size.thumbnail) height += (Math.max(0, columnWidth - 16) * 9) / 16;
  } else if (!size.blocks.length) {
    height += 148 + Math.min(5, lines(size.description, contentWidth)) * 23;
  } else {
    height += 148;
    let remaining = 7;
    let textOnly = true;
    let stopped = false;
    let hidden = size.hasMore;
    for (const block of size.blocks) {
      if (stopped) {
        hidden = true;
        break;
      }
      if (block.kind === 'divider') {
        height += 12;
        continue;
      }
      if (block.kind === 'text') {
        const cost = Math.max(1, lines(block.text, contentWidth));
        height += Math.min(remaining, cost) * 24 + 4;
        if (cost > remaining) {
          hidden = true;
          stopped = true;
        }
        remaining = Math.max(0, remaining - cost);
      } else if (remaining >= 3 || (textOnly && block.companion)) {
        height +=
          (block.ratio ? Math.min(480, contentWidth * block.ratio) : 0) +
          (block.height ?? (block.ratio ? 0 : 168)) +
          24;
        stopped = remaining < 3 || !block.companion;
        remaining = Math.max(0, remaining - 3);
        textOnly = false;
      } else {
        hidden = true;
        stopped = true;
      }
    }
    if (hidden) height += 32;
  }
  return Math.round(
    Math.min(POST_FEED_ESTIMATE_MAX, Math.max(POST_FEED_ESTIMATE_MIN, height)),
  );
}

/** Metadata work belongs to data revisions; scrolling performs bounded lookups. */
export function createPostFeedSizeEstimator(
  items: SafePost[],
  resources: HomePostsResources,
  language: string,
  pinnedIds: ReadonlySet<string>,
) {
  const metadata = new Map(
    items.map((post) => [
      post,
      cardSize(post, resources, language, pinnedIds.has(post.id)),
    ]),
  );
  const widths = new Map<number, Map<SafePost, number>>();
  return (post: SafePost, _index: number, columnWidth?: number) => {
    const width =
      Number.isFinite(columnWidth) && columnWidth! > 0 ? Math.round(columnWidth!) : 320;
    let cache = widths.get(width);
    if (!cache) {
      cache = new Map();
      widths.set(width, cache);
      // A resize can produce many widths; retain only a few recent geometries.
      if (widths.size > 4) widths.delete(widths.keys().next().value!);
    }
    let height = cache.get(post);
    if (height === undefined) {
      const size = metadata.get(post);
      height = size ? estimate(size, width) : 450;
      cache.set(post, height);
    }
    return height;
  };
}
