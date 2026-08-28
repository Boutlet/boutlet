import { Radio as BaseRadio } from '@base-ui/react/radio';
import { RadioGroup as BaseRadioGroup } from '@base-ui/react/radio-group';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { radioVariants } from './radio.variants';

const styles = radioVariants();

export type RadioGroupProps<Value = unknown> = BaseRadioGroup.Props<Value>;

export function RadioGroup<Value = unknown>({
  className,
  ...props
}: RadioGroupProps<Value>): React.JSX.Element {
  return (
    <BaseRadioGroup<Value>
      {...props}
      data-slot="radio-group"
      className={mergeStateClassName<BaseRadioGroup.State>(styles.group(), className)}
    />
  );
}

export type RadioProps<Value = unknown> = BaseRadio.Root.Props<Value> &
  VariantProps<typeof radioVariants>;

export function Radio<Value = unknown>({
  children,
  className,
  size,
  tone,
  ...props
}: RadioProps<Value>): React.JSX.Element {
  return (
    <BaseRadio.Root<Value>
      {...props}
      data-slot="radio"
      className={mergeStateClassName<BaseRadio.Root.State>(
        radioVariants({ size, tone }).root(),
        className,
      )}
    >
      {children === undefined ? <RadioIndicator /> : children}
    </BaseRadio.Root>
  );
}

export type RadioIndicatorProps = BaseRadio.Indicator.Props;

export function RadioIndicator({ children, className, ...props }: RadioIndicatorProps) {
  return (
    <BaseRadio.Indicator
      {...props}
      data-slot="radio-indicator"
      className={mergeStateClassName<BaseRadio.Indicator.State>(
        styles.indicator(),
        className,
      )}
    >
      {children === undefined ? <span data-slot="radio-dot" /> : children}
    </BaseRadio.Indicator>
  );
}
