import { useState } from 'react';

import {
  DragScrollY,
  type DragScrollYProps,
} from '~/components/ui/patterns/drag-scroll-y';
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
type DragScrollbarVisibility = NonNullable<DragScrollYProps['scrollbar']>;
type ScrollAreaFade = NonNullable<ScrollAreaViewportProps['fade']>;

const sizeOptions = [
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
] as const satisfies readonly { label: string; value: ScrollAreaSize }[];

const toneOptions = [
  { label: '중립', value: 'neutral' },
  { label: '브랜드', value: 'brand' },
] as const satisfies readonly { label: string; value: ScrollAreaTone }[];

const visibilityOptions = [
  { label: '자동', value: 'auto' },
  { label: '스크롤 중에만', value: 'scroll' },
  { label: '항상', value: 'always' },
] as const satisfies readonly { label: string; value: ScrollbarVisibility }[];

const fadeOptions = [
  { label: '없음', value: 'none' },
  { label: '세로', value: 'vertical' },
] as const satisfies readonly { label: string; value: ScrollAreaFade }[];

const activity = [
  ['포트폴리오 동기화 완료', '추적 중인 모든 지갑이 최신 상태입니다.'],
  ['가격 알림 발생', 'BTC가 설정한 기준 가격을 넘었습니다.'],
  ['컬렉션 정리 완료', '컬렉션에 새 자산 124개가 추가되었습니다.'],
  ['계정 연결 완료', '읽기 전용 이더리움 계정이 추가되었습니다.'],
  ['보고서 준비 완료', '주간 수익률 보고서가 준비되었습니다.'],
  ['관심 목록 업데이트', '관심 목록에 시장 3개가 추가되었습니다.'],
  ['보안 점검', '의심스러운 계정 활동이 발견되지 않았습니다.'],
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
      <DragScrollYExample />
      <StorySection
        title="기본 세로 스크롤"
        description="뷰포트는 브라우저의 기본 스크롤 동작을 유지합니다. BUI는 포커스 표시, 겹쳐 표시하는 스크롤바, 손잡이와 가장자리 흐림 효과에 스타일을 적용합니다."
      >
        <StoryControls>
          <StorySelectControl<ScrollAreaSize>
            label="크기"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<ScrollAreaTone>
            label="색상"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<ScrollbarVisibility>
            label="스크롤바 표시"
            options={visibilityOptions}
            value={visibility}
            onValueChange={setVisibility}
          />
          <StorySelectControl<ScrollAreaFade>
            label="가장자리 흐림"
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
                        {index + 1}시간 전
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
        title="가로로 긴 콘텐츠"
        description="가로로 넘치는 내용에도 같은 기본 뷰포트와 손잡이 동작을 사용합니다. 오른쪽에서 왼쪽으로 읽는 방향과 가장자리 흐림도 지원합니다."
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
        title="가로·세로 스크롤과 모서리"
        description="방향마다 스크롤바를 하나씩 추가하고 Corner로 두 스크롤바가 겹치지 않도록 합니다. 각 스크롤바는 독립적으로 설정할 수 있습니다."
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

function DragScrollYExample() {
  const [scrollbar, setScrollbar] = useState<DragScrollbarVisibility>('hidden');
  const [drag, setDrag] = useState('on');
  const [selected, setSelected] = useState<number | null>(null);
  return (
    <StorySection
      title="드래그 세로 스크롤"
      description="휠·터치·키보드와 마우스 드래그를 지원합니다. 가려진 방향은 흐림 효과로 표시하며 드래그 후에는 링크가 선택되지 않습니다."
    >
      <StoryControls>
        <StorySelectControl<DragScrollbarVisibility>
          label="드래그 스크롤바"
          options={[{ label: '숨김', value: 'hidden' }, ...visibilityOptions]}
          value={scrollbar}
          onValueChange={setScrollbar}
        />
        <StorySelectControl
          label="마우스 드래그"
          options={[
            { label: '사용', value: 'on' },
            { label: '사용 안 함', value: 'off' },
          ]}
          value={drag}
          onValueChange={setDrag}
        />
      </StoryControls>
      <PreviewCanvas>
        <DragScrollY
          className="mx-auto h-64 w-full max-w-sm border border-border bg-surface-raised"
          contentClassName="p-4"
          viewportLabel="드래그 스크롤 예시"
          scrollbar={scrollbar}
          drag={drag === 'on'}
        >
          <nav aria-label="목차 예시">
            {Array.from({ length: 16 }, (_, index) => (
              <a
                key={index}
                href={`#scroll-example-${index + 1}`}
                className="block rounded-md px-3 py-3 text-sm text-muted-foreground hover:bg-neutral-soft hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                onClick={(event) => {
                  event.preventDefault();
                  setSelected(index + 1);
                }}
              >
                {index + 1}. 함께 깊이 들여다보는 이야기
              </a>
            ))}
          </nav>
        </DragScrollY>
        <p className="mt-3 text-center text-xs text-muted-foreground" role="status">
          {selected === null
            ? '목차를 클릭하면 선택 결과가 표시됩니다.'
            : `${selected}번 목차를 선택했습니다.`}
        </p>
      </PreviewCanvas>
    </StorySection>
  );
}
