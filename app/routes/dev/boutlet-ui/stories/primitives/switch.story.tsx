import { useState } from 'react';

import { Field, FieldDescription, FieldLabel } from '~/components/ui/primitives/field';
import { Switch, type SwitchProps } from '~/components/ui/primitives/switch';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type SwitchSize = NonNullable<SwitchProps['size']>;
type SwitchTone = NonNullable<SwitchProps['tone']>;

const sizeOptions = [
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
] as const satisfies readonly { label: string; value: SwitchSize }[];

const toneOptions = [
  { label: '브랜드', value: 'brand' },
  { label: '중립', value: 'neutral' },
  { label: '위험', value: 'danger' },
] as const satisfies readonly { label: string; value: SwitchTone }[];

export function SwitchStory() {
  const [livePrices, setLivePrices] = useState(true);
  const [size, setSize] = useState<SwitchSize>('md');
  const [tone, setTone] = useState<SwitchTone>('brand');

  return (
    <>
      <StorySection
        title="설정 상태 제어"
        description="스위치는 폼 제출 없이 변경 즉시 적용되는 설정을 표현합니다."
      >
        <StoryControls>
          <StorySelectControl<SwitchSize>
            label="크기"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<SwitchTone>
            label="색상"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
        </StoryControls>

        <PreviewCanvas>
          <Field name="live-prices" className="mx-auto max-w-sm">
            <FieldLabel className="flex w-full cursor-pointer items-center justify-between gap-6 rounded-[0.75rem] border border-border bg-surface-raised p-4">
              <span className="grid gap-0.5">
                <span>실시간 가격 업데이트</span>
                <span className="text-xs font-normal text-muted-foreground">
                  새 거래가 발생하면 시장 가격을 갱신합니다.
                </span>
              </span>
              <Switch
                checked={livePrices}
                size={size}
                tone={tone}
                onCheckedChange={setLivePrices}
              />
            </FieldLabel>
            <FieldDescription>현재 상태: {livePrices ? '켜짐' : '꺼짐'}</FieldDescription>
          </Field>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="상태별 예시"
        description="읽기 전용 상태는 포커스와 폼 의미를 유지합니다. 비활성 상태에서는 조작할 수 없습니다."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-sm gap-3 rounded-[0.75rem] border border-border bg-surface-raised p-4">
            <Field name="switch-unchecked">
              <FieldLabel className="flex cursor-pointer items-center justify-between gap-4 text-sm">
                선택 안 됨
                <Switch size={size} tone={tone} />
              </FieldLabel>
            </Field>
            <Field name="switch-checked">
              <FieldLabel className="flex cursor-pointer items-center justify-between gap-4 text-sm">
                선택됨
                <Switch defaultChecked size={size} tone={tone} />
              </FieldLabel>
            </Field>
            <Field name="switch-readonly">
              <FieldLabel className="flex cursor-default items-center justify-between gap-4 text-sm">
                읽기 전용
                <Switch readOnly defaultChecked size={size} tone={tone} />
              </FieldLabel>
            </Field>
            <Field name="switch-disabled" disabled>
              <FieldLabel className="flex cursor-not-allowed items-center justify-between gap-4 text-sm text-muted-foreground">
                비활성
                <Switch defaultChecked size={size} tone={tone} />
              </FieldLabel>
            </Field>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
