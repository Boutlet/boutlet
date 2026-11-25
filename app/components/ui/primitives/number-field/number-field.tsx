import { NumberField as BaseNumberField } from '@base-ui/react/number-field';
import { MinusIcon, MoveHorizontalIcon, PlusIcon } from 'lucide-react';
import type * as React from 'react';
import { createContext, useContext } from 'react';
import type { VariantProps } from 'tailwind-variants';

import { inputVariants } from '~/components/ui/primitives/input';
import { mergeStateClassName } from '~/components/utils/merge-state-class-name';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';

import { numberFieldVariants } from './number-field.variants';

const styles = numberFieldVariants();

type NumberFieldVariant = NonNullable<
  VariantProps<typeof numberFieldVariants>['variant']
>;
const NumberFieldVariantContext = createContext<NumberFieldVariant>('stepper');

export type NumberFieldProps = React.ComponentProps<typeof BaseNumberField.Root> &
  VariantProps<typeof numberFieldVariants>;

export function NumberField({
  className,
  variant = 'stepper',
  ...props
}: NumberFieldProps) {
  const language = useUiLanguage();
  return (
    <NumberFieldVariantContext.Provider value={variant}>
      <BaseNumberField.Root
        locale={language}
        {...props}
        data-slot="number-field"
        className={mergeStateClassName<BaseNumberField.Root.State>(
          styles.root(),
          className,
        )}
      />
    </NumberFieldVariantContext.Provider>
  );
}

export type NumberFieldGroupProps = React.ComponentProps<typeof BaseNumberField.Group>;

export function NumberFieldGroup({ className, ...props }: NumberFieldGroupProps) {
  const variant = useContext(NumberFieldVariantContext);
  return (
    <BaseNumberField.Group
      {...props}
      data-slot="number-field-group"
      className={mergeStateClassName<BaseNumberField.Group.State>(
        styles.group({ variant }),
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
  const variant = useContext(NumberFieldVariantContext);
  return (
    <BaseNumberField.Input
      {...props}
      data-slot="number-field-input"
      className={mergeStateClassName<BaseNumberField.Input.State>(
        inputVariants({ controlSize, className: styles.input({ variant }) }),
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
  const ui = useUiTranslation();
  const variant = useContext(NumberFieldVariantContext);
  if (variant === 'plain') return null;
  return (
    <BaseNumberField.Decrement
      aria-label={ui('shared.decreaseValue')}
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
  const ui = useUiTranslation();
  const variant = useContext(NumberFieldVariantContext);
  if (variant === 'plain') return null;
  return (
    <BaseNumberField.Increment
      aria-label={ui('shared.increaseValue')}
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
