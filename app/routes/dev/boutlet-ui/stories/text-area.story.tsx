import { useState } from 'react';

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '~/components-v2/ui/primitives/field';
import { TextArea, type TextAreaProps } from '~/components-v2/ui/primitives/text-area';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../components/component-preview';
import { StorySelectControl } from '../components/story-select-control';

type TextAreaControlSize = NonNullable<TextAreaProps['controlSize']>;
type TextAreaResize = NonNullable<TextAreaProps['resize']>;

const sizeOptions = [
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
] as const satisfies readonly { label: string; value: TextAreaControlSize }[];

const resizeOptions = [
  { label: 'Vertical', value: 'vertical' },
  { label: 'Horizontal', value: 'horizontal' },
  { label: 'Both', value: 'both' },
  { label: 'None', value: 'none' },
] as const satisfies readonly { label: string; value: TextAreaResize }[];

export function TextAreaStory() {
  const [controlSize, setControlSize] = useState<TextAreaControlSize>('md');
  const [resize, setResize] = useState<TextAreaResize>('vertical');
  const [bio, setBio] = useState('');
  const [feedback, setFeedback] = useState('');

  return (
    <>
      <StorySection
        title="Playground"
        description="The native textarea API remains available while controlSize shares Input's density and onValueChange provides the same controlled-value contract."
      >
        <StoryControls>
          <StorySelectControl<TextAreaControlSize>
            label="Control size"
            options={sizeOptions}
            value={controlSize}
            onValueChange={setControlSize}
          />
          <StorySelectControl<TextAreaResize>
            label="Resize"
            options={resizeOptions}
            value={resize}
            onValueChange={setResize}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto w-full max-w-lg">
            <label
              htmlFor="bui-text-area-bio"
              className="mb-1.5 block text-xs font-semibold text-foreground"
            >
              Profile bio
            </label>
            <TextArea
              id="bui-text-area-bio"
              controlSize={controlSize}
              resize={resize}
              rows={4}
              maxLength={240}
              value={bio}
              placeholder="Share what you are building"
              onValueChange={setBio}
            />
            <p className="mt-1.5 text-right text-[11px] text-muted-foreground">
              {bio.length}/240
            </p>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Field validation"
        description="TextArea renders through Base UI Field.Control, so labels, descriptions, native validity, touched state, and Form errors are connected automatically."
      >
        <PreviewCanvas>
          <Field name="feedback" validationMode="onBlur" className="mx-auto max-w-lg">
            <FieldLabel>Product feedback</FieldLabel>
            <TextArea
              required
              minLength={20}
              maxLength={500}
              value={feedback}
              placeholder="Tell us what should be improved"
              onValueChange={setFeedback}
            />
            <FieldDescription>Use at least 20 characters.</FieldDescription>
            <FieldError match="valueMissing">Enter your feedback.</FieldError>
            <FieldError match="tooShort">
              Feedback must contain at least 20 characters.
            </FieldError>
          </Field>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Native states"
        description="Native disabled, readOnly, rows, wrap, and aria-invalid attributes use the same visual state language as Input."
      >
        <div className="grid gap-4 rounded-[0.875rem] border border-border bg-surface p-4 t:grid-cols-2">
          <TextArea aria-label="Default text area" rows={3} placeholder="Default" />
          <TextArea
            aria-label="Filled text area"
            rows={3}
            defaultValue="A filled multiline value."
          />
          <TextArea
            aria-label="Invalid text area"
            aria-invalid
            rows={3}
            resize="none"
            placeholder="Invalid"
          />
          <TextArea
            aria-label="Disabled text area"
            disabled
            rows={3}
            placeholder="Disabled"
          />
          <TextArea
            aria-label="Read-only text area"
            readOnly
            rows={3}
            wrap="soft"
            defaultValue="This content can be selected but not edited."
            className="t:col-span-2"
          />
        </div>
      </StorySection>
    </>
  );
}
