import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import type { ImageCarouselBlock } from '~/common/types/post-blocks-v1.types';
import { UiLocaleProvider } from '~/lib/i18n';

import type { RenderFilesById } from '../types/post-renderer.types';
import {
  PostImageCarouselBlock,
  type PostImageCarouselBlockProps,
} from './post-image-carousel-block';
import { PostImageMedia } from './post-image-media';

const block: ImageCarouselBlock = {
  id: 'carousel',
  type: 'imageCarousel',
  items: [
    {
      id: 'slide-a',
      fileId: 'photo-a',
      alt: 'First photo',
      caption: [{ type: 'text', text: 'Original caption' }],
    },
    { id: 'slide-b', fileId: 'photo-b', alt: 'Second photo' },
    { id: 'slide-c', fileId: 'photo-c', alt: 'Third photo' },
    { id: 'slide-d', fileId: 'photo-d', alt: 'Fourth photo' },
  ],
};
const files: RenderFilesById = Object.fromEntries(
  block.items.map((item, index) => [
    item.fileId,
    {
      id: item.fileId,
      mimeType: 'image/png',
      renderCache: null,
      width: index === 0 ? 800 : 400,
      height: index === 0 ? 600 : 1000,
      publicUrl: `/${item.fileId}.png`,
    },
  ]),
);

function render({
  documentBlock = block,
  assets = files,
  language = 'en',
  translation,
  showCounter,
  showPagination,
  edgeAligned,
  paginationPosition,
  maxHeight,
}: {
  documentBlock?: ImageCarouselBlock;
  assets?: RenderFilesById;
  language?: string;
  translation?: { [blockId: string]: { [slot: string]: { en: string } } };
  showCounter?: boolean;
  showPagination?: boolean;
  edgeAligned?: boolean;
  paginationPosition?: PostImageCarouselBlockProps['paginationPosition'];
  maxHeight?: number;
} = {}) {
  return renderToStaticMarkup(
    <UiLocaleProvider language={language}>
      <PostImageCarouselBlock
        block={documentBlock}
        filesById={assets}
        i18nByBlockId={translation}
        i18nLocale="en"
        showCounter={showCounter}
        showPagination={showPagination}
        edgeAligned={edgeAligned}
        paginationPosition={paginationPosition}
        maxHeight={maxHeight}
      />
    </UiLocaleProvider>,
  );
}

it('renders the selected and adjacent images once with inactive slides hidden from focus', () => {
  const html = render();
  assert.equal((html.match(/data-slot="carousel-item"/g) ?? []).length, 4);
  assert.equal((html.match(/<img\b/g) ?? []).length, 2);
  assert.match(html, /src="\/photo-a.png"/);
  assert.match(html, /src="\/photo-b.png"/);
  assert.doesNotMatch(html, /src="\/photo-[cd].png"/);
  assert.equal((html.match(/inert=""/g) ?? []).length, 3);
  assert.doesNotMatch(
    html,
    /data-slot="carousel-counter"|data-carousel-control="previous"/,
  );
  assert.match(html, /Next image/);
  assert.match(html, /aspect-ratio:800\/600/);
  assert.match(html, /object-contain/);
});

it('omits existing and translated captions without reserving caption space', () => {
  const html = render({
    translation: {
      carousel: {
        'item:slide-a:caption': { en: 'Translated caption' },
        'item:slide-b:caption': { en: 'Other caption' },
      },
    },
  });
  assert.doesNotMatch(
    html,
    /<figcaption\b|Translated caption|Original caption|Other caption/,
  );
});

it('keeps a blocked slide in the count but never emits its stale sources or enlarge control', () => {
  const html = render({
    assets: {
      ...files,
      'photo-a': {
        ...files['photo-a'],
        nsfwStatus: 'BLOCKED',
        blockedReason: 'NSFW',
        publicUrl: '/stale-public.png',
        renderCache: {
          original: {
            url: '/stale-original.png',
            blurhash: 'LEHV6nWB2yk8pyo0adR*.7kCMdnj',
          },
          imageVariants: { medium: { url: '/stale-variant.png' } },
        },
      },
    },
  });
  assert.match(html, /data-post-image-blocked="nsfw"/);
  assert.match(html, /classified as adult content/);
  assert.equal((html.match(/data-slot="carousel-item"/g) ?? []).length, 4);
  assert.doesNotMatch(html, /Original caption|<figcaption\b/);
  assert.doesNotMatch(html, /stale-|Enlarge image: First photo/);
});

