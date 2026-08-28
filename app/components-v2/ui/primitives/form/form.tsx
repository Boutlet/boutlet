import { Form as BaseForm } from '@base-ui/react/form';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { formVariants } from './form.variants';

export type FormActions = BaseForm.Actions;
export type FormState = BaseForm.State;
export type FormSubmitEventDetails = BaseForm.SubmitEventDetails;
export type FormSubmitEventReason = BaseForm.SubmitEventReason;
export type FormValidationMode = BaseForm.ValidationMode;
export type FormValues<Values extends BaseForm.Values = BaseForm.Values> =
  BaseForm.Values<Values>;

export type FormProps<Values extends BaseForm.Values = BaseForm.Values> =
  BaseForm.Props<Values>;

export function Form<Values extends BaseForm.Values = BaseForm.Values>({
  className,
  ...props
}: FormProps<Values>) {
  return (
    <BaseForm<Values>
      {...props}
      data-slot="form"
      className={mergeStateClassName<BaseForm.State>(formVariants(), className)}
    />
  );
}
