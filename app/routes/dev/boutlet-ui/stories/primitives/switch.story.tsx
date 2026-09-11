import { useState } from 'react';

import { Field, FieldDescription, FieldLabel } from '~/components/ui/primitives/field';
import { Switch, type SwitchProps } from '~/components/ui/primitives/switch';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type SwitchSize = NonNullable<SwitchProps['size']>;
type SwitchTone = NonNullable<SwitchProps['tone']>;

const sizeOptions = [
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
] as const satisfies readonly { label: string; value: SwitchSize }[];

const toneOptions = [
  { label: 'Brand', value: 'brand' },
  { label: 'Neutral', value: 'neutral' },
  { label: 'Danger', value: 'danger' },
] as const satisfies readonly { label: string; value: SwitchTone }[];

export function SwitchStory() {
  const [livePrices, setLivePrices] = useState(true);
  const [size, setSize] = useState<SwitchSize>('md');
  const [tone, setTone] = useState<SwitchTone>('brand');

  return (
    <>
      <StorySection
        title="Controlled setting"
        description="Switches represent settings that take effect immediately rather than choices waiting for form submission."
      >
        <StoryControls>
          <StorySelectControl<SwitchSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<SwitchTone>
            label="Tone"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
        </StoryControls>

        <PreviewCanvas>
          <Field name="live-prices" className="mx-auto max-w-sm">
            <FieldLabel className="flex w-full cursor-pointer items-center justify-between gap-6 rounded-[0.75rem] border border-border bg-surface-raised p-4">
              <span className="grid gap-0.5">
                <span>Live price updates</span>
                <span className="text-xs font-normal text-muted-foreground">
                  Refresh market prices as new trades arrive.
                </span>
              </span>
              <Switch
                checked={livePrices}
                size={size}
                tone={tone}
                onCheckedChange={setLivePrices}
              />
            </FieldLabel>
            <FieldDescription>
              Current state: {livePrices ? 'enabled' : 'disabled'}
            </FieldDescription>
          </Field>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="States"
        description="Readonly preserves focus and form semantics, while disabled removes interaction."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-sm gap-3 rounded-[0.75rem] border border-border bg-surface-raised p-4">
            <Field name="switch-unchecked">
              <FieldLabel className="flex cursor-pointer items-center justify-between gap-4 text-sm">
                Unchecked
                <Switch size={size} tone={tone} />
              </FieldLabel>
            </Field>
            <Field name="switch-checked">
              <FieldLabel className="flex cursor-pointer items-center justify-between gap-4 text-sm">
                Checked
                <Switch defaultChecked size={size} tone={tone} />
              </FieldLabel>
            </Field>
            <Field name="switch-readonly">
              <FieldLabel className="flex cursor-default items-center justify-between gap-4 text-sm">
                Readonly
                <Switch readOnly defaultChecked size={size} tone={tone} />
              </FieldLabel>
            </Field>
            <Field name="switch-disabled" disabled>
              <FieldLabel className="flex cursor-not-allowed items-center justify-between gap-4 text-sm text-muted-foreground">
                Disabled
                <Switch defaultChecked size={size} tone={tone} />
              </FieldLabel>
            </Field>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
