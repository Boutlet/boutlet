import { useState } from 'react';

import { Checkbox } from '~/components-v2/ui/primitives/checkbox';
import { CheckboxGroup } from '~/components-v2/ui/primitives/checkbox-group';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldItem,
  FieldLabel,
} from '~/components-v2/ui/primitives/field';
import { Fieldset, FieldsetLegend } from '~/components-v2/ui/primitives/fieldset';

import { PreviewCanvas, StorySection } from '../components/component-preview';

const signalOptions = [
  {
    value: 'price',
    label: 'Price movements',
    description: 'Large price changes and volatility events.',
  },
  {
    value: 'portfolio',
    label: 'Portfolio activity',
    description: 'Transfers, fills, and balance changes.',
  },
  {
    value: 'editorial',
    label: 'Boutlet editorial',
    description: 'Curated market stories and weekly outlooks.',
  },
] as const;

const signalValues = signalOptions.map((option) => option.value);

export function CheckboxGroupStory() {
  const [signals, setSignals] = useState<string[]>([
    signalOptions[0].value,
    signalOptions[1].value,
  ]);
  const invalid = signals.length === 0;

  return (
    <StorySection
      title="Shared selection state"
      description="The parent checkbox selects every known value and becomes indeterminate when only some children are selected."
    >
      <PreviewCanvas>
        <Field name="alert-signals" invalid={invalid} dirty className="mx-auto max-w-md">
          <Fieldset
            render={
              <CheckboxGroup
                value={signals}
                allValues={signalValues}
                onValueChange={setSignals}
              />
            }
          >
            <FieldsetLegend>Alert signals</FieldsetLegend>
            <FieldDescription>
              Choose which signals should appear in your Boutlet inbox.
            </FieldDescription>

            <FieldItem className="gap-0 border-b border-border pb-3">
              <FieldLabel className="flex w-full cursor-pointer items-start gap-3 text-sm">
                <Checkbox parent />
                <span className="grid gap-0.5">
                  <span>All signals</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    Toggle all available notification categories.
                  </span>
                </span>
              </FieldLabel>
            </FieldItem>

            <div className="grid gap-3 pl-7">
              {signalOptions.map((option) => (
                <FieldItem key={option.value} className="gap-0">
                  <FieldLabel className="flex w-full cursor-pointer items-start gap-3 text-sm">
                    <Checkbox value={option.value} />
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

            <FieldError match={invalid}>Select at least one alert signal.</FieldError>
          </Fieldset>
        </Field>
      </PreviewCanvas>
    </StorySection>
  );
}
