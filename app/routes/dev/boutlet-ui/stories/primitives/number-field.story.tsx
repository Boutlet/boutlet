import { useState } from 'react';

import { Field, FieldDescription, FieldLabel } from '~/components/ui/primitives/field';
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
  NumberFieldScrubAreaCursor,
} from '~/components/ui/primitives/number-field';

import { PreviewCanvas, StorySection } from '../../components/component-preview';

export function NumberFieldStory() {
  const [amount, setAmount] = useState<number | null>(1250);
  const [changeReason, setChangeReason] = useState('초기 상태');

  return (
    <StorySection
      title="형식이 적용된 숫자 입력"
      description="버튼, 방향키, 마우스 휠 또는 레이블 드래그로 숫자 값을 바꿔 보세요."
    >
      <PreviewCanvas>
        <div className="mx-auto grid w-full max-w-sm gap-3">
          <Field name="budget">
            <NumberField
              value={amount}
              min={0}
              max={10000}
              step={50}
              largeStep={500}
              allowWheelScrub
              format={{
                style: 'currency',
                currency: 'USD',
                maximumFractionDigits: 0,
              }}
              onValueChange={(value, details) => {
                setAmount(value);
                setChangeReason(details.reason);
              }}
            >
              <NumberFieldScrubArea>
                <FieldLabel>월 예산</FieldLabel>
                <span aria-hidden="true" className="text-[10px] text-muted-foreground">
                  드래그
                </span>
                <NumberFieldScrubAreaCursor />
              </NumberFieldScrubArea>

              <NumberFieldGroup>
                <NumberFieldDecrement aria-label="값 줄이기" />
                <NumberFieldInput />
                <NumberFieldIncrement aria-label="값 늘리기" />
              </NumberFieldGroup>
            </NumberField>

            <FieldDescription>
              범위 $0–$10,000 · 기본 단위 $50 · Shift 키 사용 시 $500
            </FieldDescription>
          </Field>

          <div className="flex items-center justify-between rounded-[0.6875rem] border border-border bg-surface-raised px-3 py-2 text-xs">
            <span className="text-muted-foreground">원본 숫자 값</span>
            <span className="font-semibold text-foreground tabular-nums">
              {amount ?? '없음'} · {changeReason}
            </span>
          </div>
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
