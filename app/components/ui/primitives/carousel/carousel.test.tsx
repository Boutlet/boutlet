import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import { UiLocaleProvider } from '~/lib/i18n';

import {
  Carousel,
  CarouselCounter,
  type CarouselIndicatorPosition,
  CarouselIndicators,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselProps,
  CarouselTrack,
  CarouselViewport,
  useCarouselState,
} from './carousel';

function StateProbe() {
  const { index, count, visibleIndexes } = useCarouselState();
  return (
    <span
      data-state-index={index}
      data-state-count={count}
      data-visible-indexes={visibleIndexes.join(',')}
    />
  );
}

function render(
  count: number,
  index = 0,
  {
    showCounter,
    showIndicators,
    position,
    indicatorClassName,
    ...props
  }: Partial<CarouselProps> & {
    showCounter?: boolean;
    showIndicators?: boolean;
    position?: CarouselIndicatorPosition;
    indicatorClassName?: string;
  } = {},
) {
  return renderToStaticMarkup(
    <UiLocaleProvider language="en">
      <Carousel count={count} defaultIndex={index} label="Photos" {...props}>
        <div className="relative min-w-0">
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
          <CarouselCounter show={showCounter} />
        </div>
        <CarouselIndicators
          show={showIndicators}
          position={position}
          className={indicatorClassName}
        />
        <StateProbe />
      </Carousel>
    </UiLocaleProvider>,
  );
}

it('renders localized position and available controls before hydration with no visual counter by default', () => {
  const html = render(3);
  assert.match(html, /aria-label="Photos"/);
  assert.doesNotMatch(html, /data-carousel-control="previous"/);
  assert.match(html, /aria-label="Next slide"/);
  assert.match(html, /aria-label="Slide 1 of 3"/);
  assert.match(html, /Go to slide 3/);
  assert.match(html, /data-slot="carousel-status"[^>]*sr-only[^>]*aria-live="polite"/);
  assert.doesNotMatch(html, /data-slot="carousel-counter"/);
});

it('removes inactive slide content from focus and omits the last slide next button', () => {
  const html = render(3, 2);
  assert.equal((html.match(/aria-hidden="true" inert=""/g) ?? []).length, 2);
  assert.match(html, /aria-label="Slide 3 of 3"[^>]*data-active="true"/);
  assert.match(html, /aria-label="Previous slide"/);
  assert.doesNotMatch(html, /data-carousel-control="next"/);
});

it('renders both available arrows without disabled attributes on an intermediate slide', () => {
  const html = render(3, 1);
  assert.match(html, /data-carousel-control="previous"/);
  assert.match(html, /data-carousel-control="next"/);
  assert.doesNotMatch(html, /\s(?:disabled|data-disabled)(?:=|[\s>])/);
});

it('does not show navigation, page indicators or count for zero or one image', () => {
  for (const count of [0, 1]) {
    const html = render(count, 0, { showCounter: true });
    assert.doesNotMatch(
      html,
      /data-carousel-control=|data-slot="carousel-(?:indicators|counter|status)"/,
    );
  }
});

it('makes the visual counter an explicit option without leaking its show prop to HTML', () => {
  const html = render(3, 1, { showCounter: true });
  assert.match(html, /data-slot="carousel-counter"/);
  assert.match(html, /2 \/ 3/);
  assert.equal((html.match(/aria-live="polite"/g) ?? []).length, 1);
  assert.doesNotMatch(html, /show="/);
});

it('keeps the selected pill in a compact seven-dot window on both ends and in the middle', () => {
  for (const index of [0, 8, 15, 19]) {
    const html = render(20, index, { showCounter: true });
    assert.equal((html.match(/aria-label="Go to slide/g) ?? []).length, 7);
    assert.match(
      html,
      new RegExp(`aria-label="Go to slide ${index + 1}" aria-current="true"`),
    );
    assert.match(html, new RegExp(`${index + 1} / 20`));
    assert.match(html, /w-max max-w-full/);
    assert.match(html, /w-4 bg-brand/);
    assert.match(html, /motion-reduce:transition-none/);
  }
});

it('positions indicators outside the viewport with all six placements and no background', () => {
  const placements: CarouselIndicatorPosition[] = [
    'top-left',
    'top-center',
    'top-right',
    'bottom-left',
    'bottom-center',
    'bottom-right',
  ];
  for (const position of placements) {
    const html = render(3, 1, { position });
    assert.match(html, new RegExp(`data-position="${position}"`));
    const placement =
      html.match(/data-slot="carousel-indicators"[^>]*class="([^"]+)"/)?.[1] ?? '';
    assert.match(html, /group\/carousel relative flex min-w-0 flex-col/);
    assert.doesNotMatch(placement, /absolute|bg-|backdrop-/);
    assert.match(
      placement,
      position.startsWith('top') ? /order-first mb-2/ : /order-last mt-2/,
    );
    assert.match(
      placement,
      position.endsWith('left')
        ? /self-start/
        : position.endsWith('right')
          ? /self-end/
          : /self-center/,
    );
  }
  assert.match(render(3), /data-position="bottom-center"/);
});

it('lets callers override indicator placement using className', () => {
  const html = render(3, 1, {
    position: 'top-left',
    indicatorClassName: 'fixed bottom-3 left-1/2 order-none mb-0 self-auto',
  });
  const classes =
    html.match(/data-slot="carousel-indicators"[^>]*class="([^"]+)"/)?.[1] ?? '';
  assert.match(classes, /fixed/);
  assert.match(classes, /bottom-3/);
  assert.match(classes, /left-1\/2/);
  assert.doesNotMatch(classes, /order-first|mb-2|self-start/);
});

it('floats translucent arrows inside the image wrapper and keeps controls available to keyboard and touch users', () => {
  const html = render(3, 1);
  assert.match(html, /data-navigation-visibility="hover"/);
  assert.match(html, /group\/carousel/);
  assert.match(html, /absolute top-1\/2/);
  assert.match(html, /left-2/);
  assert.match(html, /right-2/);
  assert.match(html, /bg-background\/60/);
  assert.match(html, /hover:bg-background\/75/);
  assert.match(html, /group-hover\/carousel:opacity-100/);
  assert.match(html, /group-focus-within\/carousel:opacity-100/);
  assert.match(html, /media\(any-pointer:coarse\)/);
  const alwaysVisible = render(3, 1, { navigationVisibility: 'always' });
  assert.match(alwaysVisible, /data-navigation-visibility="always"/);
  assert.doesNotMatch(
    alwaysVisible,
    /group-hover\/carousel:opacity-100|pointer-events-none opacity-0/,
  );
});

it('hides page indicators explicitly without removing slide announcements or navigation', () => {
  const html = render(3, 1, { showIndicators: false });
  assert.doesNotMatch(html, /data-slot="carousel-indicators"|Go to slide|show="/);
  assert.match(html, /data-slot="carousel-status"/);
  assert.match(html, /data-carousel-control="previous"/);
  assert.match(html, /data-carousel-control="next"/);
});

it('exposes hydration-safe visible slide state and honors controlled selection with layout options', () => {
  const html = render(3, 0, { index: 2, align: 'center', containScroll: false });
  assert.match(html, /data-state-index="2" data-state-count="3" data-visible-indexes=""/);
  assert.match(html, /aria-label="Slide 3 of 3"[^>]*data-active="true"/);
  assert.doesNotMatch(html, /containScroll=|align="center"/);
  const bounded = render(3, 0, { index: 25 });
  assert.match(bounded, /data-state-index="2"/);
});
