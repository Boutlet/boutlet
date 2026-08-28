import { useState } from 'react';

import { Button } from '~/components-v2/ui/primitives/button';
import {
  Field,
  FieldControl,
  FieldDescription,
  FieldLabel,
} from '~/components-v2/ui/primitives/field';
import { Fieldset, FieldsetLegend } from '~/components-v2/ui/primitives/fieldset';

import { PreviewCanvas, StorySection } from '../components/component-preview';

export function FieldsetStory() {
  const [disabled, setDisabled] = useState(false);

  return (
    <StorySection
      title="Related fields"
      description="The native fieldset groups controls under one accessible legend and propagates its disabled state to every nested Field."
    >
      <PreviewCanvas>
        <div className="mx-auto grid w-full max-w-md gap-4">
          <div className="flex items-center justify-end">
            <Button
              appearance="outline"
              tone="neutral"
              size="sm"
              onClick={() => setDisabled((value) => !value)}
            >
              {disabled ? 'Enable fields' : 'Disable fields'}
            </Button>
          </div>

          <Fieldset disabled={disabled}>
            <FieldsetLegend>Billing details</FieldsetLegend>

            <Field name="company">
              <FieldLabel>Company</FieldLabel>
              <FieldControl placeholder="Enter company name" />
              <FieldDescription>The legal name shown on your invoice.</FieldDescription>
            </Field>

            <Field name="taxId">
              <FieldLabel>Tax ID</FieldLabel>
              <FieldControl placeholder="Enter fiscal number" />
            </Field>
          </Fieldset>
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
