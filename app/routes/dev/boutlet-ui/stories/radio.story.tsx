import { useState } from 'react';

import {
  Field,
  FieldDescription,
  FieldItem,
  FieldLabel,
} from '~/components-v2/ui/primitives/field';
import { Fieldset, FieldsetLegend } from '~/components-v2/ui/primitives/fieldset';
import { Radio, RadioGroup, type RadioProps } from '~/components-v2/ui/primitives/radio';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../components/component-preview';
import { StorySelectControl } from '../components/story-select-control';

const deliveryOptions = [
  {
    value: 'instant',
    label: 'Instant',
    description: 'Send each important market event as it happens.',
  },
  {
    value: 'daily',
    label: 'Daily digest',
    description: 'Bundle the day’s market and portfolio activity.',
  },
  {
    value: 'weekly',
    label: 'Weekly outlook',
    description: 'Receive one curated briefing every Monday.',
  },
] as const;

type DeliveryValue = (typeof deliveryOptions)[number]['value'];
type RadioSize = NonNullable<RadioProps<DeliveryValue>['size']>;
type RadioTone = NonNullable<RadioProps<DeliveryValue>['tone']>;

const sizeOptions = [
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
] as const satisfies readonly { label: string; value: RadioSize }[];

const toneOptions = [
  { label: 'Brand', value: 'brand' },
  { label: 'Neutral', value: 'neutral' },
  { label: 'Danger', value: 'danger' },
] as const satisfies readonly { label: string; value: RadioTone }[];

export function RadioStory() {
  const [delivery, setDelivery] = useState<DeliveryValue>('daily');
  const [size, setSize] = useState<RadioSize>('md');
  const [tone, setTone] = useState<RadioTone>('brand');

  return (
    <StorySection
      title="Controlled group"
      description="Arrow keys move selection within the group while Tab enters or leaves it as a single form control."
    >
      <StoryControls>
        <StorySelectControl<RadioSize>
          label="Size"
          options={sizeOptions}
          value={size}
          onValueChange={setSize}
        />
        <StorySelectControl<RadioTone>
          label="Tone"
          options={toneOptions}
          value={tone}
          onValueChange={setTone}
        />
      </StoryControls>

      <PreviewCanvas>
        <Field name="delivery-cadence" className="mx-auto max-w-md">
          <Fieldset
            render={
              <RadioGroup<DeliveryValue> value={delivery} onValueChange={setDelivery} />
            }
          >
            <FieldsetLegend>Alert delivery</FieldsetLegend>
            <FieldDescription>
              Choose one schedule for non-critical Boutlet notifications.
            </FieldDescription>

            <div className="grid gap-2">
              {deliveryOptions.map((option) => (
                <FieldItem key={option.value}>
                  <FieldLabel className="flex w-full cursor-pointer items-start gap-3 rounded-[0.6875rem] border border-border bg-surface-raised p-3 text-sm transition-colors hover:border-border-strong hover:bg-neutral-soft/35">
                    <Radio value={option.value} size={size} tone={tone} />
                    <span className="grid gap-0.5">
                      <span>{option.label}</span>
                      <span className="text-xs font-normal text-muted-foreground">
                        {option.description}
                      </span>
                    </span>
                  </FieldLabel>
                </FieldItem>
              ))}
            </div>
          </Fieldset>

          <div className="flex items-center justify-between rounded-[0.6875rem] border border-border bg-surface-raised px-3 py-2 text-xs">
            <span className="text-muted-foreground">Selected value</span>
            <span className="font-semibold text-foreground">{delivery}</span>
          </div>
        </Field>
      </PreviewCanvas>
    </StorySection>
  );
}
