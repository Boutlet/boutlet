import { RotateCcwIcon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components-v2/ui/primitives/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '~/components-v2/ui/primitives/field';
import { Form } from '~/components-v2/ui/primitives/form';
import {
  OTPField,
  OTPFieldGroup,
  OTPFieldInput,
  type OTPFieldProps,
  OTPFieldSeparator,
  type OTPFieldValidationType,
} from '~/components-v2/ui/primitives/otp-field';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../components/component-preview';
import { StorySelectControl } from '../components/story-select-control';

type OTPFieldSize = NonNullable<OTPFieldProps['size']>;
type StoryValidationType = Extract<OTPFieldValidationType, 'alphanumeric' | 'numeric'>;

const codeLength = 6;

const sizeOptions = [
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
] as const satisfies readonly { label: string; value: OTPFieldSize }[];

const validationOptions = [
  { label: 'Numeric', value: 'numeric' },
  { label: 'Alphanumeric', value: 'alphanumeric' },
] as const satisfies readonly { label: string; value: StoryValidationType }[];

export function OTPFieldStory() {
  const [value, setValue] = useState('');
  const [size, setSize] = useState<OTPFieldSize>('md');
  const [validationType, setValidationType] = useState<StoryValidationType>('numeric');
  const [status, setStatus] = useState('Waiting for a code');
  const [submittedCode, setSubmittedCode] = useState('');

  const slotName = validationType === 'numeric' ? 'Digit' : 'Character';

  return (
    <>
      <StorySection
        title="Controlled verification code"
        description="Typing, navigation, replacement, paste, filtering, normalization, and completion are managed by Base UI across real input elements."
      >
        <StoryControls>
          <StorySelectControl<OTPFieldSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<StoryValidationType>
            label="Validation"
            options={validationOptions}
            value={validationType}
            onValueChange={(nextValidationType) => {
              setValidationType(nextValidationType);
              setValue('');
              setStatus('Waiting for a code');
            }}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid w-fit max-w-full gap-4">
            <Field name="verificationCode">
              <FieldLabel>Verification code</FieldLabel>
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
                  setStatus(`Changed by ${details.reason}`);
                }}
                onValueInvalid={(attemptedValue) => {
                  setStatus(`Unsupported characters ignored: ${attemptedValue}`);
                }}
                onValueComplete={(_, details) => {
                  setStatus(`Complete by ${details.reason}`);
                }}
              >
                {Array.from({ length: codeLength }, (_, index) => (
                  <OTPFieldInput
                    key={index}
                    aria-label={
                      index === 0
                        ? undefined
                        : `${slotName} ${index + 1} of ${codeLength}`
                    }
                  />
                ))}
              </OTPField>
              <FieldDescription>
                {validationType === 'numeric'
                  ? 'Enter the six-digit code sent to your device.'
                  : 'Letters are normalized to uppercase; unsupported symbols are ignored.'}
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
                  setStatus('Waiting for a code');
                }}
              >
                <RotateCcwIcon aria-hidden="true" />
                Reset
              </Button>
            </div>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Grouped and masked layouts"
        description="Visual groups do not change the single value model. Separator remains semantic, while mask only changes how entered characters are displayed."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-fit max-w-full gap-8">
            <Field name="recoveryCode">
              <FieldLabel>Recovery code</FieldLabel>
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
                          : `Character ${index + 1} of ${codeLength}`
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
                      aria-label={`Character ${index + 4} of ${codeLength}`}
                    />
                  ))}
                </OTPFieldGroup>
              </OTPField>
              <FieldDescription>Format: ABC-123</FieldDescription>
            </Field>

            <Field name="privateAccessCode">
              <FieldLabel>Private access code</FieldLabel>
              <OTPField length={4} mask>
                {Array.from({ length: 4 }, (_, index) => (
                  <OTPFieldInput
                    key={index}
                    aria-label={index === 0 ? undefined : `Digit ${index + 1} of 4`}
                  />
                ))}
              </OTPField>
              <FieldDescription>
                Entered characters are obscured on the screen.
              </FieldDescription>
            </Field>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Form completion"
        description="autoSubmit submits the owning Base UI Form immediately after the final slot is accepted."
      >
        <PreviewCanvas>
          <Form<{ signInCode: string }>
            aria-label="Verify sign-in code"
            className="mx-auto grid w-fit max-w-full gap-4"
            onFormSubmit={(values) => setSubmittedCode(values.signInCode)}
            onReset={() => setSubmittedCode('')}
          >
            <Field name="signInCode">
              <FieldLabel>Sign-in code</FieldLabel>
              <OTPField length={codeLength} required autoSubmit>
                {Array.from({ length: codeLength }, (_, index) => (
                  <OTPFieldInput
                    key={index}
                    aria-label={
                      index === 0 ? undefined : `Digit ${index + 1} of ${codeLength}`
                    }
                  />
                ))}
              </OTPField>
              <FieldDescription>
                The form submits automatically when all six slots are filled.
              </FieldDescription>
              <FieldError match="valueMissing">Enter the complete code.</FieldError>
            </Field>

            <div className="flex items-center justify-between gap-4">
              <span aria-live="polite" className="text-xs font-semibold text-brand-text">
                {submittedCode ? `Submitted ${submittedCode}` : 'Not submitted'}
              </span>
              <Button type="reset" appearance="soft" tone="neutral" size="sm">
                Reset form
              </Button>
            </div>
          </Form>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
