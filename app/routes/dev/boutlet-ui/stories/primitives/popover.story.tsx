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
import { Switch } from '~/components/ui/primitives/switch';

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
  { label: '입체 배경', value: 'raised' },
  { label: '옅은 배경', value: 'soft' },
] as const satisfies readonly { label: string; value: PopoverAppearance }[];

const sideOptions = [
  { label: '위쪽', value: 'top' },
  { label: '오른쪽', value: 'right' },
  { label: '아래쪽', value: 'bottom' },
  { label: '왼쪽', value: 'left' },
] as const satisfies readonly { label: string; value: PopoverSide }[];

const highlightPaddingOptions = [
  { label: '버튼에 맞춤 (0px)', value: '0' },
  { label: '좁게 (2px)', value: '2' },
  { label: '기본 (4px)', value: '4' },
  { label: '넓게 (8px)', value: '8' },
] as const;

type HighlightPadding = (typeof highlightPaddingOptions)[number]['value'];

const markets = [
  {
    id: 'btc',
    symbol: 'BTC',
    change: '+2.8%',
    note: '가격 상승과 함께 현물 거래량이 증가하고 있습니다.',
  },
  {
    id: 'eth',
    symbol: 'ETH',
    change: '+1.4%',
    note: '스테이킹 예치량이 30일 평균을 웃돌고 있습니다.',
  },
  {
    id: 'sol',
    symbol: 'SOL',
    change: '-0.6%',
    note: '이전 거래 이후 단기 상승세가 둔화되었습니다.',
  },
] as const;

export function PopoverStory() {
  const [appearance, setAppearance] = useState<PopoverAppearance>('raised');
  const [side, setSide] = useState<PopoverSide>('bottom');
  const [open, setOpen] = useState(false);
  const [highlightTrigger, setHighlightTrigger] = useState(true);
  const [highlightPadding, setHighlightPadding] = useState<HighlightPadding>('4');
  const [status, setStatus] = useState('팝오버 닫힘');

  return (
    <>
      <StorySection
        title="기준 요소에 연결된 콘텐츠"
        description="Content는 Portal, 화면 경계를 고려하는 Positioner, Popup, 12×6 크기의 Arrow를 조합합니다. 열림 상태와 변경 이유도 확인할 수 있습니다."
      >
        <StoryControls>
          <StorySelectControl<PopoverAppearance>
            label="표현 방식"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<PopoverSide>
            label="표시 방향"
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
                setStatus(`${nextOpen ? '열림' : '닫힘'} · ${details.reason}`);
              }}
            >
              <PopoverTrigger appearance="soft" tone="brand">
                <BellIcon aria-hidden="true" />
                알림
              </PopoverTrigger>

              <PopoverContent appearance={appearance} side={side} align="center">
                <PopoverCloseButton label="닫기" />
                <PopoverHeader>
                  <PopoverTitle>시장 알림</PopoverTitle>
                  <PopoverDescription>
                    오늘 확인할 알림이 2개 있습니다.
                  </PopoverDescription>
                </PopoverHeader>
                <PopoverBody className="grid gap-2">
                  <div className="rounded-[0.6875rem] bg-brand-soft px-3 py-2 text-brand-text">
                    BTC가 주간 목표 가격을 넘었습니다.
                  </div>
                  <div className="rounded-[0.6875rem] bg-neutral-soft px-3 py-2">
                    포트폴리오의 목표 비중과 실제 비중 차이가 4.2%에 도달했습니다.
                  </div>
                </PopoverBody>
                <PopoverFooter>
                  <PopoverClose appearance="ghost" tone="neutral" size="sm">
                    닫기
                  </PopoverClose>
                  <Button size="sm">알림 확인</Button>
                </PopoverFooter>
              </PopoverContent>
            </Popover>

            <span className="text-xs font-semibold text-muted-foreground">{status}</span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="마우스를 올려 열기"
        description="마우스를 올렸을 때 팝오버가 열리도록 설정할 수 있으며, 안쪽 콘텐츠도 조작할 수 있습니다. 열기·닫기 지연은 Base UI Trigger의 delay와 closeDelay로 설정합니다."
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
                자산 배분 상태
              </PopoverTrigger>
              <PopoverContent appearance="soft" side="top" initialFocus={false}>
                <PopoverHeader className="pr-0">
                  <PopoverTitle>안정적인 자산 배분</PopoverTitle>
                  <PopoverDescription>
                    현재 자산 비중이 모두 목표 범위 안에 있습니다.
                  </PopoverDescription>
                </PopoverHeader>
                <PopoverBody className="text-xs text-muted-foreground">
                  4분 전에 확인했습니다.
                </PopoverBody>
              </PopoverContent>
            </Popover>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="모달 구성 요소"
        description="버튼 함께 강조를 켜면 Backdrop이 활성 버튼 영역을 비워, 버튼과 사용 안내가 함께 선명하게 보입니다. 강조 여백을 0px로 선택하면 버튼에 맞추고, 더 큰 값을 선택하면 주변에 여유를 둡니다. 끄면 일반 모달 배경으로 표시합니다. 바깥 영역의 조작 제한과 닫기 동작은 유지됩니다."
      >
        <StoryControls>
          <label htmlFor="popover-highlight-trigger" className="text-sm font-semibold">
            버튼 함께 강조
          </label>
          <Switch
            id="popover-highlight-trigger"
            checked={highlightTrigger}
            onCheckedChange={setHighlightTrigger}
          />
          <StorySelectControl<HighlightPadding>
            label="강조 여백"
            options={highlightPaddingOptions}
            value={highlightPadding}
            onValueChange={setHighlightPadding}
          />
        </StoryControls>
        <PreviewCanvas>
          <div className="mx-auto w-fit">
            <Popover modal>
              <PopoverTrigger appearance="outline" tone="neutral">
                <Settings2Icon aria-hidden="true" />
                빠른 설정
              </PopoverTrigger>
              <PopoverPortal>
                <PopoverBackdrop
                  highlightTrigger={
                    highlightTrigger ? { padding: Number(highlightPadding) } : false
                  }
                />
                <PopoverPositioner side="top" sideOffset={10}>
                  <PopoverPopup appearance="raised">
                    <PopoverArrow />
                    <PopoverCloseButton label="닫기" />
                    <PopoverHeader>
                      <PopoverTitle>빠른 설정</PopoverTitle>
                      <PopoverDescription>
                        {highlightTrigger
                          ? '이 버튼에서 알림과 화면 표시를 설정할 수 있습니다. 강조된 버튼을 다시 누르거나 완료를 눌러 안내를 닫으세요.'
                          : '이 팝오버가 열린 동안에는 바깥 영역을 조작할 수 없습니다.'}
                      </PopoverDescription>
                    </PopoverHeader>
                    <PopoverFooter>
                      <PopoverClose>완료</PopoverClose>
                    </PopoverFooter>
                  </PopoverPopup>
                </PopoverPositioner>
              </PopoverPortal>
            </Popover>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="외부 열기 버튼과 타입이 지정된 데이터"
        description="여러 외부 버튼이 타입이 지정된 handle로 하나의 Popover를 공유합니다. 활성 버튼이 바뀌면 Viewport가 내용 전환 효과를 보여줍니다."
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
                      <PopoverCloseButton label="닫기" />
                      <PopoverViewport>
                        <div className="grid gap-3">
                          <PopoverHeader>
                            <PopoverTitle>{payload?.symbol ?? '시장'}</PopoverTitle>
                            <PopoverDescription>
                              현재 세션 변동 · {payload?.change ?? '—'}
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
