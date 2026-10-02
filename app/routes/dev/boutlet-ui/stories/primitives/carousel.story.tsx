import { useId, useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import {
  Carousel,
  CarouselCounter,
  CarouselIndicators,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  CarouselTrack,
  CarouselViewport,
} from '~/components/ui/primitives/carousel';
import { Input } from '~/components/ui/primitives/input';
import { UiLocaleProvider } from '~/lib/i18n';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type NavigationVisibility = 'hover' | 'always' | 'responsive';
type Alignment = 'start' | 'center' | 'end';
type Containment = 'trimSnaps' | 'keepSnaps' | 'false';
type SlideSizing = 'full' | 'mixed' | 'narrow';
type PaginationPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';
type StoryLanguage = 'ko' | 'en' | 'ja';

const slideSurfaces = ['bg-brand-soft', 'bg-neutral-soft', 'bg-warning-soft'] as const;

export function CarouselStory() {
  const [slideCount, setSlideCount] = useState('8');
  const [width, setWidth] = useState('480');
  const [showIndicators, setShowIndicators] = useState(true);
  const [paginationPosition, setPaginationPosition] =
    useState<PaginationPosition>('bottom-center');
  const [showCounter, setShowCounter] = useState(false);
  const [navigationVisibility, setNavigationVisibility] =
    useState<NavigationVisibility>('hover');
  const [alignment, setAlignment] = useState<Alignment>('start');
  const [edgeAligned, setEdgeAligned] = useState(false);
  const [containment, setContainment] = useState<Containment>('trimSnaps');
  const [slideSizing, setSlideSizing] = useState<SlideSizing>('mixed');
  const [language, setLanguage] = useState<StoryLanguage>('ko');
  const [draggable, setDraggable] = useState(true);
  const [index, setIndex] = useState(0);
  const count = Number(slideCount);

  return (
    <>
      <StorySection
        title="제어형 Carousel"
        description="비율이 다른 카드의 옆 내용을 살짝 보이게 하거나, 한 장씩 전체 폭으로 표시합니다. 반투명 좌우 이동 버튼은 콘텐츠 가운데에 겹쳐집니다. 반응형 표시를 선택하면 모바일에서는 숨기고, 태블릿에서는 항상, 데스크톱에서는 hover·키보드 포커스 때 표시합니다. 페이지 표시는 콘텐츠 밖에 배치하거나 숨길 수 있습니다. 첫 장의 이전 버튼과 마지막 장의 다음 버튼은 숨겨집니다. 양끝 맞춤을 켜면 첫 장은 시작, 마지막 장은 끝에 맞추고 중간은 가운데에 배치하되 경계에서 여백이 생기지 않도록 보정합니다."
      >
        <StoryControls>
          <StorySelectControl
            label="슬라이드 수"
            options={['1', '3', '8', '20'].map((value) => ({
              label: `${value}장`,
              value,
            }))}
            value={slideCount}
            onValueChange={(value) => {
              setSlideCount(value);
              setIndex((current) => Math.min(current, Number(value) - 1));
            }}
          />
          <StorySelectControl
            label="미리보기 폭"
            options={['280', '480', '720'].map((value) => ({
              label: `${value}px`,
              value,
            }))}
            value={width}
            onValueChange={setWidth}
          />
          <StorySelectControl<SlideSizing>
            label="슬라이드 폭"
            options={[
              { label: '혼합 폭 · 옆 카드 보이기', value: 'mixed' },
              { label: '한 장씩 전체 폭', value: 'full' },
              { label: '좁은 카드 · 짧은 트랙 확인', value: 'narrow' },
            ]}
            value={slideSizing}
            onValueChange={setSlideSizing}
          />
          <StorySelectControl<NavigationVisibility>
            label="좌우 버튼 표시"
            options={[
              { label: 'Hover · 포커스 시', value: 'hover' },
              { label: '항상 표시', value: 'always' },
              {
                label: '반응형 · 모바일 숨김 / 태블릿 표시 / 데스크톱 hover',
                value: 'responsive',
              },
            ]}
            value={navigationVisibility}
            onValueChange={setNavigationVisibility}
          />
          <StorySelectControl<Alignment>
            label="슬라이드 정렬"
            options={[
              { label: '시작', value: 'start' },
              { label: '가운데', value: 'center' },
              { label: '끝', value: 'end' },
            ]}
            value={alignment}
            onValueChange={setAlignment}
          />
          <Button
            appearance="soft"
            tone="neutral"
            aria-pressed={edgeAligned}
            onClick={() => setEdgeAligned((current) => !current)}
          >
            양끝 맞춤: {edgeAligned ? '사용' : '사용 안 함'}
          </Button>
          <StorySelectControl<Containment>
            label="끝 여백 처리"
            options={[
              { label: '여백 제거 · trimSnaps', value: 'trimSnaps' },
              { label: '이동 위치 유지 · keepSnaps', value: 'keepSnaps' },
              { label: '여백 허용 · false', value: 'false' },
            ]}
            value={containment}
            onValueChange={setContainment}
          />
          <Button
            appearance="soft"
            tone="neutral"
            aria-pressed={showIndicators}
            onClick={() => setShowIndicators((current) => !current)}
          >
            페이지 표시: {showIndicators ? '표시' : '숨김'}
          </Button>
          <StorySelectControl<PaginationPosition>
            label="페이지 표시 위치"
            options={[
              { label: '위 · 왼쪽', value: 'top-left' },
              { label: '위 · 가운데', value: 'top-center' },
              { label: '위 · 오른쪽', value: 'top-right' },
              { label: '아래 · 왼쪽', value: 'bottom-left' },
              { label: '아래 · 가운데', value: 'bottom-center' },
              { label: '아래 · 오른쪽', value: 'bottom-right' },
            ]}
            value={paginationPosition}
            onValueChange={setPaginationPosition}
          />
          <Button
            appearance="soft"
            tone="neutral"
            aria-pressed={showCounter}
            onClick={() => setShowCounter((current) => !current)}
          >
            장수: {showCounter ? '표시' : '숨김'}
          </Button>
          <StorySelectControl<StoryLanguage>
            label="컨트롤 언어"
            options={[
              { label: '한국어', value: 'ko' },
              { label: 'English', value: 'en' },
              { label: '日本語', value: 'ja' },
            ]}
            value={language}
            onValueChange={setLanguage}
          />
          <Button
            appearance="soft"
            tone="neutral"
            aria-pressed={draggable}
            onClick={() => setDraggable((current) => !current)}
          >
            드래그: {draggable ? '사용' : '사용 안 함'}
          </Button>
          <div className="flex gap-2">
            <Button
              size="sm"
              appearance="outline"
              tone="neutral"
              onClick={() => setIndex(0)}
            >
              첫 장
            </Button>
            <Button
              size="sm"
              appearance="outline"
              tone="neutral"
              onClick={() => setIndex(count - 1)}
            >
              마지막 장
            </Button>
          </div>
        </StoryControls>

        <PreviewCanvas>
          <UiLocaleProvider language={language}>
            <Carousel
              index={index}
              onIndexChange={setIndex}
              count={count}
              draggable={draggable}
              navigationVisibility={navigationVisibility}
              align={alignment}
              edgeAligned={edgeAligned}
              containScroll={containment === 'false' ? false : containment}
              label="워크숍 슬라이드"
              className="mx-auto w-full rounded-2xl focus-visible:ring-2 focus-visible:ring-brand"
              style={{ maxWidth: Number(width) }}
            >
              <div className="relative min-w-0">
                <CarouselViewport className="rounded-xl border border-border">
                  <CarouselTrack className={slideSizing !== 'full' ? 'gap-3' : undefined}>
                    {Array.from({ length: count }, (_, slideIndex) => (
                      <CarouselItem
                        key={slideIndex}
                        index={slideIndex}
                        style={{
                          flexBasis:
                            slideSizing === 'narrow'
                              ? '22%'
                              : slideSizing === 'mixed'
                                ? ['82%', '58%', '70%'][slideIndex % 3]
                                : '100%',
                        }}
                      >
                        <div
                          className={`flex h-72 flex-col items-center justify-center gap-3 px-8 pt-6 pb-12 ${slideSurfaces[slideIndex % slideSurfaces.length]}`}
                        >
                          <span className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
                            Slide
                          </span>
                          <strong className="text-5xl font-black tabular-nums">
                            {String(slideIndex + 1).padStart(2, '0')}
                          </strong>
                          <p className="text-center text-sm text-muted-foreground">
                            이미지·카드·콘텐츠를 자유롭게 조합하세요.
                          </p>
                        </div>
                      </CarouselItem>
                    ))}
                  </CarouselTrack>
                </CarouselViewport>
                <CarouselPrevious />
                <CarouselNext />
                <CarouselCounter
                  show={showCounter}
                  className="absolute top-3 right-3 z-10 rounded-full bg-background/85 px-2 py-1 text-xs text-muted-foreground"
                />
              </div>
              <CarouselIndicators show={showIndicators} position={paginationPosition} />
            </Carousel>
          </UiLocaleProvider>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            외부 상태: index {index} · {count}개 중 {index + 1}번째
          </p>
        </PreviewCanvas>
      </StorySection>

      <UncontrolledCarouselExample />

      <StorySection
        title="조합과 옵션"
        description="Carousel은 미디어 데이터와 독립적인 primitive입니다. 포스트의 이미지·NSFW·번역 처리 예시는 Post → Image Carousel에서 확인할 수 있습니다."
      >
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-xs leading-5">
            <thead className="border-b border-border bg-neutral-soft">
              <tr>
                <th className="px-4 py-3">구성 / 옵션</th>
                <th className="px-4 py-3">역할</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {[
                [
                  'Carousel → Viewport → Track → Item',
                  '각 Item에 0부터 시작하는 index를 지정합니다.',
                ],
                ['count', 'SSR에서도 슬라이드 수와 버튼 상태를 즉시 표시합니다.'],
                ['index + onIndexChange', '외부 상태에서 선택한 슬라이드를 제어합니다.'],
                ['defaultIndex', '비제어형의 처음 선택한 슬라이드를 설정합니다.'],
                [
                  'draggable',
                  '드래그·스와이프를 켜거나 끕니다. 버튼과 키보드는 계속 동작합니다.',
                ],
                [
                  'Previous / Next / Indicators / Counter',
                  '필요한 이동 버튼과 위치 표시를 조합합니다.',
                ],
                [
                  'navigationVisibility',
                  '기본 hover: hover·포커스 시 표시합니다. always: 항상 표시합니다. responsive: 모바일에서는 숨기고, 태블릿(800px 이상)에서는 항상, 데스크톱(1280px 이상)에서는 hover·포커스 시 표시합니다.',
                ],
                [
                  'align / containScroll',
                  '가변 폭 슬라이드의 정렬과 끝 여백 처리를 선택합니다.',
                ],
                [
                  'edgeAligned',
                  '기본값 false입니다. true이면 양끝에 맞추고 중간은 가운데에 배치합니다. 좁거나 짧은 트랙은 경계를 보정하면서 각 슬라이드 index를 유지합니다.',
                ],
                [
                  'Indicators position',
                  '콘텐츠 밖의 위·아래 × 왼쪽·가운데·오른쪽 6개 위치입니다. 활성 페이지는 pill로 강조합니다.',
                ],
                [
                  'Indicators show',
                  '기본값 true입니다. false일 때 페이지 표시와 공간을 숨깁니다.',
                ],
                [
                  'Counter show',
                  '기본값 false로 장수를 숨깁니다. true일 때만 표시합니다.',
                ],
                [
                  'Item style.flexBasis',
                  '전체 폭 또는 서로 다른 폭으로 다음 슬라이드를 살짝 보여줍니다.',
                ],
                ['label / aria-label', 'Carousel의 접근성 이름을 지정합니다.'],
                [
                  'prefers-reduced-motion',
                  '시스템의 모션 줄이기 설정에 따라 즉시 이동합니다.',
                ],
              ].map(([option, description]) => (
                <tr key={option}>
                  <td className="px-4 py-3 font-mono text-foreground">{option}</td>
                  <td className="px-4 py-3 text-muted-foreground">{description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </StorySection>
    </>
  );
}

function UncontrolledCarouselExample() {
  const inputId = useId();
  const [selected, setSelected] = useState(1);
  const [confirmed, setConfirmed] = useState<number | null>(null);

  return (
    <StorySection
      title="비제어형과 입력 요소"
      description="defaultIndex=1로 두 번째 카드에서 시작하고 좌우 버튼을 항상 표시합니다. 입력창 안에서 방향키·Home·End를 눌러도 슬라이드가 바뀌지 않습니다. 비활성 슬라이드의 입력창은 Tab 포커스에서 제외됩니다."
    >
      <PreviewCanvas>
        <Carousel
          defaultIndex={1}
          navigationVisibility="always"
          count={3}
          onIndexChange={setSelected}
          label="슬라이드 안의 입력 요소"
          className="mx-auto max-w-md rounded-2xl focus-visible:ring-2 focus-visible:ring-brand"
        >
          <div className="relative min-w-0">
            <CarouselViewport className="rounded-xl border border-border bg-background">
              <CarouselTrack>
                {Array.from({ length: 3 }, (_, index) => (
                  <CarouselItem key={index} index={index}>
                    <div className="grid gap-4 px-10 pt-6 pb-14">
                      <h3 className="font-bold">카드 {index + 1}</h3>
                      <label
                        htmlFor={`${inputId}-${index}`}
                        className="grid gap-2 text-xs font-medium"
                      >
                        슬라이드 메모
                        <Input
                          id={`${inputId}-${index}`}
                          placeholder="이 카드에 대한 메모"
                        />
                      </label>
                      <Button
                        className="justify-self-start"
                        size="sm"
                        onClick={() => setConfirmed(index + 1)}
                      >
                        이 카드 확인
                      </Button>
                    </div>
                  </CarouselItem>
                ))}
              </CarouselTrack>
            </CarouselViewport>
            <CarouselPrevious />
            <CarouselNext />
            <CarouselCounter
              show
              className="absolute top-3 right-3 rounded-full bg-background/85 px-2 py-1 text-xs text-muted-foreground"
              render={(index, count) => `${index + 1} / ${count}`}
            />
          </div>
          <CarouselIndicators />
        </Carousel>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          선택 이벤트: {selected + 1}번째 카드 ·{' '}
          {confirmed === null
            ? '아직 확인하지 않았어요.'
            : `${confirmed}번째 카드를 확인했어요.`}
        </p>
      </PreviewCanvas>
    </StorySection>
  );
}
