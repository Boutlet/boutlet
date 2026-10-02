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

type Navigation = 'both' | 'dots' | 'counter' | 'none';
type StoryLanguage = 'ko' | 'en' | 'ja';

const slideSurfaces = ['bg-brand-soft', 'bg-neutral-soft', 'bg-warning-soft'] as const;

export function CarouselStory() {
  const [slideCount, setSlideCount] = useState('8');
  const [width, setWidth] = useState('480');
  const [navigation, setNavigation] = useState<Navigation>('both');
  const [language, setLanguage] = useState<StoryLanguage>('ko');
  const [draggable, setDraggable] = useState(true);
  const [index, setIndex] = useState(0);
  const count = Number(slideCount);

  return (
    <>
      <StorySection
        title="제어형 Carousel"
        description="외부 상태로 선택한 슬라이드를 관리합니다. 드래그·스와이프, 이전·다음 버튼, 표시점을 조작하거나 Carousel에 포커스를 두고 방향키·Home·End를 눌러 보세요. 첫 장과 마지막 장에서는 이동 버튼이 비활성화됩니다."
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
          <StorySelectControl<Navigation>
            label="위치 표시"
            options={[
              { label: '표시점 + 장수', value: 'both' },
              { label: '표시점', value: 'dots' },
              { label: '장수', value: 'counter' },
              { label: '없음', value: 'none' },
            ]}
            value={navigation}
            onValueChange={setNavigation}
          />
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
              label="워크숍 슬라이드"
              className="mx-auto w-full rounded-2xl focus-visible:ring-2 focus-visible:ring-brand"
              style={{ maxWidth: Number(width) }}
            >
              <CarouselViewport className="rounded-xl border border-border">
                <CarouselTrack>
                  {Array.from({ length: count }, (_, slideIndex) => (
                    <CarouselItem key={slideIndex} index={slideIndex}>
                      <div
                        className={`flex aspect-4/3 flex-col items-center justify-center gap-3 p-6 ${slideSurfaces[slideIndex % slideSurfaces.length]}`}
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
              <div className="mt-3 flex items-center justify-between gap-1">
                <CarouselPrevious />
                <div className="flex min-w-0 flex-col items-center gap-1">
                  {(navigation === 'both' || navigation === 'dots') && (
                    <CarouselIndicators />
                  )}
                  {(navigation === 'both' || navigation === 'counter') && (
                    <CarouselCounter className="text-xs text-muted-foreground" />
                  )}
                </div>
                <CarouselNext />
              </div>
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
      description="defaultIndex=1로 두 번째 카드에서 시작합니다. 입력창 안에서 방향키·Home·End를 눌러도 슬라이드가 바뀌지 않습니다. 비활성 슬라이드의 입력창은 Tab 포커스에서 제외됩니다."
    >
      <PreviewCanvas>
        <Carousel
          defaultIndex={1}
          count={3}
          onIndexChange={setSelected}
          label="슬라이드 안의 입력 요소"
          className="mx-auto max-w-md rounded-2xl focus-visible:ring-2 focus-visible:ring-brand"
        >
          <CarouselViewport className="rounded-xl border border-border bg-background">
            <CarouselTrack>
              {Array.from({ length: 3 }, (_, index) => (
                <CarouselItem key={index} index={index}>
                  <div className="grid gap-4 p-6">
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
          <div className="mt-3 flex items-center justify-between gap-2">
            <CarouselPrevious />
            <CarouselCounter
              className="text-xs text-muted-foreground"
              render={(index, count) => `${index + 1} / ${count}`}
            />
            <CarouselNext />
          </div>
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
