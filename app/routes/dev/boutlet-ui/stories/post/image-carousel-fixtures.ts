import type {
  ImageCarouselBlock,
  ImageCarouselItem,
} from '~/common/types/post-blocks-v1.types';
import { IMAGE_CAROUSEL_MAX_ITEMS } from '~/common/types/post-blocks-v1.types';
import type {
  PostDocumentI18nByBlockId,
  RenderFilesById,
} from '~/components/domain/post/renderer/types/post-renderer.types';

import { text } from './fixtures';

export type CarouselFixtureResourceState = 'ready' | 'mixed' | 'blocked' | 'missing';
export type CarouselFixtureAspect = 'mixed' | 'landscape' | 'portrait' | 'square';

const palettes = [
  ['#e9f3ef', '#35594f', '#829e94', '#edc76f'],
  ['#ebeffa', '#405a87', '#98afd1', '#f4cba0'],
  ['#f6e9ef', '#784f68', '#c59bad', '#eddba1'],
  ['#f4eee1', '#75633e', '#bdaa7b', '#dcae84'],
  ['#e8f1f3', '#345b68', '#82a8b4', '#e8c89b'],
] as const;
const blurhash = 'LEHV6nWB2yk8pyo0adR*.7kCMdnj';
const dimensions = {
  landscape: { width: 960, height: 540 },
  portrait: { width: 640, height: 960 },
  square: { width: 720, height: 720 },
};

/** Local numbered SVG fixtures make slide order and aspect differences easy to inspect. */
function imageDataUrl(index: number, width: number, height: number) {
  const [background, foreground, mountain, sun] = palettes[index % palettes.length];
  const min = Math.min(width, height);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="${width}" height="${height}" fill="${background}"/>
    <circle cx="${width * 0.76}" cy="${height * 0.26}" r="${min * 0.12}" fill="${sun}"/>
    <path d="M0 ${height * 0.78} L${width * 0.28} ${height * 0.3} L${width * 0.56} ${height * 0.8} L${width * 0.79} ${height * 0.51} L${width} ${height * 0.76} V${height} H0Z" fill="${mountain}"/>
    <path d="M0 ${height * 0.88} Q${width * 0.3} ${height * 0.64} ${width * 0.58} ${height * 0.91} T${width} ${height * 0.79} V${height} H0Z" fill="${foreground}"/>
    <rect x="${min * 0.07}" y="${min * 0.07}" width="${min * 0.16}" height="${min * 0.11}" rx="${min * 0.025}" fill="${foreground}"/>
    <text x="${min * 0.15}" y="${min * 0.145}" font-family="sans-serif" font-size="${min * 0.055}" font-weight="700" text-anchor="middle" fill="white">${String(index + 1).padStart(2, '0')}</text>
    <text x="${min * 0.07}" y="${height - min * 0.11}" font-family="sans-serif" font-size="${min * 0.055}" font-weight="600" fill="white">A different perspective.</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function makeImageCarouselFixture({
  id = 'bui-image-carousel',
  count = 3,
  captions = true,
  resourceState = 'ready',
  aspect = 'mixed',
}: {
  id?: string;
  count?: number;
  captions?: boolean;
  resourceState?: CarouselFixtureResourceState;
  aspect?: CarouselFixtureAspect;
} = {}): {
  block: ImageCarouselBlock;
  filesById: RenderFilesById;
  i18nByBlockId: PostDocumentI18nByBlockId;
} {
  const normalizedCount = Math.max(
    1,
    Math.min(IMAGE_CAROUSEL_MAX_ITEMS, Number.isFinite(count) ? Math.floor(count) : 3),
  );
  const filesById: RenderFilesById = {};
  const i18nByBlockId: PostDocumentI18nByBlockId = { [id]: {} };
  const items: ImageCarouselItem[] = Array.from(
    { length: normalizedCount },
    (_, index) => {
      const itemId = `${id}-slide-${index + 1}`;
      const fileId = `${id}-image-${index + 1}`;
      const shape =
        aspect === 'mixed'
          ? (['landscape', 'portrait', 'square'] as const)[index % 3]
          : aspect;
      const { width, height } = dimensions[shape];
      const url = imageDataUrl(index, width, height);
      const blocked =
        resourceState === 'blocked' || (resourceState === 'mixed' && index === 1);
      const missing =
        resourceState === 'missing' || (resourceState === 'mixed' && index === 2);
      if (!missing) {
        filesById[fileId] = {
          id: fileId,
          mimeType: 'image/svg+xml',
          publicUrl: blocked ? null : url,
          width,
          height,
          blurhash,
          nsfwStatus: blocked ? 'BLOCKED' : 'ALLOWED',
          blockedReason: blocked ? 'NSFW' : null,
          renderCache: {
            version: 1,
            nsfwStatus: blocked ? 'BLOCKED' : 'ALLOWED',
            blockedReason: blocked ? 'NSFW' : null,
            original: { url: blocked ? null : url, width, height, blurhash },
          },
        };
      }
      if (captions) {
        i18nByBlockId[id][`item:${itemId}:caption`] = {
          en: `Image ${index + 1} — A new perspective on the same landscape.`,
          ja: `${index + 1}枚目 — 同じ風景にも、新しい視点があります。`,
        };
      }
      return {
        id: itemId,
        fileId,
        alt: `${index + 1}번째 풍경 이미지 (${shape})`,
        caption: captions
          ? text(`${index + 1}번째 이미지 — 같은 풍경도 새로운 관점으로 바라봐요.`)
          : undefined,
      };
    },
  );
  return {
    block: { id, type: 'imageCarousel', items, align: 'center' },
    filesById,
    i18nByBlockId,
  };
}
