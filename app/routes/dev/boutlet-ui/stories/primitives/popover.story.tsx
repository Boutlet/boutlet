import { BellIcon, ChartNoAxesCombinedIcon, InfoIcon, Settings2Icon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import {
  createPopoverHandle,
  Popover,
  PopoverArrow,
  PopoverBackdrop,
  PopoverBody,
  PopoverClose,
  PopoverCloseButton,
  PopoverContent,
  PopoverDescription,
  PopoverFooter,
  PopoverHeader,
  PopoverPopup,
  type PopoverPopupProps,
  PopoverPortal,
  PopoverPositioner,
  PopoverTitle,
  PopoverTrigger,
  PopoverViewport,
} from '~/components/ui/primitives/popover';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type PopoverAppearance = NonNullable<PopoverPopupProps['appearance']>;
type PopoverSide = 'bottom' | 'left' | 'right' | 'top';

type MarketPopoverPayload = {
  symbol: string;
  change: string;
  note: string;
};

const marketPopoverHandle = createPopoverHandle<MarketPopoverPayload>();

const appearanceOptions = [
  { label: 'Raised', value: 'raised' },
  { label: 'Soft', value: 'soft' },
] as const satisfies readonly { label: string; value: PopoverAppearance }[];

const sideOptions = [
  { label: 'Top', value: 'top' },
  { label: 'Right', value: 'right' },
  { label: 'Bottom', value: 'bottom' },
  { label: 'Left', value: 'left' },
] as const satisfies readonly { label: string; value: PopoverSide }[];

const markets = [
  {
    id: 'btc',
    symbol: 'BTC',
    change: '+2.8%',
    note: 'Spot volume is expanding with price.',
  },
  {
    id: 'eth',
    symbol: 'ETH',
    change: '+1.4%',
    note: 'Staking deposits remain above the 30-day average.',
  },
  {
    id: 'sol',
    symbol: 'SOL',
    change: '-0.6%',
    note: 'Short-term momentum cooled after the last session.',
  },
] as const;

export function PopoverStory() {
  const [appearance, setAppearance] = useState<PopoverAppearance>('raised');
  const [side, setSide] = useState<PopoverSide>('bottom');
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('Popover closed');

  return (
    <>
      <StorySection
        title="Anchored content"
        description="Content combines Portal, collision-aware Positioner, Popup, and a 12×6 Arrow while controlled state and change reasons remain available."
      >
        <StoryControls>
          <StorySelectControl<PopoverAppearance>
            label="Appearance"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<PopoverSide>
            label="Side"
            options={sideOptions}
            value={side}
            onValueChange={setSide}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid w-fit justify-items-center gap-4">
            <Popover
              open={open}
              onOpenChange={(nextOpen, details) => {
                setOpen(nextOpen);
                setStatus(`${nextOpen ? 'Opened' : 'Closed'} · ${details.reason}`);
              }}
            >
              <PopoverTrigger appearance="soft" tone="brand">
                <BellIcon aria-hidden="true" />
                Notifications
              </PopoverTrigger>

              <PopoverContent appearance={appearance} side={side} align="center">
                <PopoverCloseButton />
                <PopoverHeader>
                  <PopoverTitle>Market notifications</PopoverTitle>
                  <PopoverDescription>
                    Two alerts need your attention today.
                  </PopoverDescription>
                </PopoverHeader>
                <PopoverBody className="grid gap-2">
                  <div className="rounded-[0.6875rem] bg-brand-soft px-3 py-2 text-brand-text">
                    BTC crossed your weekly target.
                  </div>
                  <div className="rounded-[0.6875rem] bg-neutral-soft px-3 py-2">
                    Portfolio drift reached 4.2%.
                  </div>
                </PopoverBody>
                <PopoverFooter>
                  <PopoverClose appearance="ghost" tone="neutral" size="sm">
                    Dismiss
                  </PopoverClose>
                  <Button size="sm">Review alerts</Button>
                </PopoverFooter>
              </PopoverContent>
            </Popover>

            <span className="text-xs font-semibold text-muted-foreground">{status}</span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Hover opening"
        description="A Popover can opt into hover opening while remaining interactive. Delay and closeDelay are trigger-level Base UI behaviors, not visual timers owned by BUI."
      >
        <PreviewCanvas>
          <div className="mx-auto w-fit">
            <Popover>
              <PopoverTrigger
                appearance="outline"
                tone="neutral"
                openOnHover
                delay={250}
                closeDelay={180}
              >
                <InfoIcon aria-hidden="true" />
                Allocation health
              </PopoverTrigger>
              <PopoverContent appearance="soft" side="top" initialFocus={false}>
                <PopoverHeader className="pr-0">
                  <PopoverTitle>Healthy allocation</PopoverTitle>
                  <PopoverDescription>
                    Your current mix remains inside every target range.
                  </PopoverDescription>
                </PopoverHeader>
                <PopoverBody className="text-xs text-muted-foreground">
                  Last evaluated 4 minutes ago.
                </PopoverBody>
              </PopoverContent>
            </Popover>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Modal anatomy"
        description="Modal Popovers can explicitly add Backdrop and Close. Keeping these parts visible in the anatomy preserves Base UI's focus-trap and touch screen-reader escape contract."
      >
        <PreviewCanvas>
          <div className="mx-auto w-fit">
            <Popover modal>
              <PopoverTrigger appearance="outline" tone="neutral">
                <Settings2Icon aria-hidden="true" />
                Quick settings
              </PopoverTrigger>
              <PopoverPortal>
                <PopoverBackdrop />
                <PopoverPositioner side="top" sideOffset={10}>
                  <PopoverPopup appearance="raised">
                    <PopoverArrow />
                    <PopoverCloseButton />
                    <PopoverHeader>
                      <PopoverTitle>Quick settings</PopoverTitle>
                      <PopoverDescription>
                        This anchored surface limits outside interaction while open.
                      </PopoverDescription>
                    </PopoverHeader>
                    <PopoverFooter>
                      <PopoverClose>Done</PopoverClose>
                    </PopoverFooter>
                  </PopoverPopup>
                </PopoverPositioner>
              </PopoverPortal>
            </Popover>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Detached triggers and typed payload"
        description="Several external triggers share one Popover through a typed handle. Viewport animates content changes when another trigger becomes active."
      >
        <PreviewCanvas>
          <div className="mx-auto flex flex-wrap items-center justify-center gap-2">
            {markets.map((market) => (
              <PopoverTrigger
                key={market.id}
                id={`market-popover-${market.id}`}
                handle={marketPopoverHandle}
                payload={{
                  symbol: market.symbol,
                  change: market.change,
                  note: market.note,
                }}
                appearance="outline"
                tone="neutral"
                size="sm"
              >
                <ChartNoAxesCombinedIcon aria-hidden="true" />
                {market.symbol}
              </PopoverTrigger>
            ))}

            <Popover<MarketPopoverPayload> handle={marketPopoverHandle}>
              {({ payload }) => (
                <PopoverPortal>
                  <PopoverPositioner side="top">
                    <PopoverPopup appearance="soft">
                      <PopoverArrow />
                      <PopoverCloseButton />
                      <PopoverViewport>
                        <div className="grid gap-3">
                          <PopoverHeader>
                            <PopoverTitle>{payload?.symbol ?? 'Market'}</PopoverTitle>
                            <PopoverDescription>
                              Session change · {payload?.change ?? '—'}
                            </PopoverDescription>
                          </PopoverHeader>
                          <PopoverBody>{payload?.note}</PopoverBody>
                        </div>
                      </PopoverViewport>
                    </PopoverPopup>
                  </PopoverPositioner>
                </PopoverPortal>
              )}
            </Popover>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
