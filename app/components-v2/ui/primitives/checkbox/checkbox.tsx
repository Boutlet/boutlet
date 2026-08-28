import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox';
import { CheckIcon, MinusIcon } from 'lucide-react';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { checkboxVariants } from './checkbox.variants';

const styles = checkboxVariants();

export type CheckboxProps = React.ComponentProps<typeof BaseCheckbox.Root> &
  VariantProps<typeof checkboxVariants>;

export function Checkbox({ children, className, size, ...props }: CheckboxProps) {
  return (
    <BaseCheckbox.Root
      {...props}
      data-slot="checkbox"
      className={mergeStateClassName<BaseCheckbox.Root.State>(
        checkboxVariants({ size }).root(),
        className,
      )}
    >
      {children === undefined ? <CheckboxIndicator /> : children}
    </BaseCheckbox.Root>
  );
}

export type CheckboxIndicatorProps = React.ComponentProps<typeof BaseCheckbox.Indicator>;

export function CheckboxIndicator({
  children,
  className,
  ...props
}: CheckboxIndicatorProps) {
  return (
    <BaseCheckbox.Indicator
      {...props}
      data-slot="checkbox-indicator"
      className={mergeStateClassName<BaseCheckbox.Indicator.State>(
        styles.indicator(),
        className,
      )}
    >
      {children === undefined ? (
        <>
          <CheckIcon data-slot="checkbox-check-icon" aria-hidden="true" />
          <MinusIcon data-slot="checkbox-indeterminate-icon" aria-hidden="true" />
        </>
      ) : (
        children
      )}
    </BaseCheckbox.Indicator>
  );
}
