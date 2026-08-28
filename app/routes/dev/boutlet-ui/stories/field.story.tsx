import { useState } from 'react';

import {
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldValidity,
} from '~/components-v2/ui/primitives/field';
import { Input } from '~/components-v2/ui/primitives/input';

import { PreviewCanvas, StorySection } from '../components/component-preview';

export function FieldStory() {
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('hello@boutlet.com');
  const [emailTouched, setEmailTouched] = useState(false);
  const emailInvalid = emailTouched && !email.includes('@');

  return (
    <>
      <StorySection
        title="Native validation"
        description="FieldControl shares Input's visual variants while Base UI associates the label, description, and native validation errors."
      >
        <PreviewCanvas>
          <Field name="handle" validationMode="onBlur" className="mx-auto max-w-sm">
            <FieldLabel>Boutlet handle</FieldLabel>
            <FieldControl
              required
              minLength={3}
              value={handle}
              placeholder="e.g. boutlet-studio"
              onValueChange={setHandle}
            />
            <FieldDescription>
              Use at least three characters. Validation runs when the control loses focus.
            </FieldDescription>
            <FieldError match="valueMissing">Enter a handle.</FieldError>
            <FieldError match="tooShort">
              The handle must contain at least three characters.
            </FieldError>
            <FieldValidity>
              {({ validity, value }) =>
                value && validity.valid ? (
                  <span className="text-xs font-medium text-brand-text">
                    This handle is ready.
                  </span>
                ) : null
              }
            </FieldValidity>
          </Field>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Externally controlled state"
        description="Form libraries keep ownership of value, touched, dirty, and invalid state; Field only reflects it."
      >
        <PreviewCanvas>
          <Field
            name="email"
            invalid={emailInvalid}
            touched={emailTouched}
            dirty={email !== 'hello@boutlet.com'}
            className="mx-auto max-w-sm"
          >
            <FieldLabel>Email</FieldLabel>
            <Input
              value={email}
              placeholder="you@example.com"
              onBlur={() => setEmailTouched(true)}
              onValueChange={setEmail}
            />
            <FieldDescription>
              This mirrors the state contract used by React Hook Form and TanStack Form.
            </FieldDescription>
            <FieldError match={emailInvalid}>Enter a valid email address.</FieldError>
          </Field>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
