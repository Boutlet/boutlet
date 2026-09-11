import { useState } from 'react';

import {
  Field,
  FieldDescription,
  FieldItem,
  FieldLabel,
} from '~/components/ui/primitives/field';
import { Fieldset, FieldsetLegend } from '~/components/ui/primitives/fieldset';
import { Radio, RadioGroup, type RadioProps } from '~/components/ui/primitives/radio';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

const deliveryOptions = [
  {
    value: 'instant',
    label: '즉시 알림',
    description: '중요한 시장 소식이 생기면 바로 알려줍니다.',
  },
  {
    value: 'daily',
    label: '일일 요약',
    description: '하루 동안의 시장 소식과 포트폴리오 활동을 모아 전합니다.',
  },
  {
    value: 'weekly',
    label: '주간 전망',
    description: '매주 월요일 주요 소식을 정리한 브리핑을 받습니다.',
  },
] as const;

type DeliveryValue = (typeof deliveryOptions)[number]['value'];
type RadioSize = NonNullable<RadioProps<DeliveryValue>['size']>;
type RadioTone = NonNullable<RadioProps<DeliveryValue>['tone']>;

const sizeOptions = [
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
] as const satisfies readonly { label: string; value: RadioSize }[];

const toneOptions = [
  { label: '브랜드', value: 'brand' },
  { label: '중립', value: 'neutral' },
  { label: '위험', value: 'danger' },
] as const satisfies readonly { label: string; value: RadioTone }[];

export function RadioStory() {
  const [delivery, setDelivery] = useState<DeliveryValue>('daily');
  const [size, setSize] = useState<RadioSize>('md');
  const [tone, setTone] = useState<RadioTone>('brand');

  return (
    <StorySection
      title="선택 상태 제어"
      description="방향키로 그룹 안의 선택을 바꿉니다. Tab 키는 그룹을 하나의 입력 요소로 취급해 진입하거나 벗어납니다."
    >
      <StoryControls>
        <StorySelectControl<RadioSize>
          label="크기"
          options={sizeOptions}
          value={size}
          onValueChange={setSize}
        />
        <StorySelectControl<RadioTone>
          label="색상"
          options={toneOptions}
          value={tone}
          onValueChange={setTone}
        />
      </StoryControls>

      <PreviewCanvas>
        <Field name="delivery-cadence" className="mx-auto max-w-md">
          <Fieldset
            render={
              <RadioGroup<DeliveryValue> value={delivery} onValueChange={setDelivery} />
            }
          >
            <FieldsetLegend>알림 수신 주기</FieldsetLegend>
            <FieldDescription>
              긴급하지 않은 Boutlet 알림을 받아 볼 주기를 선택하세요.
            </FieldDescription>

            <div className="grid gap-2">
              {deliveryOptions.map((option) => (
                <FieldItem key={option.value}>
                  <FieldLabel className="flex w-full cursor-pointer items-start gap-3 rounded-[0.6875rem] border border-border bg-surface-raised p-3 text-sm transition-colors hover:border-border-strong hover:bg-neutral-soft/35">
                    <Radio value={option.value} size={size} tone={tone} />
                    <span className="grid gap-0.5">
                      <span>{option.label}</span>
                      <span className="text-xs font-normal text-muted-foreground">
                        {option.description}
                      </span>
                    </span>
                  </FieldLabel>
                </FieldItem>
              ))}
            </div>
          </Fieldset>

          <div className="flex items-center justify-between rounded-[0.6875rem] border border-border bg-surface-raised px-3 py-2 text-xs">
            <span className="text-muted-foreground">선택한 값</span>
            <span className="font-semibold text-foreground">{delivery}</span>
          </div>
        </Field>
      </PreviewCanvas>
    </StorySection>
  );
}
