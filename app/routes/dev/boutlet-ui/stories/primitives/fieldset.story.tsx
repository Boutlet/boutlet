import { useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import {
  Field,
  FieldControl,
  FieldDescription,
  FieldLabel,
} from '~/components/ui/primitives/field';
import { Fieldset, FieldsetLegend } from '~/components/ui/primitives/fieldset';

import { PreviewCanvas, StorySection } from '../../components/component-preview';

export function FieldsetStory() {
  const [disabled, setDisabled] = useState(false);

  return (
    <StorySection
      title="관련 입력 항목 묶기"
      description="fieldset은 관련 입력 요소를 하나의 그룹 제목으로 묶고, 비활성 상태를 내부의 모든 Field에 전달합니다."
    >
      <PreviewCanvas>
        <div className="mx-auto grid w-full max-w-md gap-4">
          <div className="flex items-center justify-end">
            <Button
              appearance="outline"
              tone="neutral"
              size="sm"
              onClick={() => setDisabled((value) => !value)}
            >
              {disabled ? '입력 활성화' : '입력 비활성화'}
            </Button>
          </div>

          <Fieldset disabled={disabled}>
            <FieldsetLegend>청구 정보</FieldsetLegend>

            <Field name="company">
              <FieldLabel>회사</FieldLabel>
              <FieldControl placeholder="회사명을 입력하세요" />
              <FieldDescription>청구서에 표시할 정식 회사명입니다.</FieldDescription>
            </Field>

            <Field name="taxId">
              <FieldLabel>납세자 번호</FieldLabel>
              <FieldControl placeholder="납세자 번호를 입력하세요" />
            </Field>
          </Fieldset>
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
