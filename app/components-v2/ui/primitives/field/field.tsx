import { Field as BaseField } from '@base-ui/react/field';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { inputVariants } from '~/components-v2/ui/primitives/input';
import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { fieldVariants } from './field.variants';

const fieldStyles = fieldVariants();

export type FieldProps = React.ComponentProps<typeof BaseField.Root>;

export function Field({ className, ...props }: FieldProps) {
  return (
    <BaseField.Root
      {...props}
      data-slot="field"
      className={mergeStateClassName<BaseField.Root.State>(fieldStyles.root(), className)}
    />
  );
}

export type FieldLabelProps = React.ComponentProps<typeof BaseField.Label>;

export function FieldLabel({ className, ...props }: FieldLabelProps) {
  return (
    <BaseField.Label
      {...props}
      data-slot="field-label"
      className={mergeStateClassName<BaseField.Label.State>(
        fieldStyles.label(),
        className,
      )}
    />
  );
}

export type FieldControlProps = React.ComponentProps<typeof BaseField.Control> &
  VariantProps<typeof inputVariants>;

export function FieldControl({ className, controlSize, ...props }: FieldControlProps) {
  return (
    <BaseField.Control
      {...props}
      data-slot="field-control"
      className={mergeStateClassName<BaseField.Control.State>(
        inputVariants({ controlSize }),
        className,
      )}
    />
  );
}

export type FieldDescriptionProps = React.ComponentProps<typeof BaseField.Description>;

export function FieldDescription({ className, ...props }: FieldDescriptionProps) {
  return (
    <BaseField.Description
      {...props}
      data-slot="field-description"
      className={mergeStateClassName<BaseField.Description.State>(
        fieldStyles.description(),
        className,
      )}
    />
  );
}

export type FieldItemProps = React.ComponentProps<typeof BaseField.Item>;

export function FieldItem({ className, ...props }: FieldItemProps) {
  return (
    <BaseField.Item
      {...props}
      data-slot="field-item"
      className={mergeStateClassName<BaseField.Item.State>(fieldStyles.item(), className)}
    />
  );
}

export type FieldErrorProps = React.ComponentProps<typeof BaseField.Error>;

export function FieldError({ className, ...props }: FieldErrorProps) {
  return (
    <BaseField.Error
      {...props}
      data-slot="field-error"
      className={mergeStateClassName<BaseField.Error.State>(
        fieldStyles.error(),
        className,
      )}
    />
  );
}

export type FieldValidityProps = React.ComponentProps<typeof BaseField.Validity>;

export function FieldValidity(props: FieldValidityProps) {
  return <BaseField.Validity {...props} />;
}
