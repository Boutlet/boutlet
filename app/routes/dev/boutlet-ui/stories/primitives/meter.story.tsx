import { MinusIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import {
  Meter,
  MeterIndicator,
  MeterLabel,
  type MeterProps,
  MeterTrack,
  MeterValue,
} from '~/components/ui/primitives/meter';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type MeterSize = NonNullable<MeterProps['size']>;
type MeterTone = NonNullable<MeterProps['tone']>;

const sizeOptions = [
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
] as const satisfies readonly { label: string; value: MeterSize }[];

const toneOptions = [
  { label: '브랜드', value: 'brand' },
  { label: '중립', value: 'neutral' },
  { label: '성공', value: 'success' },
  { label: '주의', value: 'warning' },
  { label: '위험', value: 'danger' },
] as const satisfies readonly { label: string; value: MeterTone }[];

const storageMaximum = 128;
const storageStep = 12;

export function MeterStory() {
  const [storageUsed, setStorageUsed] = useState(68);
  const [size, setSize] = useState<MeterSize>('md');
  const [tone, setTone] = useState<MeterTone>('brand');

  return (
    <>
      <StorySection
        title="측정값"
        description="Meter는 읽기 전용입니다. 아래 조작 버튼으로 값을 바꾸며 표시 막대의 전환, 숫자 형식, 크기와 색상을 확인해 보세요."
      >
        <StoryControls>
          <StorySelectControl<MeterSize>
            label="크기"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<MeterTone>
            label="색상"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-md gap-5">
            <Meter
              value={storageUsed}
              max={storageMaximum}
              size={size}
              tone={tone}
              getAriaValueText={(_, value) => `${storageMaximum}GB 중 ${value}GB 사용`}
            >
              <MeterLabel>저장 공간 사용량</MeterLabel>
              <MeterValue>
                {(formattedValue) => `${formattedValue} / ${storageMaximum} GB`}
              </MeterValue>
              <MeterTrack>
                <MeterIndicator />
              </MeterTrack>
            </Meter>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                appearance="soft"
                tone="neutral"
                size="sm"
                disabled={storageUsed === 0}
                onClick={() =>
                  setStorageUsed((value) => Math.max(0, value - storageStep))
                }
              >
                <MinusIcon aria-hidden="true" />
                사용량 줄이기
              </Button>
              <Button
                appearance="soft"
                tone="brand"
                size="sm"
                disabled={storageUsed === storageMaximum}
                onClick={() =>
                  setStorageUsed((value) => Math.min(storageMaximum, value + storageStep))
                }
              >
                <PlusIcon aria-hidden="true" />
                사용량 늘리기
              </Button>
            </div>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="값 표시 형식과 의미별 색상"
        description="값의 범위와 숫자 형식은 제품에서 선택한 표시 색상과 별도로 설정할 수 있습니다."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-md gap-7">
            <Meter value={0.72} max={1} tone="brand" format={{ style: 'percent' }}>
              <MeterLabel>포트폴리오 분산도</MeterLabel>
              <MeterValue />
              <MeterTrack>
                <MeterIndicator />
              </MeterTrack>
            </Meter>

            <Meter value={45} tone="neutral">
              <MeterLabel>사용 가능한 유동성</MeterLabel>
              <MeterValue>{(formattedValue) => `${formattedValue}%`}</MeterValue>
              <MeterTrack>
                <MeterIndicator />
              </MeterTrack>
            </Meter>

            <Meter
              value={86}
              tone="danger"
              getAriaValueText={(formattedValue) => `${formattedValue} / 100 위험 노출도`}
            >
              <MeterLabel>위험 노출도</MeterLabel>
              <MeterValue>{(formattedValue) => `${formattedValue} / 100`}</MeterValue>
              <MeterTrack>
                <MeterIndicator />
              </MeterTrack>
            </Meter>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
