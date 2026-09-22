import { MinusIcon, PlusIcon, RotateCcwIcon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import {
  Progress,
  ProgressIndicator,
  ProgressLabel,
  type ProgressProps,
  ProgressTrack,
  ProgressValue,
} from '~/components/ui/primitives/progress';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type ProgressSize = NonNullable<ProgressProps['size']>;
type ProgressTone = NonNullable<ProgressProps['tone']>;

const sizeOptions = [
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
] as const satisfies readonly { label: string; value: ProgressSize }[];

const toneOptions = [
  { label: '브랜드', value: 'brand' },
  { label: '중립', value: 'neutral' },
  { label: '성공', value: 'success' },
  { label: '주의', value: 'warning' },
  { label: '위험', value: 'danger' },
] as const satisfies readonly { label: string; value: ProgressTone }[];

const progressStep = 16;

export function ProgressStory() {
  const [value, setValue] = useState(48);
  const [size, setSize] = useState<ProgressSize>('md');
  const [tone, setTone] = useState<ProgressTone>('brand');

  return (
    <>
      <StorySection
        title="작업 진행률"
        description="진행 값을 조절하며 진행 중·완료 상태, 숫자 형식, 크기, 색상과 표시 막대의 전환을 확인해 보세요."
      >
        <StoryControls>
          <StorySelectControl<ProgressSize>
            label="크기"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<ProgressTone>
            label="색상"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-md gap-5">
            <Progress value={value} size={size} tone={tone}>
              <ProgressLabel>계정 데이터 내보내기</ProgressLabel>
              <ProgressValue />
              <ProgressTrack>
                <ProgressIndicator />
              </ProgressTrack>
            </Progress>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                appearance="ghost"
                tone="neutral"
                size="sm"
                disabled={value === 0}
                onClick={() => setValue(0)}
              >
                <RotateCcwIcon aria-hidden="true" />
                초기화
              </Button>
              <Button
                type="button"
                appearance="soft"
                tone="neutral"
                size="sm"
                disabled={value === 0}
                onClick={() => setValue((current) => Math.max(0, current - progressStep))}
              >
                <MinusIcon aria-hidden="true" />
                진행률 줄이기
              </Button>
              <Button
                type="button"
                appearance="soft"
                tone="brand"
                size="sm"
                disabled={value === 100}
                onClick={() =>
                  setValue((current) => Math.min(100, current + progressStep))
                }
              >
                <PlusIcon aria-hidden="true" />
                진행률 늘리기
              </Button>
            </div>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="진행 상태 변화"
        description="값이 null이면 진행률을 알 수 없는 상태, max보다 작으면 진행 중, max에 도달하면 완료 상태입니다. 동작 줄이기 설정에서는 움직이는 표시 대신 고정된 막대를 보여줍니다."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-md gap-7">
            <Progress value={null} tone="neutral">
              <ProgressLabel>보안 압축 파일 준비 중</ProgressLabel>
              <ProgressValue>
                {(_, currentValue) =>
                  currentValue === null ? '준비 중…' : `${currentValue}%`
                }
              </ProgressValue>
              <ProgressTrack>
                <ProgressIndicator />
              </ProgressTrack>
            </Progress>

            <Progress value={63} tone="brand">
              <ProgressLabel>자산 업로드 중</ProgressLabel>
              <ProgressValue />
              <ProgressTrack>
                <ProgressIndicator />
              </ProgressTrack>
            </Progress>

            <Progress value={100} tone="success">
              <ProgressLabel>가져오기 완료</ProgressLabel>
              <ProgressValue>{() => '완료'}</ProgressValue>
              <ProgressTrack>
                <ProgressIndicator />
              </ProgressTrack>
            </Progress>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="범위와 값 설명 설정"
        description="표시 범위, 화면 문구, 지역별 숫자 형식, 스크린 리더용 값 설명을 각각 설정할 수 있습니다."
      >
        <PreviewCanvas>
          <div className="mx-auto w-full max-w-md">
            <Progress
              value={4}
              min={0}
              max={7}
              size="lg"
              tone="neutral"
              locale="en-US"
              format={{ maximumFractionDigits: 0 }}
              getAriaValueText={(_, currentValue) =>
                `${currentValue} / 7개 파일 처리 완료`
              }
            >
              <ProgressLabel>문서 처리 중</ProgressLabel>
              <ProgressValue>
                {(_, currentValue) => `${currentValue ?? 0} / 7개 파일`}
              </ProgressValue>
              <ProgressTrack>
                <ProgressIndicator />
              </ProgressTrack>
            </Progress>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
