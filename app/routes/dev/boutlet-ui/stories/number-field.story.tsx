import { useState } from 'react';

import { Field, FieldDescription, FieldLabel } from '~/components-v2/ui/primitives/field';
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
  NumberFieldScrubAreaCursor,
} from '~/components-v2/ui/primitives/number-field';

import { PreviewCanvas, StorySection } from '../components/component-preview';

export function NumberFieldStory() {
  const [amount, setAmount] = useState<number | null>(1250);
  const [changeReason, setChangeReason] = useState('initial');

  return (
    <StorySection
      title="Formatted numeric value"
      description="Use the buttons, arrow keys, mouse wheel, or drag the label to change the raw numeric value."
    >
      <PreviewCanvas>
        <div className="mx-auto grid w-full max-w-sm gap-3">
          <Field name="budget">
            <NumberField
              value={amount}
              min={0}
              max={10000}
              step={50}
              largeStep={500}
              allowWheelScrub
              format={{
                style: 'currency',
                currency: 'USD',
                maximumFractionDigits: 0,
              }}
              onValueChange={(value, details) => {
                setAmount(value);
                setChangeReason(details.reason);
              }}
            >
              <NumberFieldScrubArea>
                <FieldLabel>Monthly budget</FieldLabel>
                <span aria-hidden="true" className="text-[10px] text-muted-foreground">
                  Drag
                </span>
                <NumberFieldScrubAreaCursor />
              </NumberFieldScrubArea>

              <NumberFieldGroup>
                <NumberFieldDecrement />
                <NumberFieldInput />
                <NumberFieldIncrement />
              </NumberFieldGroup>
            </NumberField>

            <FieldDescription>
              Range $0–$10,000 · step $50 · Shift step $500
            </FieldDescription>
          </Field>

          <div className="flex items-center justify-between rounded-[0.6875rem] border border-border bg-surface-raised px-3 py-2 text-xs">
            <span className="text-muted-foreground">Raw value</span>
            <span className="font-semibold text-foreground tabular-nums">
              {amount ?? 'null'} · {changeReason}
            </span>
          </div>
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
