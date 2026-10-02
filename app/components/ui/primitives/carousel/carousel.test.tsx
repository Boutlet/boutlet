import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import { UiLocaleProvider } from '~/lib/i18n';

import {
  Carousel,
  CarouselCounter,
  CarouselIndicators,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  CarouselTrack,
  CarouselViewport,
} from './carousel';

function render(count: number, index = 0) {
  return renderToStaticMarkup(
    <UiLocaleProvider language="en">
      <Carousel count={count} defaultIndex={index} label="Photos">
        <CarouselViewport>
          <CarouselTrack>
            {Array.from({ length: count }, (_, i) => (
              <CarouselItem key={i} index={i}>
                Photo {i + 1}
              </CarouselItem>
            ))}
          </CarouselTrack>
        </CarouselViewport>
        <CarouselPrevious />
        <CarouselNext />
        <CarouselIndicators />
        <CarouselCounter />
      </Carousel>
    </UiLocaleProvider>,
  );
}

it('renders localized position and controls before hydration', () => {
  const html = render(3);
  assert.match(html, /aria-label="Photos"/);
  assert.match(html, /aria-label="Previous slide"[^>]*disabled/);
  assert.match(html, /aria-label="Next slide"/);
  assert.match(html, /aria-label="Slide 1 of 3"/);
  assert.match(html, /Go to slide 3/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /1 \/ 3/);
});

it('removes inactive slide content from focus and accessibility trees', () => {
  const html = render(3, 2);
  const inactiveSlides = html.match(/aria-hidden="true" inert=""/g) ?? [];
  assert.equal(inactiveSlides.length, 2);
  assert.match(html, /aria-label="Slide 3 of 3"[^>]*data-active="true"/);
  assert.match(html, /aria-label="Next slide"[^>]*disabled/);
});

it('does not show page indicators or count for a single image', () => {
  const html = render(1);
  assert.doesNotMatch(
    html,
    /data-slot="carousel-indicators"|data-slot="carousel-counter"/,
  );
});

it('keeps the selected indicator visible without overflowing a mobile carousel', () => {
  const html = render(20, 15);
  assert.equal((html.match(/aria-label="Go to slide/g) ?? []).length, 7);
  assert.match(html, /aria-label="Go to slide 16" aria-current="true"/);
  assert.match(html, /16 \/ 20/);
});
