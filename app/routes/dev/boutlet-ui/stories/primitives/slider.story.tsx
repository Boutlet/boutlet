import { useState } from 'react';

import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderLabel,
  type SliderProps,
  SliderThumb,
  SliderTrack,
  SliderValue,
} from '~/components/ui/primitives/slider';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type SliderSize = NonNullable<SliderProps<number>['size']>;
type SliderTone = NonNullable<SliderProps<number>['tone']>;

const sizeOptions = [
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
] as const satisfies readonly { label: string; value: SliderSize }[];

const toneOptions = [
  { label: '브랜드', value: 'brand' },
  { label: '중립', value: 'neutral' },
  { label: '성공', value: 'success' },
  { label: '주의', value: 'warning' },
  { label: '위험', value: 'danger' },
] as const satisfies readonly { label: string; value: SliderTone }[];

export function SliderStory() {
  const [volume, setVolume] = useState(42);
  const [range, setRange] = useState<[number, number]>([20, 72]);
  const [size, setSize] = useState<SliderSize>('md');
  const [tone, setTone] = useState<SliderTone>('brand');
  const [commitReason, setCommitReason] = useState('변경 없음');

  return (
    <>
      <StorySection
        title="단일 값"
        description="손잡이를 끌거나 방향키, Page Up, Page Down 키를 사용해 보세요. 조작이 끝나면 값 확정 이벤트가 발생합니다."
      >
        <StoryControls>
          <StorySelectControl<SliderSize>
            label="크기"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<SliderTone>
            label="색상"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
        </StoryControls>

        <PreviewCanvas>
          <Slider
            name="volume"
            value={volume}
            size={size}
            tone={tone}
            onValueChange={setVolume}
            onValueCommitted={(_, details) => setCommitReason(details.reason)}
            className="mx-auto max-w-md"
          >
            <SliderLabel>알림 음량</SliderLabel>
            <SliderValue />
            <SliderControl>
              <SliderTrack>
                <SliderIndicator />
                <SliderThumb />
              </SliderTrack>
            </SliderControl>
          </Slider>

          <p className="mx-auto mt-4 max-w-md text-right text-xs text-muted-foreground">
            마지막 확정 값:{' '}
            <span className="font-semibold text-foreground">{commitReason}</span>
          </p>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="범위 값"
        description="각 값에 손잡이 순서를 지정해 서버 렌더링을 안정적으로 유지하며, 손잡이마다 접근성 이름을 제공합니다."
      >
        <PreviewCanvas>
          <Slider
            value={range}
            min={0}
            max={100}
            minStepsBetweenValues={5}
            thumbAlignment="edge"
            size={size}
            tone={tone}
            onValueChange={setRange}
            className="mx-auto max-w-md"
          >
            <SliderLabel>포트폴리오 배분 범위</SliderLabel>
            <SliderValue>{(formattedValues) => formattedValues.join(' – ')}</SliderValue>
            <SliderControl>
              <SliderTrack>
                <SliderIndicator />
                <SliderThumb index={0} aria-label="최소 배분" />
                <SliderThumb index={1} aria-label="최대 배분" />
              </SliderTrack>
            </SliderControl>
          </Slider>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
