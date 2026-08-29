import { Toggle as BaseToggle } from '@base-ui/react/toggle';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { toggleVariants } from './toggle.variants';
import { useToggleStyleContext } from './toggle-style-context';

export type ToggleChangeEventReason = BaseToggle.ChangeEventReason;
export type ToggleChangeEventDetails = BaseToggle.ChangeEventDetails;
export type ToggleState = BaseToggle.State;
export type ToggleProps<Value extends string = string> = BaseToggle.Props<Value> &
  VariantProps<typeof toggleVariants>;

export function Toggle<Value extends string = string>({
  appearance,
  className,
  size,
  tone,
  ...props
}: ToggleProps<Value>) {
  const groupStyle = useToggleStyleContext();
  const resolvedAppearance = appearance ?? groupStyle?.appearance;
  const resolvedSize = size ?? groupStyle?.size;
  const resolvedTone = tone ?? groupStyle?.tone;

  return (
    <BaseToggle<Value>
      {...props}
      data-slot="toggle"
      data-appearance={resolvedAppearance ?? 'ghost'}
      className={mergeStateClassName<BaseToggle.State>(
        toggleVariants({
          appearance: resolvedAppearance,
          size: resolvedSize,
          tone: resolvedTone,
        }),
        className,
      )}
    />
  );
}
