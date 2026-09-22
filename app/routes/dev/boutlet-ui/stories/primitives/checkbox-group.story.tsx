import { useState } from 'react';

import { Checkbox } from '~/components/ui/primitives/checkbox';
import { CheckboxGroup } from '~/components/ui/primitives/checkbox-group';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldItem,
  FieldLabel,
} from '~/components/ui/primitives/field';
import { Fieldset, FieldsetLegend } from '~/components/ui/primitives/fieldset';

import { PreviewCanvas, StorySection } from '../../components/component-preview';

const signalOptions = [
  {
    value: 'price',
    label: '가격 변동',
    description: '큰 폭의 가격 변화와 변동성 관련 소식입니다.',
  },
  {
    value: 'portfolio',
    label: '포트폴리오 활동',
    description: '전송, 체결, 잔액 변경 내역입니다.',
  },
  {
    value: 'editorial',
    label: 'Boutlet 추천 콘텐츠',
    description: '주요 시장 이야기와 주간 전망을 모아 전합니다.',
  },
] as const;

const signalValues = signalOptions.map((option) => option.value);

export function CheckboxGroupStory() {
  const [signals, setSignals] = useState<string[]>([
    signalOptions[0].value,
    signalOptions[1].value,
  ]);
  const invalid = signals.length === 0;

  return (
    <StorySection
      title="선택 상태 공유"
      description="상위 체크박스로 전체 항목을 선택할 수 있습니다. 일부만 선택하면 부분 선택 상태로 표시됩니다."
    >
      <PreviewCanvas>
        <Field name="alert-signals" invalid={invalid} dirty className="mx-auto max-w-md">
          <Fieldset
            render={
              <CheckboxGroup
                value={signals}
                allValues={signalValues}
                onValueChange={setSignals}
              />
            }
          >
            <FieldsetLegend>알림 항목</FieldsetLegend>
            <FieldDescription>
              Boutlet 알림함에서 받아 볼 항목을 선택하세요.
            </FieldDescription>

            <FieldItem className="gap-0 border-b border-border pb-3">
              <FieldLabel className="flex w-full cursor-pointer items-start gap-3 text-sm">
                <Checkbox parent />
                <span className="grid gap-0.5">
                  <span>모든 알림</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    모든 알림 항목을 한 번에 선택하거나 해제합니다.
                  </span>
                </span>
              </FieldLabel>
            </FieldItem>

            <div className="grid gap-3 pl-7">
              {signalOptions.map((option) => (
                <FieldItem key={option.value} className="gap-0">
                  <FieldLabel className="flex w-full cursor-pointer items-start gap-3 text-sm">
                    <Checkbox value={option.value} />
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

            <FieldError match={invalid}>알림 항목을 하나 이상 선택하세요.</FieldError>
          </Fieldset>
        </Field>
      </PreviewCanvas>
    </StorySection>
  );
}
