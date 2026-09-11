import { useState } from 'react';

import { Checkbox } from '~/components/ui/primitives/checkbox';
import { Field, FieldDescription, FieldLabel } from '~/components/ui/primitives/field';

import { PreviewCanvas, StorySection } from '../../components/component-preview';

export function CheckboxStory() {
  const [notifications, setNotifications] = useState(true);

  return (
    <StorySection
      title="선택 상태와 의미별 표시"
      description="화면의 체크박스는 Base UI의 숨겨진 기본 입력 요소 및 Field 상태와 연결됩니다."
    >
      <PreviewCanvas>
        <div className="mx-auto grid w-full max-w-sm gap-5">
          <Field name="market-notifications">
            <FieldLabel className="flex w-full cursor-pointer items-start gap-3 text-sm">
              <Checkbox checked={notifications} onCheckedChange={setNotifications} />
              <span className="grid gap-0.5">
                <span>시장 알림</span>
                <span className="text-xs font-normal text-muted-foreground">
                  주요 가격 변동과 포트폴리오 알림을 받습니다.
                </span>
              </span>
            </FieldLabel>
            <FieldDescription className="ml-7">
              현재 값: {notifications ? '선택됨' : '선택 안 됨'}
            </FieldDescription>
          </Field>

          <div className="grid gap-3 rounded-[0.75rem] border border-border bg-surface-raised p-4">
            <Field name="small-checkbox">
              <FieldLabel className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
                <Checkbox size="sm" defaultChecked />
                작은 크기 · 선택됨
              </FieldLabel>
            </Field>
            <Field name="mixed-checkbox">
              <FieldLabel className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
                <Checkbox indeterminate />
                부분 선택
              </FieldLabel>
            </Field>
            <Field name="disabled-checkbox" disabled>
              <FieldLabel className="flex cursor-not-allowed items-center gap-2.5 text-xs font-medium text-muted-foreground">
                <Checkbox defaultChecked />
                비활성 · 선택됨
              </FieldLabel>
            </Field>
          </div>
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
