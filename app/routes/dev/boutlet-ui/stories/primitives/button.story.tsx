import { ArrowRight, Plus, X } from 'lucide-react';
import { useState } from 'react';

import CopyCheck from '~/components/icons/animated/copy-check';
import { Button, type ButtonProps } from '~/components/ui/primitives/button';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type ButtonAppearance = NonNullable<ButtonProps['appearance']>;
type ButtonTone = NonNullable<ButtonProps['tone']>;
type ButtonSize = NonNullable<ButtonProps['size']>;

const appearanceOptions = [
  { label: '채움', value: 'solid' },
  { label: '옅은 배경', value: 'soft' },
  { label: '테두리', value: 'outline' },
  { label: '배경 없음', value: 'ghost' },
] as const satisfies readonly { label: string; value: ButtonAppearance }[];

const toneOptions = [
  { label: '브랜드', value: 'brand' },
  { label: '중립', value: 'neutral' },
  { label: '위험', value: 'danger' },
] as const satisfies readonly { label: string; value: ButtonTone }[];

const sizeOptions = [
  { label: '아주 작게 · 28px', value: 'xs' },
  { label: '작게 · 32px', value: 'sm' },
  { label: '보통 · 36px', value: 'md' },
  { label: '크게 · 44px', value: 'lg' },
] as const satisfies readonly { label: string; value: ButtonSize }[];

export function ButtonStory() {
  const [appearance, setAppearance] = useState<ButtonAppearance>('solid');
  const [tone, setTone] = useState<ButtonTone>('brand');
  const [size, setSize] = useState<ButtonSize>('md');
  const [copied, setCopied] = useState(false);

  return (
    <>
      <StorySection
        title="직접 조작하기"
        description="공개된 스타일 옵션을 바꾸며 컴포넌트의 표시 결과를 확인해 보세요."
      >
        <StoryControls>
          <StorySelectControl<ButtonAppearance>
            label="표현 방식"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<ButtonTone>
            label="색상"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<ButtonSize>
            label="크기"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="flex min-h-28 flex-wrap items-center justify-center gap-3">
            <Button appearance={appearance} tone={tone} size={size}>
              계속
            </Button>
            <Button appearance={appearance} tone={tone} size={size}>
              <Plus aria-hidden="true" />
              추가
            </Button>
            <Button appearance={appearance} tone={tone} size={size}>
              다음
              <ArrowRight aria-hidden="true" />
            </Button>
            <Button
              appearance={appearance}
              tone={tone}
              size={size}
              iconOnly
              aria-label="닫기"
            >
              <X />
            </Button>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="상태별 예시"
        description="선택한 표현 방식과 색상이 비활성·로딩 상태에도 동일하게 적용됩니다."
      >
        <div className="flex flex-wrap gap-3 rounded-[0.875rem] border border-border bg-surface p-4">
          <Button appearance={appearance} tone={tone} size={size}>
            기본
          </Button>
          <Button appearance={appearance} tone={tone} size={size} disabled>
            비활성
          </Button>
          <Button appearance={appearance} tone={tone} size={size} loading>
            로딩 중
          </Button>
          <Button
            appearance={appearance}
            tone={tone}
            size={size}
            iconOnly
            disabled
            aria-label="추가 비활성"
          >
            <Plus />
          </Button>
          <Button
            appearance={appearance}
            tone={tone}
            size={size}
            iconOnly
            loading
            aria-label="추가 중"
          >
            <Plus />
          </Button>
        </div>
      </StorySection>

      <StorySection
        title="아이콘과 크기"
        description="기본 SVG와 애니메이션 래퍼가 있는 아이콘의 중앙 정렬을 비교합니다. 복사 아이콘을 누르면 완료 아이콘으로 전환됩니다."
      >
        <div className="grid grid-cols-2 gap-4 rounded-[0.875rem] border border-border bg-surface p-4 t:grid-cols-4">
          {sizeOptions.map((option) => (
            <div key={option.value} className="flex flex-col gap-3">
              <p className="text-xs text-muted-foreground">{option.label}</p>
              <div className="flex items-center gap-3">
                <Button
                  appearance={appearance}
                  tone={tone}
                  size={option.value}
                  iconOnly
                  aria-label={`${option.value} 추가`}
                >
                  <Plus />
                </Button>
                <Button
                  appearance={appearance}
                  tone={tone}
                  size={option.value}
                  iconOnly
                  aria-label={`${option.value} 복사 전환`}
                  aria-pressed={copied}
                  onClick={() => setCopied((value) => !value)}
                >
                  <CopyCheck isCopied={copied} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </StorySection>

      <StorySection
        title="명시적 SVG 크기"
        description="SVG에 지정한 size, width, height 유틸리티는 Button의 기본 아이콘 크기보다 우선합니다."
      >
        <div className="flex flex-wrap items-center gap-3 rounded-[0.875rem] border border-border bg-surface p-4">
          <Button
            appearance={appearance}
            tone={tone}
            size="lg"
            iconOnly
            aria-label="24px 아이콘"
          >
            <Plus className="size-6" />
          </Button>
          <Button
            appearance={appearance}
            tone={tone}
            size="lg"
            iconOnly
            aria-label="32×24px 아이콘"
          >
            <ArrowRight className="h-6 w-8" />
          </Button>
          <Button appearance={appearance} tone={tone} size="lg">
            <Plus className="size-6" aria-hidden="true" />큰 아이콘과 텍스트
          </Button>
        </div>
      </StorySection>
    </>
  );
}
