import { Input as BaseInput } from '@base-ui/react/input';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { inputVariants } from './input.variants';

export type InputProps = React.ComponentProps<typeof BaseInput> &
  VariantProps<typeof inputVariants>;

export function Input({ className, controlSize, ...props }: InputProps) {
  return (
    <BaseInput
      {...props}
      data-slot="input"
      className={mergeStateClassName<BaseInput.State>(
        inputVariants({ controlSize }),
        className,
      )}
    />
  );
}
