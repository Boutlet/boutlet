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
  { label: '채움', value: 'solid' },
  { label: '옅은 배경', value: 'soft' },
] as const satisfies readonly { label: string; value: TooltipAppearance }[];

const sizeOptions = [
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
] as const satisfies readonly { label: string; value: TooltipSize }[];

const toneOptions = [
  { label: '중립', value: 'neutral' },
  { label: '브랜드', value: 'brand' },
  { label: '주의', value: 'warning' },
  { label: '위험', value: 'danger' },
] as const satisfies readonly { label: string; value: TooltipTone }[];

const sideOptions = [
  { label: '위쪽', value: 'top' },
  { label: '오른쪽', value: 'right' },
  { label: '아래쪽', value: 'bottom' },
  { label: '왼쪽', value: 'left' },
] as const satisfies readonly { label: string; value: TooltipSide }[];

const marketTooltips = [
  { id: 'btc', symbol: 'BTC', summary: '비트코인 시장 개요' },
  { id: 'eth', symbol: 'ETH', summary: '이더리움 활동과 가스비' },
  { id: 'sol', symbol: 'SOL', summary: '솔라나 네트워크 성능' },
] as const;

export function TooltipStory() {
  const [appearance, setAppearance] = useState<TooltipAppearance>('solid');
  const [size, setSize] = useState<TooltipSize>('sm');
  const [tone, setTone] = useState<TooltipTone>('neutral');
  const [side, setSide] = useState<TooltipSide>('top');
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('툴팁 닫힘');

  return (
    <TooltipProvider>
      <StorySection
        title="툴팁 표시 제어"
        description="버튼에 마우스를 올리거나 포커스를 이동해 보세요. 버튼의 접근성 이름을 유지하면서 툴팁으로 보조 설명을 제공합니다."
      >
        <StoryControls>
          <StorySelectControl<TooltipAppearance>
            label="표현 방식"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<TooltipTone>
            label="색상"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<TooltipSize>
            label="크기"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<TooltipSide>
            label="표시 방향"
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
                setStatus(`${nextOpen ? '열림' : '닫힘'} · ${details.reason}`);
              }}
            >
              <TooltipTrigger
                aria-label="지갑 주소 복사"
                render={<Button appearance="ghost" tone="neutral" size="sm" iconOnly />}
              >
                <CopyIcon aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent appearance={appearance} side={side} size={size} tone={tone}>
                지갑 주소 복사
              </TooltipContent>
            </Tooltip>

            <span className="text-xs font-semibold text-muted-foreground">{status}</span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="표시 지연 공유와 색상"
        description="Provider가 마우스 반응 시간을 공유하므로, 인접한 버튼 사이를 이동할 때 첫 표시 지연을 반복하지 않고 설명을 보여줍니다."
      >
        <PreviewCanvas>
          <div className="mx-auto flex w-fit items-center gap-2 rounded-[0.875rem] border border-border bg-surface-raised p-1.5">
            <Tooltip>
              <TooltipTrigger
                aria-label="가격 알림"
                render={<Button appearance="ghost" tone="neutral" size="sm" iconOnly />}
              >
                <BellIcon aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent>가격 알림</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                aria-label="시장 상세 정보"
                render={<Button appearance="ghost" tone="brand" size="sm" iconOnly />}
              >
                <InfoIcon aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent appearance="soft" tone="brand">
                시장 상세 정보
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                aria-label="관심 목록에서 제거"
                render={<Button appearance="ghost" tone="danger" size="sm" iconOnly />}
              >
                <Trash2Icon aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent tone="danger">관심 목록에서 제거</TooltipContent>
            </Tooltip>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="외부 열기 버튼과 전달 데이터"
        description="타입이 지정된 handle 하나로 여러 외부 버튼을 팝업 하나에 연결합니다. 활성 버튼이 바뀌면 Viewport가 내용 전환 효과를 보여줍니다."
      >
        <PreviewCanvas>
          <div className="mx-auto flex flex-wrap items-center justify-center gap-2">
            {marketTooltips.map((market) => (
              <TooltipTrigger
                key={market.id}
                id={`market-tooltip-${market.id}`}
                aria-label={`${market.symbol} 시장 요약`}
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
