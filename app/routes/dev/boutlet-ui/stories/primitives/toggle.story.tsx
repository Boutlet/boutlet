import { BellIcon, BookmarkIcon, HeartIcon } from 'lucide-react';
import { useState } from 'react';

import { Toggle, type ToggleProps } from '~/components/ui/primitives/toggle';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type ToggleAppearance = NonNullable<ToggleProps['appearance']>;
type ToggleSize = NonNullable<ToggleProps['size']>;
type ToggleTone = NonNullable<ToggleProps['tone']>;

const appearanceOptions = [
  { label: '배경 없음', value: 'ghost' },
  { label: '옅은 배경', value: 'soft' },
  { label: '테두리', value: 'outline' },
] as const satisfies readonly { label: string; value: ToggleAppearance }[];

const sizeOptions = [
  { label: '아주 작게', value: 'xs' },
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
] as const satisfies readonly { label: string; value: ToggleSize }[];

const toneOptions = [
  { label: '브랜드', value: 'brand' },
  { label: '중립', value: 'neutral' },
  { label: '위험', value: 'danger' },
] as const satisfies readonly { label: string; value: ToggleTone }[];

export function ToggleStory() {
  const [pressed, setPressed] = useState(false);
  const [appearance, setAppearance] = useState<ToggleAppearance>('ghost');
  const [size, setSize] = useState<ToggleSize>('md');
  const [tone, setTone] = useState<ToggleTone>('brand');
  const [status, setStatus] = useState('관심 항목으로 등록하지 않았습니다');

  return (
    <>
      <StorySection
        title="켜짐·꺼짐 상태를 제어하는 버튼"
        description="Toggle은 눌림 여부를 불리언 값과 aria-pressed로 제공합니다. render 함수에서 현재 Base UI 상태에 따라 표시 내용을 바꿀 수 있습니다."
      >
        <StoryControls>
          <StorySelectControl<ToggleAppearance>
            label="표현 방식"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<ToggleSize>
            label="크기"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<ToggleTone>
            label="색상"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid w-fit justify-items-center gap-4">
            <Toggle
              aria-label="관심 시장"
              pressed={pressed}
              appearance={appearance}
              size={size}
              tone={tone}
              onPressedChange={(nextPressed, details) => {
                setPressed(nextPressed);
                setStatus(
                  `${nextPressed ? '관심 항목으로 등록했습니다' : '관심 항목으로 등록하지 않았습니다'} · ${details.reason}`,
                );
              }}
              render={(buttonProps, state) => (
                <button type="button" {...buttonProps}>
                  <HeartIcon
                    aria-hidden="true"
                    fill={state.pressed ? 'currentColor' : 'none'}
                  />
                  관심 등록
                </button>
              )}
            />
            <span
              aria-live="polite"
              className="text-xs font-semibold text-muted-foreground"
            >
              {status}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="표현 방식과 상태"
        description="아이콘만 있는 토글에는 접근성 이름이 필요합니다. 배경 없음, 옅은 배경, 테두리 방식 모두 눌림 상태를 구분해 표시합니다."
      >
        <PreviewCanvas>
          <div className="mx-auto grid gap-6">
            {appearanceOptions.map((option) => (
              <div key={option.value} className="flex items-center justify-center gap-3">
                <span className="w-14 text-right text-xs font-semibold text-muted-foreground">
                  {option.label}
                </span>
                <Toggle
                  aria-label={`북마크 · ${option.label} 표현 방식`}
                  appearance={option.value}
                  tone="brand"
                >
                  <BookmarkIcon aria-hidden="true" />
                </Toggle>
                <Toggle
                  aria-label={`선택된 북마크 · ${option.label} 표현 방식`}
                  appearance={option.value}
                  tone="brand"
                  defaultPressed
                >
                  <BookmarkIcon aria-hidden="true" fill="currentColor" />
                </Toggle>
                <Toggle
                  aria-label={`비활성 알림 · ${option.label} 표현 방식`}
                  appearance={option.value}
                  tone="neutral"
                  disabled
                >
                  <BellIcon aria-hidden="true" />
                </Toggle>
              </div>
            ))}
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
