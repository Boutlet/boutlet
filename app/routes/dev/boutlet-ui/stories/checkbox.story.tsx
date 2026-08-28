import { useState } from 'react';

import { Checkbox } from '~/components-v2/ui/primitives/checkbox';
import { Field, FieldDescription, FieldLabel } from '~/components-v2/ui/primitives/field';

import { PreviewCanvas, StorySection } from '../components/component-preview';

export function CheckboxStory() {
  const [notifications, setNotifications] = useState(true);

  return (
    <StorySection
      title="Controlled and semantic states"
      description="The visible control stays connected to Base UI's hidden native input and Field state."
    >
      <PreviewCanvas>
        <div className="mx-auto grid w-full max-w-sm gap-5">
          <Field name="market-notifications">
            <FieldLabel className="flex w-full cursor-pointer items-start gap-3 text-sm">
              <Checkbox checked={notifications} onCheckedChange={setNotifications} />
              <span className="grid gap-0.5">
                <span>Market notifications</span>
                <span className="text-xs font-normal text-muted-foreground">
                  Receive important price and portfolio alerts.
                </span>
              </span>
            </FieldLabel>
            <FieldDescription className="ml-7">
              Current value: {notifications ? 'checked' : 'unchecked'}
            </FieldDescription>
          </Field>

          <div className="grid gap-3 rounded-[0.75rem] border border-border bg-surface-raised p-4">
            <Field name="small-checkbox">
              <FieldLabel className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
                <Checkbox size="sm" defaultChecked />
                Small checked
              </FieldLabel>
            </Field>
            <Field name="mixed-checkbox">
              <FieldLabel className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
                <Checkbox indeterminate />
                Indeterminate
              </FieldLabel>
            </Field>
            <Field name="disabled-checkbox" disabled>
              <FieldLabel className="flex cursor-not-allowed items-center gap-2.5 text-xs font-medium text-muted-foreground">
                <Checkbox defaultChecked />
                Disabled checked
              </FieldLabel>
            </Field>
          </div>
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
