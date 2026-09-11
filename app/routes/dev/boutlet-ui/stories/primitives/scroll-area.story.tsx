import { useState } from 'react';

import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaCorner,
  type ScrollAreaProps,
  ScrollAreaScrollbar,
  type ScrollAreaScrollbarProps,
  ScrollAreaThumb,
  ScrollAreaViewport,
  type ScrollAreaViewportProps,
} from '~/components/ui/primitives/scroll-area';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type ScrollAreaSize = NonNullable<ScrollAreaProps['size']>;
type ScrollAreaTone = NonNullable<ScrollAreaProps['tone']>;
type ScrollbarVisibility = NonNullable<ScrollAreaScrollbarProps['visibility']>;
type ScrollAreaFade = NonNullable<ScrollAreaViewportProps['fade']>;

const sizeOptions = [
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
] as const satisfies readonly { label: string; value: ScrollAreaSize }[];

const toneOptions = [
  { label: 'Neutral', value: 'neutral' },
  { label: 'Brand', value: 'brand' },
] as const satisfies readonly { label: string; value: ScrollAreaTone }[];

const visibilityOptions = [
  { label: 'Auto', value: 'auto' },
  { label: 'While scrolling', value: 'scroll' },
  { label: 'Always', value: 'always' },
] as const satisfies readonly { label: string; value: ScrollbarVisibility }[];

const fadeOptions = [
  { label: 'None', value: 'none' },
  { label: 'Vertical', value: 'vertical' },
] as const satisfies readonly { label: string; value: ScrollAreaFade }[];

const activity = [
  ['Portfolio synced', 'All tracked wallets are up to date.'],
  ['Price alert triggered', 'BTC moved above the configured threshold.'],
  ['Collection indexed', '124 new assets were added to the collection.'],
  ['Account connected', 'A read-only Ethereum account was added.'],
  ['Report prepared', 'The weekly performance report is ready.'],
  ['Watchlist updated', 'Three markets were added to your watchlist.'],
  ['Security review', 'No unusual account activity was found.'],
] as const;

const markets = [
  ['BTC', '$112,480', '+2.8%'],
  ['ETH', '$4,612', '+1.4%'],
  ['SOL', '$238.10', '+4.2%'],
  ['BNB', '$842.30', '-0.6%'],
  ['XRP', '$3.08', '+0.9%'],
  ['DOGE', '$0.31', '+3.1%'],
] as const;

export function ScrollAreaStory() {
  const [size, setSize] = useState<ScrollAreaSize>('md');
  const [tone, setTone] = useState<ScrollAreaTone>('neutral');
  const [visibility, setVisibility] = useState<ScrollbarVisibility>('auto');
  const [fade, setFade] = useState<ScrollAreaFade>('vertical');

  return (
    <>
      <StorySection
        title="Vertical native scrolling"
        description="The viewport remains a native scroll container. BUI styles only its focus treatment, overlay scrollbar, thumb, and optional edge fade."
      >
        <StoryControls>
          <StorySelectControl<ScrollAreaSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<ScrollAreaTone>
            label="Tone"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<ScrollbarVisibility>
            label="Scrollbar"
            options={visibilityOptions}
            value={visibility}
            onValueChange={setVisibility}
          />
          <StorySelectControl<ScrollAreaFade>
            label="Edge fade"
            options={fadeOptions}
            value={fade}
            onValueChange={setFade}
          />
        </StoryControls>

        <PreviewCanvas>
          <ScrollArea
            className="mx-auto h-72 w-full max-w-lg border border-border bg-surface-raised shadow-[0_14px_38px_-28px_rgb(15_23_42/0.5)]"
            size={size}
            tone={tone}
            overflowEdgeThreshold={{ yStart: 8, yEnd: 8 }}
          >
            <ScrollAreaViewport fade={fade}>
              <ScrollAreaContent className="grid gap-1 p-3 pr-6">
                {activity.map(([title, description], index) => (
                  <article
                    key={title}
                    className="rounded-[0.625rem] px-3 py-3 transition-colors hover:bg-neutral-soft/65"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="size-1.5 shrink-0 rounded-full bg-brand"
                      />
                      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
                      <time className="ml-auto text-[0.6875rem] font-medium text-muted-foreground">
                        {index + 1}h
                      </time>
                    </div>
                    <p className="mt-1 pl-3.5 text-xs leading-5 text-muted-foreground">
                      {description}
                    </p>
                  </article>
                ))}
              </ScrollAreaContent>
            </ScrollAreaViewport>
            <ScrollAreaScrollbar visibility={visibility}>
              <ScrollAreaThumb />
            </ScrollAreaScrollbar>
          </ScrollArea>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Horizontal content"
        description="Horizontal overflow uses the same native viewport and thumb behavior, including RTL-aware positioning and edge fade."
      >
        <PreviewCanvas>
          <ScrollArea
            className="mx-auto h-40 w-full max-w-3xl border border-border bg-surface-raised"
            size="lg"
            tone="brand"
          >
            <ScrollAreaViewport fade="horizontal">
              <ScrollAreaContent className="flex h-full w-max items-center gap-3 p-4 pb-6">
                {markets.map(([symbol, price, change]) => (
                  <article
                    key={symbol}
                    className="w-36 shrink-0 rounded-xl border border-border bg-surface px-4 py-3 shadow-[0_8px_24px_-20px_rgb(15_23_42/0.5)]"
                  >
                    <p className="text-xs font-bold tracking-[0.05em] text-muted-foreground">
                      {symbol}
                    </p>
                    <p className="mt-2 text-lg font-black tracking-[-0.025em] text-foreground">
                      {price}
                    </p>
                    <p
                      className={
                        change.startsWith('+')
                          ? 'mt-1 text-xs font-semibold text-brand-text'
                          : 'mt-1 text-xs font-semibold text-danger-text'
                      }
                    >
                      {change}
                    </p>
                  </article>
                ))}
              </ScrollAreaContent>
            </ScrollAreaViewport>
            <ScrollAreaScrollbar orientation="horizontal" visibility="always">
              <ScrollAreaThumb />
            </ScrollAreaScrollbar>
          </ScrollArea>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Both axes and corner"
        description="Render one scrollbar per axis and add Corner so their tracks never overlap. Scrollbar parts stay independently configurable."
      >
        <PreviewCanvas>
          <ScrollArea className="mx-auto h-80 w-full max-w-xl border border-border bg-surface-raised">
            <ScrollAreaViewport>
              <ScrollAreaContent className="p-4 pr-6 pb-6">
                <div className="grid grid-cols-[repeat(8,6rem)] gap-3">
                  {Array.from({ length: 48 }, (_, index) => (
                    <div
                      key={index}
                      className="flex aspect-square items-center justify-center rounded-xl border border-border bg-neutral-soft/55 text-sm font-bold text-muted-foreground"
                    >
                      {index + 1}
                    </div>
                  ))}
                </div>
              </ScrollAreaContent>
            </ScrollAreaViewport>
            <ScrollAreaScrollbar>
              <ScrollAreaThumb />
            </ScrollAreaScrollbar>
            <ScrollAreaScrollbar orientation="horizontal">
              <ScrollAreaThumb />
            </ScrollAreaScrollbar>
            <ScrollAreaCorner />
          </ScrollArea>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
