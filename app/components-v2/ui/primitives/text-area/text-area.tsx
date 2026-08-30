import { Field as BaseField } from '@base-ui/react/field';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { textAreaVariants } from './text-area.variants';

type NativeTextAreaProps = React.ComponentPropsWithRef<'textarea'>;

export type TextAreaState = BaseField.Control.State;
export type TextAreaChangeEventReason = BaseField.Control.ChangeEventReason;
export type TextAreaChangeEventDetails = BaseField.Control.ChangeEventDetails;

export type TextAreaProps = Omit<
  NativeTextAreaProps,
  'className' | 'defaultValue' | 'style'
> &
  Pick<
    BaseField.Control.Props,
    'className' | 'defaultValue' | 'onValueChange' | 'style'
  > &
  VariantProps<typeof textAreaVariants>;

export function TextArea({ className, controlSize, resize, ...props }: TextAreaProps) {
  // Field.Control is runtime-polymorphic through `render`, but its public props are
  // declared against <input>. Keep the textarea-native public type and bridge only here.
  const fieldControlProps = props as unknown as BaseField.Control.Props;

  return (
    <BaseField.Control
      {...fieldControlProps}
      data-slot="text-area"
      render={<textarea />}
      className={mergeStateClassName<BaseField.Control.State>(
        textAreaVariants({ controlSize, resize }),
        className,
      )}
    />
  );
}
