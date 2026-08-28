import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { Button } from '~/components-v2/ui/primitives/button';
import {
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '~/components-v2/ui/primitives/field';
import { Form, type FormProps } from '~/components-v2/ui/primitives/form';

import { PreviewCanvas, StorySection } from '../components/component-preview';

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
        title="Base UI validation"
        description="Form consolidates Field validation, focuses the first invalid control, and maps server errors back by field name."
      >
        <PreviewCanvas>
          <Form<AccessRequestValues>
            aria-label="Request Boutlet access"
            errors={serverErrors}
            validationMode="onBlur"
            className="mx-auto grid max-w-md gap-4"
            onFormSubmit={(values) => {
              if (values.inviteCode.toUpperCase() !== 'BOUTLET') {
                setServerErrors({ inviteCode: 'The invite code could not be verified.' });
                setAccessResult('');
                return;
              }

              setServerErrors({});
              setAccessResult(`Access requested for ${values.email}`);
            }}
          >
            <Field name="email">
              <FieldLabel>Work email</FieldLabel>
              <FieldControl
                type="email"
                required
                placeholder="you@company.com"
                autoComplete="email"
              />
              <FieldDescription>
                We will send the workspace invitation here.
              </FieldDescription>
              <FieldError />
            </Field>

            <Field name="inviteCode">
              <FieldLabel>Invite code</FieldLabel>
              <FieldControl required defaultValue="BOUTLET" autoComplete="off" />
              <FieldError />
            </Field>

            <Button type="submit">Request access</Button>
            <p aria-live="polite" className="min-h-5 text-xs font-medium text-brand-text">
              {accessResult}
            </p>
          </Form>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="React Hook Form"
        description="React Hook Form owns value and validation state; BUI Form forwards the native submit event while Field reflects the controller state."
      >
        <PreviewCanvas>
          <Form
            aria-label="Update public profile"
            className="mx-auto grid max-w-md gap-4"
            onSubmit={handleSubmit(async (values) => {
              await new Promise((resolve) => setTimeout(resolve, 250));
              setProfileResult(`Saved @${values.handle}`);
            })}
          >
            <Controller
              name="handle"
              control={control}
              rules={{
                required: 'Enter a handle.',
                minLength: { value: 3, message: 'Use at least three characters.' },
              }}
              render={({
                field: { name, ref, value, onBlur, onChange },
                fieldState: { invalid, isDirty, isTouched, error },
              }) => (
                <Field name={name} invalid={invalid} dirty={isDirty} touched={isTouched}>
                  <FieldLabel>Public handle</FieldLabel>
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
              Save profile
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
