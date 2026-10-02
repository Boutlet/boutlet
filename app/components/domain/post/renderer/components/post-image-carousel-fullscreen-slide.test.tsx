import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import type { ImageCarouselItem } from '~/common/types/post-blocks-v1.types';
import {
  Carousel,
  CarouselTrack,
  CarouselViewport,
} from '~/components/ui/primitives/carousel';

import type { RenderFilesById } from '../types/post-renderer.types';
import { PostImageCarouselFullscreenSlide } from './post-image-carousel-fullscreen-slide';

const items: ImageCarouselItem[] = Array.from({ length: 5 }, (_, i) => ({
  id: `slide-${i}`,
  fileId: `photo-${i}`,
  alt: `Photo ${i}`,
}));
const files: RenderFilesById = Object.fromEntries(
  items.map((item) => [
    item.fileId,
    {
      id: item.fileId,
      mimeType: 'image/jpeg',
      width: 2400,
      height: 1600,
      publicUrl: `/${item.fileId}.jpg`,
      renderCache: {
        imageVariants: { medium: { url: `/${item.fileId}-medium.jpg`, width: 720 } },
      },
    },
  ]),
);

function render(index: number, assets = files) {
  return renderToStaticMarkup(
    <Carousel count={items.length} index={index}>
      <CarouselViewport>
        <CarouselTrack>
          {items.map((item, itemIndex) => (
            <PostImageCarouselFullscreenSlide
              key={item.id}
              item={item}
              itemIndex={itemIndex}
              filesById={assets}
            />
          ))}
        </CarouselTrack>
      </CarouselViewport>
    </Carousel>,
  );
}

it('prefetches the selected and adjacent originals eagerly, with distant slides kept idle', () => {
  for (const index of [0, 2, 4]) {
    const html = render(index);
    const expectedIndexes = items
      .map((_, i) => i)
      .filter((i) => Math.abs(index - i) <= 1);
    assert.equal((html.match(/<img\b/g) ?? []).length, expectedIndexes.length);
    assert.equal((html.match(/loading="eager"/g) ?? []).length, expectedIndexes.length);
    items.forEach((item, i) => {
      const hasOriginal = html.includes(`src="/${item.fileId}.jpg"`);
      assert.equal(hasOriginal, expectedIndexes.includes(i));
    });
    assert.doesNotMatch(html, /-medium.jpg|<button\b/);
    assert.equal((html.match(/inert=""/g) ?? []).length, items.length - 1);
  }
});

it('does not preload a blocked neighbour or emit stale URLs', () => {
  const html = render(2, {
    ...files,
    'photo-1': { ...files['photo-1'], nsfwStatus: 'BLOCKED', blockedReason: 'NSFW' },
  });
  assert.equal((html.match(/<img\b/g) ?? []).length, 2);
  assert.match(html, /data-post-image-blocked="nsfw"/);
  assert.doesNotMatch(html, /src="\/photo-1.jpg"|photo-1-medium.jpg/);
});
