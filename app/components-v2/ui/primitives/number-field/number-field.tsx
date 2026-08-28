import { NumberField as BaseNumberField } from '@base-ui/react/number-field';
import { MinusIcon, MoveHorizontalIcon, PlusIcon } from 'lucide-react';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { inputVariants } from '~/components-v2/ui/primitives/input';
import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { numberFieldVariants } from './number-field.variants';

const styles = numberFieldVariants();

export type NumberFieldProps = React.ComponentProps<typeof BaseNumberField.Root>;

export function NumberField({ className, ...props }: NumberFieldProps) {
  return (
    <BaseNumberField.Root
      {...props}
      data-slot="number-field"
      className={mergeStateClassName<BaseNumberField.Root.State>(
        styles.root(),
        className,
      )}
    />
  );
}

export type NumberFieldGroupProps = React.ComponentProps<typeof BaseNumberField.Group>;

export function NumberFieldGroup({ className, ...props }: NumberFieldGroupProps) {
  return (
    <BaseNumberField.Group
      {...props}
      data-slot="number-field-group"
      className={mergeStateClassName<BaseNumberField.Group.State>(
        styles.group(),
        className,
      )}
    />
  );
}

export type NumberFieldInputProps = React.ComponentProps<typeof BaseNumberField.Input> &
  VariantProps<typeof inputVariants>;

export function NumberFieldInput({
  className,
  controlSize,
  ...props
}: NumberFieldInputProps) {
  return (
    <BaseNumberField.Input
      {...props}
      data-slot="number-field-input"
      className={mergeStateClassName<BaseNumberField.Input.State>(
        inputVariants({ controlSize, className: styles.input() }),
        className,
      )}
    />
  );
}

export type NumberFieldDecrementProps = React.ComponentProps<
  typeof BaseNumberField.Decrement
>;

export function NumberFieldDecrement({
  children,
  className,
  ...props
}: NumberFieldDecrementProps) {
  return (
    <BaseNumberField.Decrement
      {...props}
      data-slot="number-field-decrement"
      className={mergeStateClassName<BaseNumberField.Decrement.State>(
        styles.stepper({ className: styles.decrement() }),
        className,
      )}
    >
      {children === undefined ? <MinusIcon aria-hidden="true" /> : children}
    </BaseNumberField.Decrement>
  );
}

export type NumberFieldIncrementProps = React.ComponentProps<
  typeof BaseNumberField.Increment
>;

export function NumberFieldIncrement({
  children,
  className,
  ...props
}: NumberFieldIncrementProps) {
  return (
    <BaseNumberField.Increment
      {...props}
      data-slot="number-field-increment"
      className={mergeStateClassName<BaseNumberField.Increment.State>(
        styles.stepper({ className: styles.increment() }),
        className,
      )}
    >
      {children === undefined ? <PlusIcon aria-hidden="true" /> : children}
    </BaseNumberField.Increment>
  );
}

export type NumberFieldScrubAreaProps = React.ComponentProps<
  typeof BaseNumberField.ScrubArea
>;

export function NumberFieldScrubArea({ className, ...props }: NumberFieldScrubAreaProps) {
  return (
    <BaseNumberField.ScrubArea
      {...props}
      data-slot="number-field-scrub-area"
      className={mergeStateClassName<BaseNumberField.ScrubArea.State>(
        styles.scrubArea(),
        className,
      )}
    />
  );
}

export type NumberFieldScrubAreaCursorProps = React.ComponentProps<
  typeof BaseNumberField.ScrubAreaCursor
>;

export function NumberFieldScrubAreaCursor({
  children,
  className,
  ...props
}: NumberFieldScrubAreaCursorProps) {
  return (
    <BaseNumberField.ScrubAreaCursor
      {...props}
      data-slot="number-field-scrub-area-cursor"
      className={mergeStateClassName<BaseNumberField.ScrubAreaCursor.State>(
        styles.scrubAreaCursor(),
        className,
      )}
    >
      {children === undefined ? <MoveHorizontalIcon aria-hidden="true" /> : children}
    </BaseNumberField.ScrubAreaCursor>
  );
}
