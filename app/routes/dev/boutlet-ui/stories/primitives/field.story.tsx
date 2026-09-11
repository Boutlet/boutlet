import { useState } from 'react';

import {
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldValidity,
} from '~/components/ui/primitives/field';
import { Input } from '~/components/ui/primitives/input';

import { PreviewCanvas, StorySection } from '../../components/component-preview';

export function FieldStory() {
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('hello@boutlet.com');
  const [emailTouched, setEmailTouched] = useState(false);
  const emailInvalid = emailTouched && !email.includes('@');

  return (
    <>
      <StorySection
        title="기본 유효성 검사"
        description="FieldControl은 Input과 같은 스타일 옵션을 사용합니다. Base UI가 레이블, 설명, 기본 유효성 검사 오류를 입력 요소에 연결합니다."
      >
        <PreviewCanvas>
          <Field name="handle" validationMode="onBlur" className="mx-auto max-w-sm">
            <FieldLabel>Boutlet 사용자 이름</FieldLabel>
            <FieldControl
              required
              minLength={3}
              value={handle}
              placeholder="예: boutlet-studio"
              onValueChange={setHandle}
            />
            <FieldDescription>
              3자 이상 입력하세요. 입력창에서 포커스가 벗어나면 유효성을 검사합니다.
            </FieldDescription>
            <FieldError match="valueMissing">사용자 이름을 입력하세요.</FieldError>
            <FieldError match="tooShort">사용자 이름은 3자 이상이어야 합니다.</FieldError>
            <FieldValidity>
              {({ validity, value }) =>
                value && validity.valid ? (
                  <span className="text-xs font-medium text-brand-text">
                    사용할 수 있는 사용자 이름입니다.
                  </span>
                ) : null
              }
            </FieldValidity>
          </Field>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="외부에서 제어하는 상태"
        description="폼 라이브러리가 입력값과 방문·변경·오류 상태를 관리하고, Field는 해당 상태를 화면에 반영합니다."
      >
        <PreviewCanvas>
          <Field
            name="email"
            invalid={emailInvalid}
            touched={emailTouched}
            dirty={email !== 'hello@boutlet.com'}
            className="mx-auto max-w-sm"
          >
            <FieldLabel>이메일</FieldLabel>
            <Input
              value={email}
              placeholder="you@example.com"
              onBlur={() => setEmailTouched(true)}
              onValueChange={setEmail}
            />
            <FieldDescription>
              React Hook Form과 TanStack Form에서 사용하는 상태 연결 방식을 재현합니다.
            </FieldDescription>
            <FieldError match={emailInvalid}>올바른 이메일 주소를 입력하세요.</FieldError>
          </Field>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
