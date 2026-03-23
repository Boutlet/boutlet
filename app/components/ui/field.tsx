import { Field as BaseField } from '@base-ui/react/field';
import * as React from 'react';

import { cn } from '~/lib/utils';

import { NumberInput, type NumberInputProps } from './input';
import {
  Select,
  SelectContent,
  type SelectTrigger as _SelectTrigger,
  SelectTrigger,
  SelectValue,
} from './select';
import { Textarea } from './textarea';

function Field({ className, ...props }: React.ComponentProps<typeof BaseField.Root>) {
  return (
    <BaseField.Root
      className={cn('flex w-full max-w-64 flex-col items-start gap-2', className)}
      {...props}
    />
  );
}

function FieldLabel({
  className,
  ...props
}: React.ComponentProps<typeof BaseField.Label>) {
  return (
    <BaseField.Label
      className={cn('text-base font-medium text-foreground/90', className)}
      {...props}
    />
  );
}

function FieldError({
  className,
  ...props
}: React.ComponentProps<typeof BaseField.Error>) {
  return (
    <BaseField.Error className={cn('text-base text-destructive', className)} {...props} />
  );
}

function FieldValidity({ ...props }: React.ComponentProps<typeof BaseField.Validity>) {
  return <BaseField.Validity {...props} />;
}

function FieldDescription({
  className,
  ...props
}: React.ComponentProps<typeof BaseField.Description>) {
  return (
    <BaseField.Description
      className={cn('text-base text-muted-foreground', className)}
      {...props}
    />
  );
}

interface FieldInputProps extends React.ComponentProps<typeof BaseField.Control> {
  containerClassName?: string;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
}

function FieldInput({
  containerClassName,
  className,
  type,
  leadingIcon,
  trailingIcon,
  ...props
}: FieldInputProps) {
  return (
    <div
      className={cn('relative w-full', containerClassName)}
      data-slot="input-container"
    >
      {leadingIcon && (
        <span
          data-slot="input-leading-icon"
          className="absolute top-1/2 left-3 shrink-0 -translate-y-1/2 text-muted-foreground [&_svg]:shrink-0 [&_svg:not([class*='pointer-events-'])]:pointer-events-none [&_svg:not([class*='size-'])]:size-4"
        >
          {leadingIcon}
        </span>
      )}
      <BaseField.Control
        type={type}
        data-slot="input"
        className={cn(
          'flex h-9 w-full min-w-0 rounded-md border bg-input px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
          'file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground',
          'focus-visible:border-ring focus-visible:ring-[1.5px] focus-visible:ring-ring/50',
          'aria-invalid:border-destructive aria-invalid:ring-destructive/50',
          leadingIcon && 'pl-10',
          trailingIcon && 'pr-10',
          className,
        )}
        {...props}
      />
      {trailingIcon && (
        <span
          data-slot="input-trailing-icon"
          className="absolute top-1/2 right-3 shrink-0 -translate-y-1/2 text-muted-foreground [&_svg]:shrink-0 [&_svg:not([class*='pointer-events-'])]:pointer-events-none [&_svg:not([class*='size-'])]:size-4"
        >
          {trailingIcon}
        </span>
      )}
    </div>
  );
}

function FieldTextarea({ ...props }: React.ComponentProps<typeof BaseField.Control>) {
  return (
    <BaseField.Control
      {...props}
      render={(renderProps) => <Textarea {...(renderProps as any)} />}
    />
  );
}

function toNumberInputValue(value: unknown): string | number | undefined {
  return typeof value === 'string' || typeof value === 'number' ? value : undefined;
}

interface FieldNumberInputProps extends Omit<
  NumberInputProps,
  | 'id'
  | 'name'
  | 'required'
  | 'disabled'
  | 'readOnly'
  | 'value'
  | 'defaultValue'
  | 'onBlur'
  | 'onFocus'
  | 'onChange'
  | 'aria-invalid'
  | 'aria-describedby'
> {
  containerClassName?: string;
}

function FieldNumberInput({
  containerClassName,
  inputContainerClassName,
  leadingIcon,
  trailingIcon,
  className,
  ...props
}: FieldNumberInputProps) {
  return (
    <BaseField.Control
      render={(renderProps) => {
        const inputProps = renderProps as any;

        return (
          <NumberInput
            {...props}
            {...inputProps}
            value={toNumberInputValue(inputProps.value)}
            defaultValue={toNumberInputValue(inputProps.defaultValue)}
            inputContainerClassName={cn(
              'w-full',
              inputContainerClassName,
              containerClassName,
            )}
            leadingIcon={leadingIcon}
            trailingIcon={trailingIcon}
            className={className}
            ref={inputProps.ref}
          />
        );
      }}
    />
  );
}

interface FieldSelectProps extends Omit<
  React.ComponentProps<typeof Select>,
  'name' | 'required' | 'disabled' | 'value' | 'defaultValue' | 'onValueChange'
> {
  placeholder?: React.ReactNode;
  children: React.ReactNode;
  triggerClassName?: string;
  contentClassName?: string;
  size?: 'sm' | 'default';
  renderValue?: React.ReactNode;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string, event?: Event) => void;
}

function FieldSelect({
  placeholder,
  children,
  triggerClassName,
  contentClassName,
  size = 'default',
  renderValue,
  value,
  defaultValue,
  onValueChange,
  items,
  ...props
}: FieldSelectProps) {
  return (
    <BaseField.Control
      render={(renderProps) => {
        const controlProps = renderProps as any;
        return (
          <Select
            {...controlProps}
            {...props}
            name={controlProps.name}
            required={controlProps.required}
            disabled={controlProps.disabled}
            value={value ?? controlProps.value}
            defaultValue={defaultValue ?? controlProps.defaultValue}
            onValueChange={onValueChange as any}
            items={items}
          >
            <SelectTrigger size={size} className={cn('w-full', triggerClassName)}>
              {renderValue ?? <SelectValue placeholder={placeholder} />}
            </SelectTrigger>
            <SelectContent className={contentClassName}>{children}</SelectContent>
          </Select>
        );
      }}
    />
  );
}

export {
  Field,
  FieldDescription,
  FieldError,
  FieldInput,
  FieldLabel,
  FieldNumberInput,
  FieldSelect,
  FieldTextarea,
  FieldValidity,
};
