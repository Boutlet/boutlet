import { Fieldset as BaseFieldset } from '@base-ui/react/fieldset';
import type * as React from 'react';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { fieldsetVariants } from './fieldset.variants';

const fieldsetStyles = fieldsetVariants();

export type FieldsetProps = React.ComponentProps<typeof BaseFieldset.Root>;

export function Fieldset({ className, ...props }: FieldsetProps) {
  return (
    <BaseFieldset.Root
      {...props}
      data-slot="fieldset"
      className={mergeStateClassName<BaseFieldset.Root.State>(
        fieldsetStyles.root(),
        className,
      )}
    />
  );
}

export type FieldsetLegendProps = React.ComponentProps<typeof BaseFieldset.Legend>;

export function FieldsetLegend({ className, ...props }: FieldsetLegendProps) {
  return (
    <BaseFieldset.Legend
      {...props}
      data-slot="fieldset-legend"
      className={mergeStateClassName<BaseFieldset.Legend.State>(
        fieldsetStyles.legend(),
        className,
      )}
    />
  );
}
