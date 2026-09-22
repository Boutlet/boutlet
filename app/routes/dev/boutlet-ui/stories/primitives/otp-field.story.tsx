import { RotateCcwIcon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '~/components/ui/primitives/field';
import { Form } from '~/components/ui/primitives/form';
import {
  OTPField,
  OTPFieldGroup,
  OTPFieldInput,
  type OTPFieldProps,
  OTPFieldSeparator,
  type OTPFieldValidationType,
} from '~/components/ui/primitives/otp-field';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type OTPFieldSize = NonNullable<OTPFieldProps['size']>;
type StoryValidationType = Extract<OTPFieldValidationType, 'alphanumeric' | 'numeric'>;

const codeLength = 6;

const sizeOptions = [
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
] as const satisfies readonly { label: string; value: OTPFieldSize }[];

const validationOptions = [
  { label: '숫자만', value: 'numeric' },
  { label: '영문과 숫자', value: 'alphanumeric' },
] as const satisfies readonly { label: string; value: StoryValidationType }[];

export function OTPFieldStory() {
  const [value, setValue] = useState('');
  const [size, setSize] = useState<OTPFieldSize>('md');
  const [validationType, setValidationType] = useState<StoryValidationType>('numeric');
  const [status, setStatus] = useState('코드 입력 대기 중');
  const [submittedCode, setSubmittedCode] = useState('');

  const slotName = validationType === 'numeric' ? '숫자' : '문자';

  return (
    <>
      <StorySection
        title="인증 코드 입력 제어"
        description="Base UI가 각 입력칸의 입력, 이동, 덮어쓰기, 붙여넣기, 문자 필터링, 형식 변환, 입력 완료를 관리합니다."
      >
        <StoryControls>
          <StorySelectControl<OTPFieldSize>
            label="크기"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<StoryValidationType>
            label="허용 문자"
            options={validationOptions}
            value={validationType}
            onValueChange={(nextValidationType) => {
              setValidationType(nextValidationType);
              setValue('');
              setStatus('코드 입력 대기 중');
            }}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid w-fit max-w-full gap-4">
            <Field name="verificationCode">
              <FieldLabel>인증 코드</FieldLabel>
              <OTPField
                length={codeLength}
                value={value}
                size={size}
                validationType={validationType}
                normalizeValue={
                  validationType === 'alphanumeric'
                    ? (nextValue) => nextValue.toUpperCase()
                    : undefined
                }
                onValueChange={(nextValue, details) => {
                  setValue(nextValue);
                  setStatus(`변경 이유: ${details.reason}`);
                }}
                onValueInvalid={(attemptedValue) => {
                  setStatus(`허용하지 않는 문자를 제외했습니다: ${attemptedValue}`);
                }}
                onValueComplete={(_, details) => {
                  setStatus(`입력 완료 이유: ${details.reason}`);
                }}
              >
                {Array.from({ length: codeLength }, (_, index) => (
                  <OTPFieldInput
                    key={index}
                    aria-label={
                      index === 0
                        ? undefined
                        : `${codeLength}자리 중 ${index + 1}번째 ${slotName}`
                    }
                  />
                ))}
              </OTPField>
              <FieldDescription>
                {validationType === 'numeric'
                  ? '기기로 전송된 6자리 코드를 입력하세요.'
                  : '영문은 대문자로 변환하며, 허용하지 않는 기호는 제외합니다.'}
              </FieldDescription>
            </Field>

            <div className="flex items-center justify-between gap-4">
              <span
                aria-live="polite"
                className="min-w-0 truncate text-xs font-medium text-muted-foreground"
              >
                {status}
              </span>
              <Button
                type="button"
                appearance="ghost"
                tone="neutral"
                size="sm"
                disabled={!value}
                onClick={() => {
                  setValue('');
                  setStatus('코드 입력 대기 중');
                }}
              >
                <RotateCcwIcon aria-hidden="true" />
                초기화
              </Button>
            </div>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="입력칸 묶기와 문자 숨기기"
        description="입력칸을 나눠 보여도 값은 하나로 관리합니다. Separator는 구분 의미를 유지하며, mask는 입력 문자의 표시만 바꿉니다."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-fit max-w-full gap-8">
            <Field name="recoveryCode">
              <FieldLabel>복구 코드</FieldLabel>
              <OTPField
                length={codeLength}
                validationType="alphanumeric"
                normalizeValue={(nextValue) => nextValue.toUpperCase()}
              >
                <OTPFieldGroup>
                  {Array.from({ length: 3 }, (_, index) => (
                    <OTPFieldInput
                      key={index}
                      placeholder="•"
                      aria-label={
                        index === 0
                          ? undefined
                          : `${codeLength}자리 중 ${index + 1}번째 문자`
                      }
                    />
                  ))}
                </OTPFieldGroup>
                <OTPFieldSeparator />
                <OTPFieldGroup>
                  {Array.from({ length: 3 }, (_, index) => (
                    <OTPFieldInput
                      key={index + 3}
                      placeholder="•"
                      aria-label={`${codeLength}자리 중 ${index + 4}번째 문자`}
                    />
                  ))}
                </OTPFieldGroup>
              </OTPField>
              <FieldDescription>입력 형식: ABC-123</FieldDescription>
            </Field>

            <Field name="privateAccessCode">
              <FieldLabel>비공개 접근 코드</FieldLabel>
              <OTPField length={4} mask>
                {Array.from({ length: 4 }, (_, index) => (
                  <OTPFieldInput
                    key={index}
                    aria-label={
                      index === 0 ? undefined : `4자리 중 ${index + 1}번째 숫자`
                    }
                  />
                ))}
              </OTPField>
              <FieldDescription>입력한 문자는 화면에서 숨겨집니다.</FieldDescription>
            </Field>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="입력 완료 시 폼 제출"
        description="autoSubmit을 사용하면 마지막 입력칸이 채워지는 즉시 연결된 Base UI Form을 제출합니다."
      >
        <PreviewCanvas>
          <Form<{ signInCode: string }>
            aria-label="로그인 코드 확인"
            className="mx-auto grid w-fit max-w-full gap-4"
            onFormSubmit={(values) => setSubmittedCode(values.signInCode)}
            onReset={() => setSubmittedCode('')}
          >
            <Field name="signInCode">
              <FieldLabel>로그인 코드</FieldLabel>
              <OTPField length={codeLength} required autoSubmit>
                {Array.from({ length: codeLength }, (_, index) => (
                  <OTPFieldInput
                    key={index}
                    aria-label={
                      index === 0
                        ? undefined
                        : `${codeLength}자리 중 ${index + 1}번째 숫자`
                    }
                  />
                ))}
              </OTPField>
              <FieldDescription>
                6칸을 모두 입력하면 폼이 자동으로 제출됩니다.
              </FieldDescription>
              <FieldError match="valueMissing">코드를 끝까지 입력하세요.</FieldError>
            </Field>

            <div className="flex items-center justify-between gap-4">
              <span aria-live="polite" className="text-xs font-semibold text-brand-text">
                {submittedCode
                  ? `제출한 코드: ${submittedCode}`
                  : '아직 제출하지 않았습니다'}
              </span>
              <Button type="reset" appearance="soft" tone="neutral" size="sm">
                폼 초기화
              </Button>
            </div>
          </Form>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
