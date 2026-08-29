import { ToggleGroup as BaseToggleGroup } from '@base-ui/react/toggle-group';
import type { VariantProps } from 'tailwind-variants';

import type { ToggleStyleOptions } from '~/components-v2/ui/primitives/toggle/toggle-style-context';
import { ToggleStyleProvider } from '~/components-v2/ui/primitives/toggle/toggle-style-context';
import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { toggleGroupVariants } from './toggle-group.variants';

export type ToggleGroupChangeEventReason = BaseToggleGroup.ChangeEventReason;
export type ToggleGroupChangeEventDetails = BaseToggleGroup.ChangeEventDetails;
export type ToggleGroupState = BaseToggleGroup.State;
export type ToggleGroupOrientation = BaseToggleGroup.State['orientation'];
export type ToggleGroupProps<Value extends string = string> =
  BaseToggleGroup.Props<Value> &
    ToggleStyleOptions &
    VariantProps<typeof toggleGroupVariants>;

export function ToggleGroup<Value extends string = string>({
  appearance,
  attached,
  children,
  className,
  size,
  tone,
  ...props
}: ToggleGroupProps<Value>) {
  const resolvedAttached = attached ?? true;

  return (
    <ToggleStyleProvider appearance={appearance} size={size} tone={tone}>
      <BaseToggleGroup<Value>
        {...props}
        data-slot="toggle-group"
        data-attached={resolvedAttached}
        className={mergeStateClassName<BaseToggleGroup.State>(
          toggleGroupVariants({ attached: resolvedAttached }),
          className,
        )}
      >
        {children}
      </BaseToggleGroup>
    </ToggleStyleProvider>
  );
}
