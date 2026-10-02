import {
  IMAGE_CAROUSEL_MAX_ITEMS,
  type ImageCarouselItem,
  type InlineNode,
} from '~/common/types/post-blocks-v1.types';
import { validatePostMediaFile } from '~/lib/api/compose-media/post-media-upload.api';
import { uiText } from '~/lib/i18n';

import type { PostEditorInstance } from '../schema/post-editor-schema';

export const EDITOR_IMAGE_CAROUSEL_LIMIT = IMAGE_CAROUSEL_MAX_ITEMS;

/** Editor props are scalar values; resource addresses never belong in this JSON. */
export function serializeCarouselItems(items: ImageCarouselItem[]): string {
  return JSON.stringify(
    items.map(({ id, fileId, alt, caption }) => ({
      id,
      fileId,
      ...(alt !== undefined ? { alt } : {}),
      ...(caption !== undefined ? { caption } : {}),
    })),
  );
}

function isCaptionNode(value: unknown, depth = 0): value is InlineNode {
  if (!value || typeof value !== 'object' || depth > 12) return false;
  const node = value as Record<string, unknown>;
  if (node.type === 'br') return true;
  if (node.type === 'text') {
    if (typeof node.text !== 'string') return false;
    if (
      node.marks !== undefined &&
      (!node.marks ||
        typeof node.marks !== 'object' ||
        Array.isArray(node.marks) ||
        Object.entries(node.marks).some(
          ([key, mark]) =>
            !['bold', 'italic', 'underline', 'strike', 'code'].includes(key) ||
            mark !== true,
        ))
    )
      return false;
    if (
      node.style !== undefined &&
      (!node.style ||
        typeof node.style !== 'object' ||
        Array.isArray(node.style) ||
        Object.entries(node.style).some(
          ([key, style]) =>
            !['textColor', 'backgroundColor'].includes(key) || typeof style !== 'string',
        ))
    )
      return false;
    return true;
  }
  if (node.type === 'mention')
    return (
      typeof node.handle === 'string' &&
      (node.userId === undefined || typeof node.userId === 'string') &&
      (node.label === undefined || typeof node.label === 'string')
    );
  if (node.type === 'link')
    return (
      typeof node.href === 'string' &&
      (node.title === undefined || typeof node.title === 'string') &&
      Array.isArray(node.children) &&
      node.children.every((child) => isCaptionNode(child, depth + 1))
    );
  return false;
}

export function parseCarouselItems(value: string): ImageCarouselItem[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error(uiText('editor.finishPhotoUploads'));
  }
  if (!Array.isArray(parsed) || parsed.length > EDITOR_IMAGE_CAROUSEL_LIMIT)
    throw new Error(
      uiText('editor.imageSliderLimit', { max: EDITOR_IMAGE_CAROUSEL_LIMIT }),
    );
  const ids = new Set<string>();
  return parsed.map((item) => {
    if (
      !item ||
      typeof item !== 'object' ||
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      item.id.length > 64 ||
      ids.has(item.id) ||
      typeof item.fileId !== 'string' ||
      item.fileId.length > 128 ||
      (item.alt !== undefined && typeof item.alt !== 'string') ||
      (item.caption !== undefined &&
        (!Array.isArray(item.caption) ||
          !item.caption.every((node) => isCaptionNode(node))))
    )
      throw new Error(uiText('editor.finishPhotoUploads'));
    ids.add(item.id);
    return {
      id: item.id,
      fileId: item.fileId,
      ...(item.alt !== undefined ? { alt: item.alt } : {}),
      ...(item.caption !== undefined ? { caption: item.caption as InlineNode[] } : {}),
    };
  });
}

/** Only consecutive images are grouped, keeping mixed image/video attachment order. */
export function groupEditorMediaFiles(
  files: File[],
): Array<{ type: 'image' | 'video' | 'imageCarousel'; files: File[] }> {
  const validated = files.map((file) => ({ file, kind: validatePostMediaFile(file) }));
  const groups: Array<{ type: 'image' | 'video' | 'imageCarousel'; files: File[] }> = [];
  for (const { file, kind } of validated) {
    const previous = groups.at(-1);
    if (
      kind === 'image' &&
      previous &&
      previous.type !== 'video' &&
      previous.files.length < EDITOR_IMAGE_CAROUSEL_LIMIT
    ) {
      previous.files.push(file);
      previous.type = 'imageCarousel';
    } else groups.push({ type: kind, files: [file] });
  }
  return groups;
}

export function moveCarouselItem(
  items: ImageCarouselItem[],
  id: string,
  offset: -1 | 1,
): ImageCarouselItem[] {
  const from = items.findIndex((item) => item.id === id);
  const to = from + offset;
  if (from < 0 || to < 0 || to >= items.length) return items;
  const next = [...items];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export function carouselCaptionText(nodes: InlineNode[] = []): string {
  return nodes
    .map((node) =>
      node.type === 'text'
        ? node.text
        : node.type === 'br'
          ? '\n'
          : node.type === 'mention'
            ? `@${node.handle}`
            : carouselCaptionText(node.children),
    )
    .join('');
}

/** Copying a block preserves scalar props; fresh slide IDs keep copied attachments unique. */
export function findDuplicateCarouselItemUpdates(
  document: PostEditorInstance['document'],
  existingCarouselIds: ReadonlySet<string>,
  createId: () => string = () => crypto.randomUUID(),
): Array<{ blockId: string; items: ImageCarouselItem[] }> {
  const flat: PostEditorInstance['document'] = [];
  const visit = (blocks: PostEditorInstance['document']) => {
    for (const block of blocks) {
      flat.push(block);
      visit(block.children);
    }
  };
  visit(document);
  const used = new Set(
    flat
      .filter((block) => block.type === 'image' || block.type === 'video')
      .map((block) => block.id),
  );
  const carousels = flat
    .filter((block) => block.type === 'imageCarousel')
    .sort(
      (a, b) =>
        Number(existingCarouselIds.has(b.id)) - Number(existingCarouselIds.has(a.id)),
    );
  const updates: Array<{ blockId: string; items: ImageCarouselItem[] }> = [];
  for (const block of carousels) {
    if (block.type !== 'imageCarousel') continue;
    const items = parseCarouselItems(block.props.itemsJson);
    let changed = false;
    const corrected = items.map((item) => {
      let id = item.id;
      if (used.has(id)) {
        do {
          id = createId();
        } while (used.has(id));
        changed = true;
      }
      used.add(id);
      return id === item.id ? item : { ...item, id };
    });
    if (changed) updates.push({ blockId: block.id, items: corrected });
  }
  return updates;
}
