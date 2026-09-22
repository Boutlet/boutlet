import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { Button } from '~/components/ui/primitives/button';
import {
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '~/components/ui/primitives/field';
import { Form, type FormProps } from '~/components/ui/primitives/form';

import { PreviewCanvas, StorySection } from '../../components/component-preview';

type AccessRequestValues = {
  email: string;
  inviteCode: string;
};

type ProfileValues = {
  handle: string;
};

export function FormStory() {
  const [serverErrors, setServerErrors] = useState<
    FormProps<AccessRequestValues>['errors']
  >({});
  const [accessResult, setAccessResult] = useState('');
  const [profileResult, setProfileResult] = useState('');
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<ProfileValues>({
    defaultValues: { handle: '' },
    mode: 'onBlur',
  });

  return (
    <>
      <StorySection
        title="Base UI 유효성 검사"
        description="Form이 Field의 유효성 검사를 통합하고 첫 오류 항목으로 포커스를 이동합니다. 서버 오류는 필드 이름에 맞춰 표시합니다."
      >
        <PreviewCanvas>
          <Form<AccessRequestValues>
            aria-label="Boutlet 이용 신청"
            errors={serverErrors}
            validationMode="onBlur"
            className="mx-auto grid max-w-md gap-4"
            onFormSubmit={(values) => {
              if (values.inviteCode.toUpperCase() !== 'BOUTLET') {
                setServerErrors({ inviteCode: '초대 코드를 확인할 수 없습니다.' });
                setAccessResult('');
                return;
              }

              setServerErrors({});
              setAccessResult(`이용 신청 완료: ${values.email}`);
            }}
          >
            <Field name="email">
              <FieldLabel>업무용 이메일</FieldLabel>
              <FieldControl
                type="email"
                required
                placeholder="you@company.com"
                autoComplete="email"
              />
              <FieldDescription>
                이 주소로 워크스페이스 초대장을 보냅니다.
              </FieldDescription>
              <FieldError>올바른 이메일 주소를 입력하세요.</FieldError>
            </Field>

            <Field name="inviteCode">
              <FieldLabel>초대 코드</FieldLabel>
              <FieldControl required defaultValue="BOUTLET" autoComplete="off" />
              <FieldError>
                {serverErrors.inviteCode ?? '초대 코드를 입력하세요.'}
              </FieldError>
            </Field>

            <Button type="submit">이용 신청</Button>
            <p aria-live="polite" className="min-h-5 text-xs font-medium text-brand-text">
              {accessResult}
            </p>
          </Form>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="React Hook Form 연동"
        description="React Hook Form이 입력값과 유효성 검사 상태를 관리합니다. BUI Form은 기본 제출 이벤트를 전달하고 Field는 Controller의 상태를 반영합니다."
      >
        <PreviewCanvas>
          <Form
            aria-label="공개 프로필 수정"
            className="mx-auto grid max-w-md gap-4"
            onSubmit={handleSubmit(async (values) => {
              await new Promise((resolve) => setTimeout(resolve, 250));
              setProfileResult(`저장 완료: @${values.handle}`);
            })}
          >
            <Controller
              name="handle"
              control={control}
              rules={{
                required: '사용자 이름을 입력하세요.',
                minLength: { value: 3, message: '3자 이상 입력하세요.' },
              }}
              render={({
                field: { name, ref, value, onBlur, onChange },
                fieldState: { invalid, isDirty, isTouched, error },
              }) => (
                <Field name={name} invalid={invalid} dirty={isDirty} touched={isTouched}>
                  <FieldLabel>공개 사용자 이름</FieldLabel>
                  <FieldControl
                    ref={ref}
                    value={value}
                    placeholder="boutlet-studio"
                    onBlur={onBlur}
                    onValueChange={onChange}
                  />
                  <FieldError match={invalid}>{error?.message}</FieldError>
                </Field>
              )}
            />

            <Button type="submit" loading={isSubmitting}>
              프로필 저장
            </Button>
            <p aria-live="polite" className="min-h-5 text-xs font-medium text-brand-text">
              {profileResult}
            </p>
          </Form>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
