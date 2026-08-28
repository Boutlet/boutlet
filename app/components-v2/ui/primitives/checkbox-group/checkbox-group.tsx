import { CheckboxGroup as BaseCheckboxGroup } from '@base-ui/react/checkbox-group';
import type * as React from 'react';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { checkboxGroupVariants } from './checkbox-group.variants';

export type CheckboxGroupProps = React.ComponentProps<typeof BaseCheckboxGroup>;

export function CheckboxGroup({ className, ...props }: CheckboxGroupProps) {
  return (
    <BaseCheckboxGroup
      {...props}
      data-slot="checkbox-group"
      className={mergeStateClassName<BaseCheckboxGroup.State>(
        checkboxGroupVariants(),
        className,
      )}
    />
  );
}
