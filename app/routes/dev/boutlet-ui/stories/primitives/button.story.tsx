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
  { label: 'Solid', value: 'solid' },
  { label: 'Soft', value: 'soft' },
  { label: 'Outline', value: 'outline' },
  { label: 'Ghost', value: 'ghost' },
] as const satisfies readonly { label: string; value: ButtonAppearance }[];

const toneOptions = [
  { label: 'Brand', value: 'brand' },
  { label: 'Neutral', value: 'neutral' },
  { label: 'Danger', value: 'danger' },
] as const satisfies readonly { label: string; value: ButtonTone }[];

const sizeOptions = [
  { label: 'XS · 28px', value: 'xs' },
  { label: 'SM · 32px', value: 'sm' },
  { label: 'MD · 36px', value: 'md' },
  { label: 'LG · 44px', value: 'lg' },
] as const satisfies readonly { label: string; value: ButtonSize }[];

export function ButtonStory() {
  const [appearance, setAppearance] = useState<ButtonAppearance>('solid');
  const [tone, setTone] = useState<ButtonTone>('brand');
  const [size, setSize] = useState<ButtonSize>('md');
  const [copied, setCopied] = useState(false);

  return (
    <>
      <StorySection
        title="Playground"
        description="Change the public variant props and inspect the resulting component."
      >
        <StoryControls>
          <StorySelectControl<ButtonAppearance>
            label="Appearance"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<ButtonTone>
            label="Tone"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<ButtonSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="flex min-h-28 flex-wrap items-center justify-center gap-3">
            <Button appearance={appearance} tone={tone} size={size}>
              Continue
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
        title="States"
        description="Disabled and loading behavior use the same selected appearance and tone."
      >
        <div className="flex flex-wrap gap-3 rounded-[0.875rem] border border-border bg-surface p-4">
          <Button appearance={appearance} tone={tone} size={size}>
            Default
          </Button>
          <Button appearance={appearance} tone={tone} size={size} disabled>
            Disabled
          </Button>
          <Button appearance={appearance} tone={tone} size={size} loading>
            Loading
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
