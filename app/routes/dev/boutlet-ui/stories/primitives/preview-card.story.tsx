import { ChartNoAxesCombinedIcon, ExternalLinkIcon } from 'lucide-react';
import { useState } from 'react';

import {
  createPreviewCardHandle,
  PreviewCard,
  PreviewCardArrow,
  PreviewCardContent,
  PreviewCardPopup,
  type PreviewCardPopupProps,
  PreviewCardPortal,
  PreviewCardPositioner,
  PreviewCardTrigger,
  PreviewCardViewport,
} from '~/components/ui/primitives/preview-card';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type PreviewCardAppearance = NonNullable<PreviewCardPopupProps['appearance']>;
type PreviewCardSide = 'bottom' | 'left' | 'right' | 'top';

type AssetPreviewPayload = {
  symbol: string;
  name: string;
  price: string;
  change: string;
  positive: boolean;
};

const assetPreviewHandle = createPreviewCardHandle<AssetPreviewPayload>();

const appearanceOptions = [
  { label: 'Raised', value: 'raised' },
  { label: 'Soft', value: 'soft' },
] as const satisfies readonly { label: string; value: PreviewCardAppearance }[];

const sideOptions = [
  { label: 'Top', value: 'top' },
  { label: 'Right', value: 'right' },
  { label: 'Bottom', value: 'bottom' },
  { label: 'Left', value: 'left' },
] as const satisfies readonly { label: string; value: PreviewCardSide }[];

const assets = [
  {
    id: 'btc',
    symbol: 'BTC',
    name: 'Bitcoin',
    price: '$108,420',
    change: '+2.8%',
    positive: true,
    href: 'https://bitcoin.org/',
  },
  {
    id: 'eth',
    symbol: 'ETH',
    name: 'Ethereum',
    price: '$4,320',
    change: '+1.4%',
    positive: true,
    href: 'https://ethereum.org/',
  },
  {
    id: 'sol',
    symbol: 'SOL',
    name: 'Solana',
    price: '$198.40',
    change: '-0.6%',
    positive: false,
    href: 'https://solana.com/',
  },
] as const;

export function PreviewCardStory() {
  const [appearance, setAppearance] = useState<PreviewCardAppearance>('raised');
  const [side, setSide] = useState<PreviewCardSide>('top');
  const [status, setStatus] = useState('Preview closed');

  return (
    <>
      <StorySection
        title="Destination preview"
        description="Hover or focus the real link. The card previews information that remains available at the destination and preserves Base UI's controlled change details."
      >
        <StoryControls>
          <StorySelectControl<PreviewCardAppearance>
            label="Appearance"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<PreviewCardSide>
            label="Side"
            options={sideOptions}
            value={side}
            onValueChange={setSide}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid max-w-xl justify-items-center gap-4 text-center">
            <PreviewCard
              onOpenChange={(open, details) => {
                setStatus(`${open ? 'Opened' : 'Closed'} · ${details.reason}`);
              }}
            >
              <p className="text-sm leading-6 text-muted-foreground">
                Review the latest market structure for{' '}
                <PreviewCardTrigger
                  href="https://bitcoin.org/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Bitcoin
                </PreviewCardTrigger>{' '}
                before updating this portfolio.
              </p>

              <PreviewCardContent appearance={appearance} side={side} align="center">
                <div className="flex items-start justify-between gap-4 rounded-[0.6875rem] bg-brand-soft p-3 text-left">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-brand-fg">
                      <ChartNoAxesCombinedIcon aria-hidden="true" className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-brand-text">Bitcoin</p>
                      <p className="text-xs text-brand-text/75">BTC · Digital asset</p>
                    </div>
                  </div>
                  <ExternalLinkIcon
                    aria-hidden="true"
                    className="mt-1 size-3.5 shrink-0 text-brand-text"
                  />
                </div>
                <div className="grid gap-1 text-left">
                  <div className="flex items-baseline justify-between gap-4">
                    <strong className="text-lg tracking-[-0.02em]">$108,420</strong>
                    <span className="text-xs font-bold text-brand-text">+2.8%</span>
                  </div>
                  <p className="text-sm leading-5 text-muted-foreground">
                    The original decentralized network and the largest allocation in this
                    portfolio.
                  </p>
                </div>
              </PreviewCardContent>
            </PreviewCard>

            <span className="text-xs font-semibold text-muted-foreground">{status}</span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Detached triggers and typed payload"
        description="Several links share one card through a typed handle. Positioner and Viewport animate the popup's size and content as the active link changes."
      >
        <PreviewCanvas>
          <div className="mx-auto flex flex-wrap items-baseline justify-center gap-x-4 gap-y-2">
            {assets.map((asset) => (
              <PreviewCardTrigger
                key={asset.id}
                id={`asset-preview-${asset.id}`}
                handle={assetPreviewHandle}
                payload={{
                  symbol: asset.symbol,
                  name: asset.name,
                  price: asset.price,
                  change: asset.change,
                  positive: asset.positive,
                }}
                href={asset.href}
                target="_blank"
                rel="noreferrer"
                delay={300}
                closeDelay={180}
              >
                {asset.name}
              </PreviewCardTrigger>
            ))}

            <PreviewCard<AssetPreviewPayload> handle={assetPreviewHandle}>
              {({ payload }) => (
                <PreviewCardPortal>
                  <PreviewCardPositioner side="top">
                    <PreviewCardPopup appearance="soft">
                      <PreviewCardArrow />
                      <PreviewCardViewport>
                        <div className="grid gap-3">
                          <div className="flex items-center justify-between gap-4">
                            <div>
                              <p className="text-sm font-bold">{payload?.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {payload?.symbol} market preview
                              </p>
                            </div>
                            <ChartNoAxesCombinedIcon
                              aria-hidden="true"
                              className="size-4 text-brand-text"
                            />
                          </div>
                          <div className="flex items-baseline justify-between gap-4 border-t border-border pt-3">
                            <strong className="tracking-[-0.01em]">
                              {payload?.price}
                            </strong>
                            <span
                              className={
                                payload?.positive
                                  ? 'text-xs font-bold text-brand-text'
                                  : 'text-xs font-bold text-danger-text'
                              }
                            >
                              {payload?.change}
                            </span>
                          </div>
                        </div>
                      </PreviewCardViewport>
                    </PreviewCardPopup>
                  </PreviewCardPositioner>
                </PreviewCardPortal>
              )}
            </PreviewCard>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
