import { BellIcon, CopyIcon, InfoIcon, LineChartIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import {
  createTooltipHandle,
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipPopup,
  type TooltipPopupProps,
  TooltipPortal,
  TooltipPositioner,
  TooltipProvider,
  TooltipTrigger,
  TooltipViewport,
} from '~/components/ui/primitives/tooltip';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type TooltipAppearance = NonNullable<TooltipPopupProps['appearance']>;
type TooltipSize = NonNullable<TooltipPopupProps['size']>;
type TooltipTone = NonNullable<TooltipPopupProps['tone']>;
type TooltipSide = 'bottom' | 'left' | 'right' | 'top';

type MarketTooltipPayload = {
  symbol: string;
  summary: string;
};

const marketTooltipHandle = createTooltipHandle<MarketTooltipPayload>();

const appearanceOptions = [
  { label: 'Solid', value: 'solid' },
  { label: 'Soft', value: 'soft' },
] as const satisfies readonly { label: string; value: TooltipAppearance }[];

const sizeOptions = [
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
] as const satisfies readonly { label: string; value: TooltipSize }[];

const toneOptions = [
  { label: 'Neutral', value: 'neutral' },
  { label: 'Brand', value: 'brand' },
  { label: 'Warning', value: 'warning' },
  { label: 'Danger', value: 'danger' },
] as const satisfies readonly { label: string; value: TooltipTone }[];

const sideOptions = [
  { label: 'Top', value: 'top' },
  { label: 'Right', value: 'right' },
  { label: 'Bottom', value: 'bottom' },
  { label: 'Left', value: 'left' },
] as const satisfies readonly { label: string; value: TooltipSide }[];

const marketTooltips = [
  { id: 'btc', symbol: 'BTC', summary: 'Bitcoin market overview' },
  { id: 'eth', symbol: 'ETH', summary: 'Ethereum activity and gas' },
  { id: 'sol', symbol: 'SOL', summary: 'Solana network performance' },
] as const;

export function TooltipStory() {
  const [appearance, setAppearance] = useState<TooltipAppearance>('solid');
  const [size, setSize] = useState<TooltipSize>('sm');
  const [tone, setTone] = useState<TooltipTone>('neutral');
  const [side, setSide] = useState<TooltipSide>('top');
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('Tooltip closed');

  return (
    <TooltipProvider>
      <StorySection
        title="Controlled label"
        description="Hover or focus the trigger. The trigger keeps its own accessible name while the tooltip provides a supplementary visual label."
      >
        <StoryControls>
          <StorySelectControl<TooltipAppearance>
            label="Appearance"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<TooltipTone>
            label="Tone"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<TooltipSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<TooltipSide>
            label="Side"
            options={sideOptions}
            value={side}
            onValueChange={setSide}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid w-fit justify-items-center gap-4">
            <Tooltip
              open={open}
              onOpenChange={(nextOpen, details) => {
                setOpen(nextOpen);
                setStatus(`${nextOpen ? 'Opened' : 'Closed'} · ${details.reason}`);
              }}
            >
              <TooltipTrigger
                aria-label="Copy wallet address"
                render={
                  <Button
                    appearance="ghost"
                    tone="neutral"
                    size="sm"
                    className="w-8 px-0"
                  />
                }
              >
                <CopyIcon aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent appearance={appearance} side={side} size={size} tone={tone}>
                Copy wallet address
              </TooltipContent>
            </Tooltip>

            <span className="text-xs font-semibold text-muted-foreground">{status}</span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Provider delay and visual tones"
        description="The provider shares hover timing so moving across adjacent controls can reveal their labels without repeating the initial delay."
      >
        <PreviewCanvas>
          <div className="mx-auto flex w-fit items-center gap-2 rounded-[0.875rem] border border-border bg-surface-raised p-1.5">
            <Tooltip>
              <TooltipTrigger
                aria-label="Price alerts"
                render={
                  <Button
                    appearance="ghost"
                    tone="neutral"
                    size="sm"
                    className="w-8 px-0"
                  />
                }
              >
                <BellIcon aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent>Price alerts</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                aria-label="Market details"
                render={
                  <Button
                    appearance="ghost"
                    tone="brand"
                    size="sm"
                    className="w-8 px-0"
                  />
                }
              >
                <InfoIcon aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent appearance="soft" tone="brand">
                Market details
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                aria-label="Remove from watchlist"
                render={
                  <Button
                    appearance="ghost"
                    tone="danger"
                    size="sm"
                    className="w-8 px-0"
                  />
                }
              >
                <Trash2Icon aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent tone="danger">Remove from watchlist</TooltipContent>
            </Tooltip>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Detached triggers and payload"
        description="One typed handle connects several external triggers to a shared popup. Viewport animates content changes between active triggers."
      >
        <PreviewCanvas>
          <div className="mx-auto flex flex-wrap items-center justify-center gap-2">
            {marketTooltips.map((market) => (
              <TooltipTrigger
                key={market.id}
                id={`market-tooltip-${market.id}`}
                aria-label={`${market.symbol} market summary`}
                handle={marketTooltipHandle}
                payload={{ symbol: market.symbol, summary: market.summary }}
                render={<Button appearance="outline" tone="neutral" size="sm" />}
              >
                <LineChartIcon aria-hidden="true" />
                {market.symbol}
              </TooltipTrigger>
            ))}

            <Tooltip<MarketTooltipPayload> handle={marketTooltipHandle}>
              {({ payload }) => (
                <TooltipPortal>
                  <TooltipPositioner className="h-(--positioner-height) w-(--positioner-width)">
                    <TooltipPopup appearance="soft" tone="brand" size="md">
                      <TooltipArrow />
                      <TooltipViewport>
                        {payload && (
                          <span className="block whitespace-nowrap">
                            <strong>{payload.symbol}</strong> · {payload.summary}
                          </span>
                        )}
                      </TooltipViewport>
                    </TooltipPopup>
                  </TooltipPositioner>
                </TooltipPortal>
              )}
            </Tooltip>
          </div>
        </PreviewCanvas>
      </StorySection>
    </TooltipProvider>
  );
}
