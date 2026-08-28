import { OTPField as BaseOTPField } from '@base-ui/react/otp-field';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { otpFieldSeparatorVariants, otpFieldVariants } from './otp-field.variants';

const styles = otpFieldVariants();

export type OTPFieldState = BaseOTPField.Root.State;
export type OTPFieldValidationType = BaseOTPField.Root.ValidationType;
export type OTPFieldChangeEventReason = BaseOTPField.Root.ChangeEventReason;
export type OTPFieldChangeEventDetails = BaseOTPField.Root.ChangeEventDetails;
export type OTPFieldInvalidEventReason = BaseOTPField.Root.InvalidEventReason;
export type OTPFieldInvalidEventDetails = BaseOTPField.Root.InvalidEventDetails;
export type OTPFieldCompleteEventReason = BaseOTPField.Root.CompleteEventReason;
export type OTPFieldCompleteEventDetails = BaseOTPField.Root.CompleteEventDetails;

export type OTPFieldProps = BaseOTPField.Root.Props &
  VariantProps<typeof otpFieldVariants>;

export function OTPField({ className, size, ...props }: OTPFieldProps) {
  return (
    <BaseOTPField.Root
      {...props}
      data-slot="otp-field"
      className={mergeStateClassName<BaseOTPField.Root.State>(
        otpFieldVariants({ size }).root(),
        className,
      )}
    />
  );
}

export type OTPFieldInputState = BaseOTPField.Input.State;
export type OTPFieldInputProps = BaseOTPField.Input.Props;

export function OTPFieldInput({ className, ...props }: OTPFieldInputProps) {
  return (
    <BaseOTPField.Input
      {...props}
      data-slot="otp-field-input"
      className={mergeStateClassName<BaseOTPField.Input.State>(styles.input(), className)}
    />
  );
}

export type OTPFieldSeparatorState = BaseOTPField.Separator.State;
export type OTPFieldSeparatorProps = BaseOTPField.Separator.Props;

export function OTPFieldSeparator({
  className,
  orientation = 'horizontal',
  ...props
}: OTPFieldSeparatorProps) {
  return (
    <BaseOTPField.Separator
      {...props}
      data-slot="otp-field-separator"
      orientation={orientation}
      className={mergeStateClassName<BaseOTPField.Separator.State>(
        otpFieldSeparatorVariants({ orientation }),
        className,
      )}
    />
  );
}

export type OTPFieldGroupProps = React.ComponentPropsWithoutRef<'div'>;

export function OTPFieldGroup({ className, ...props }: OTPFieldGroupProps) {
  return (
    <div {...props} data-slot="otp-field-group" className={styles.group({ className })} />
  );
}