it('retains an image-carousel document with a single slide while hiding navigation', () => {
  const html = render({ documentBlock: { ...block, items: [block.items[0]] } });
  assert.match(html, /data-post-media="image-carousel"/);
  assert.equal((html.match(/<img\b/g) ?? []).length, 1);
  assert.doesNotMatch(html, /data-carousel-control|carousel-counter|carousel-indicators/);
});

it('uses a stable fallback frame for missing metadata and localizes controls', () => {
  const html = render({ assets: {}, language: 'ko' });
  assert.match(html, /aspect-ratio:4\/3/);
  assert.match(html, /다음 이미지/);
  assert.doesNotMatch(html, /data-slot="carousel-counter"/);
  assert.match(html, /이미지를 불러올 수 없습니다/);
});

it('supports editor previews without an enlarge action and avoids fetching distant images', () => {
  const preview = renderToStaticMarkup(
    <UiLocaleProvider language="en">
      <PostImageMedia
        image={block.items[0]}
        filesById={files}
        targetWidth={720}
        fit="contain"
        allowFullscreen={false}
      />
    </UiLocaleProvider>,
  );
  assert.match(preview, /src="\/photo-a.png"/);
  assert.doesNotMatch(preview, /<button\b|dialog-popup/);

  const distant = renderToStaticMarkup(
    <PostImageMedia
      image={block.items[0]}
      filesById={files}
      targetWidth={720}
      load={false}
      active={false}
    />,
  );
  assert.doesNotMatch(distant, /<img\b|photo-a.png|<button\b/);
});

it('offers an explicit image-position label while hiding it by default', () => {
  assert.doesNotMatch(render(), /data-slot="carousel-counter"/);
  const html = render({ showCounter: true, language: 'ko' });
  assert.match(html, /data-slot="carousel-counter"/);
  assert.match(html, /4장 중 1번째 이미지/);
});

it('keeps individual slide aspect ratios and reserves a glimpse of neighbouring images', () => {
  const html = render({ maxHeight: 320 });
  assert.match(
    html,
    /--post-carousel-height:min\(320px, calc\(\(100cqi - 2 \* var\(--post-carousel-edge-gap, 0px\)\) \* 0\.88 \/ 1\.3333333333333333\)\)/,
  );
  assert.match(html, /aspect-ratio:800\/600/);
  assert.match(html, /aspect-ratio:400\/1000/);
  assert.match(
    html,
    /width:calc\(var\(--post-carousel-height\) \* 1\.3333333333333333\)/,
  );
  assert.match(html, /width:calc\(var\(--post-carousel-height\) \* 0\.4\)/);
  assert.match(html, /items-center gap-3/);
  assert.doesNotMatch(html, /object-cover/);
});

it('supports all external pagination placements when explicitly enabled', () => {
  for (const position of [
    'top-left',
    'top-center',
    'top-right',
    'bottom-left',
    'bottom-center',
    'bottom-right',
  ] as const) {
    const html = render({
      paginationPosition: position,
      showCounter: true,
      showPagination: true,
    });
    assert.match(html, new RegExp(`data-position="${position}"`));
    const counter = html.match(/<span[^>]*data-slot="carousel-counter"[^>]*>/)?.[0] ?? '';
    assert.match(counter, /top-2/);
    const indicators =
      html.match(/<div[^>]*data-slot="carousel-indicators"[^>]*>/)?.[0] ?? '';
    assert.doesNotMatch(indicators, /absolute|bg-black|backdrop-blur/);
  }
});

it('hides pagination by default and when disabled without disabling arrows', () => {
  assert.doesNotMatch(render(), /data-slot="carousel-indicators"/);
  const hidden = render({ showPagination: false, paginationPosition: 'top-right' });
  assert.doesNotMatch(hidden, /data-slot="carousel-indicators"/);
  assert.match(hidden, /data-carousel-control="next"/);
  const visible = render({ showPagination: true });
  assert.match(
    visible,
    /data-slot="carousel-indicators"[^>]*data-position="bottom-center"/,
  );
});

it('enables edge alignment for post rendering by default and allows a centered preview', () => {
  assert.match(render(), /data-edge-aligned="true"/);
  assert.doesNotMatch(render({ edgeAligned: false }), /data-edge-aligned/);
});
