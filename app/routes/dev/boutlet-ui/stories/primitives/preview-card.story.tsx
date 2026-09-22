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
  { label: '입체 배경', value: 'raised' },
  { label: '옅은 배경', value: 'soft' },
] as const satisfies readonly { label: string; value: PreviewCardAppearance }[];

const sideOptions = [
  { label: '위쪽', value: 'top' },
  { label: '오른쪽', value: 'right' },
  { label: '아래쪽', value: 'bottom' },
  { label: '왼쪽', value: 'left' },
] as const satisfies readonly { label: string; value: PreviewCardSide }[];

const assets = [
  {
    id: 'btc',
    symbol: 'BTC',
    name: '비트코인',
    price: '$108,420',
    change: '+2.8%',
    positive: true,
    href: 'https://bitcoin.org/',
  },
  {
    id: 'eth',
    symbol: 'ETH',
    name: '이더리움',
    price: '$4,320',
    change: '+1.4%',
    positive: true,
    href: 'https://ethereum.org/',
  },
  {
    id: 'sol',
    symbol: 'SOL',
    name: '솔라나',
    price: '$198.40',
    change: '-0.6%',
    positive: false,
    href: 'https://solana.com/',
  },
] as const;

export function PreviewCardStory() {
  const [appearance, setAppearance] = useState<PreviewCardAppearance>('raised');
  const [side, setSide] = useState<PreviewCardSide>('top');
  const [status, setStatus] = useState('미리보기 닫힘');

  return (
    <>
      <StorySection
        title="링크 대상 미리보기"
        description="링크에 마우스를 올리거나 포커스를 이동해 보세요. 링크 대상에서 확인할 정보를 카드로 미리 보여주며, Base UI의 상태 변경 정보도 유지합니다."
      >
        <StoryControls>
          <StorySelectControl<PreviewCardAppearance>
            label="표현 방식"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<PreviewCardSide>
            label="표시 방향"
            options={sideOptions}
            value={side}
            onValueChange={setSide}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid max-w-xl justify-items-center gap-4 text-center">
            <PreviewCard
              onOpenChange={(open, details) => {
                setStatus(`${open ? '열림' : '닫힘'} · ${details.reason}`);
              }}
            >
              <p className="text-sm leading-6 text-muted-foreground">
                포트폴리오를 수정하기 전에{' '}
                <PreviewCardTrigger
                  href="https://bitcoin.org/"
                  target="_blank"
                  rel="noreferrer"
                >
                  비트코인
                </PreviewCardTrigger>{' '}
                의 최신 시장 흐름을 확인하세요.
              </p>

              <PreviewCardContent appearance={appearance} side={side} align="center">
                <div className="flex items-start justify-between gap-4 rounded-[0.6875rem] bg-brand-soft p-3 text-left">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-brand-fg">
                      <ChartNoAxesCombinedIcon aria-hidden="true" className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-brand-text">비트코인</p>
                      <p className="text-xs text-brand-text/75">BTC · 디지털 자산</p>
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
                    탈중앙화 네트워크의 시작이며, 이 포트폴리오에서 가장 큰 비중을
                    차지하는 자산입니다.
                  </p>
                </div>
              </PreviewCardContent>
            </PreviewCard>

            <span className="text-xs font-semibold text-muted-foreground">{status}</span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="외부 열기 버튼과 타입이 지정된 데이터"
        description="여러 링크가 타입이 지정된 handle로 카드 하나를 공유합니다. 활성 링크가 바뀌면 Positioner와 Viewport가 팝업의 크기와 내용을 전환합니다."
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
                                {payload?.symbol} 시장 미리보기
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
