import { Input as BaseInput } from '@base-ui/react/input';
import * as React from 'react';
import { NumericFormat, type NumericFormatProps } from 'react-number-format';

import { cn } from '~/lib/utils';

export interface InputProps extends React.ComponentProps<typeof BaseInput> {
  inputContainerClassName?: string;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
}

function Input({
  inputContainerClassName,
  className,
  type,
  leadingIcon,
  trailingIcon,
  ...props
}: InputProps) {
  return (
    <div
      className={cn('relative w-full', inputContainerClassName)}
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
      <input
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
        {...(props as any)}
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

function LikeInput({
  className,
  placeholderClassName,
  type,
  leadingIcon,
  trailingIcon,
  placeholder,
  ...props
}: InputProps & { placeholderClassName?: string }) {
  return (
    <div
      className={cn(
        'relative flex h-9 w-full min-w-0 cursor-text items-center rounded-md border bg-input px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
        'hover:border-ring hover:ring-[1.5px] hover:ring-ring/50',
        'aria-invalid:border-destructive aria-invalid:ring-destructive/50',
        className,
      )}
      data-slot="input-container"
      {...(props as any)}
    >
      {leadingIcon && (
        <span
          data-slot="input-leading-icon"
          className="absolute top-1/2 left-3 shrink-0 -translate-y-1/2 text-muted-foreground [&_svg]:shrink-0 [&_svg:not([class*='pointer-events-'])]:pointer-events-none [&_svg:not([class*='size-'])]:size-4"
        >
          {leadingIcon}
        </span>
      )}
      {placeholder && (
        <span
          className={cn(
            'text-muted-foreground',
            {
              'pl-7': leadingIcon,
              'pr-9': trailingIcon,
            },
            placeholderClassName,
          )}
        >
          {placeholder}
        </span>
      )}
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

type NumberInputValue = string | number | null | undefined;

type NumberInputCoreProps = Omit<
  NumericFormatProps,
  | 'customInput'
  | 'thousandSeparator'
  | 'decimalScale'
  | 'fixedDecimalScale'
  | 'allowNegative'
  | 'allowLeadingZeros'
  | 'prefix'
  | 'suffix'
  | 'value'
  | 'onValueChange'
  | 'valueIsNumericString'
>;

export interface NumberInputProps extends NumberInputCoreProps {
  inputContainerClassName?: string;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  className?: string;
  value?: NumberInputValue;
  thousandSeparator?: boolean | string;
  decimalScale?: number;
  fixedDecimalScale?: boolean;
  allowNegative?: boolean;
  allowLeadingZeros?: boolean;
  prefix?: string;
  suffix?: string;
  valueIsNumericString?: boolean;
  onValueChange?: NumericFormatProps['onValueChange'];
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
}

const NumberInput = React.forwardRef<HTMLInputElement, NumberInputProps>(
  (
    {
      inputContainerClassName,
      className,
      leadingIcon,
      trailingIcon,
      value,
      onValueChange,
      onChange,
      thousandSeparator = ',',
      decimalScale,
      fixedDecimalScale,
      allowNegative = false,
      allowLeadingZeros = false,
      prefix,
      suffix,
      valueIsNumericString,
      ...props
    },
    ref,
  ) => {
    return (
      <div
        className={cn('relative w-full', inputContainerClassName)}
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

        <NumericFormat
          {...props}
          getInputRef={ref}
          value={value ?? ''}
          thousandSeparator={thousandSeparator}
          decimalScale={decimalScale}
          fixedDecimalScale={fixedDecimalScale}
          allowNegative={allowNegative}
          allowLeadingZeros={allowLeadingZeros}
          prefix={prefix}
          suffix={suffix}
          valueIsNumericString={valueIsNumericString}
          className={cn(
            'flex h-9 w-full min-w-0 rounded-md border bg-input px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
            'file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground',
            'focus-visible:border-ring focus-visible:ring-[1.5px] focus-visible:ring-ring/50',
            'aria-invalid:border-destructive aria-invalid:ring-destructive/50',
            leadingIcon && 'pl-10',
            trailingIcon && 'pr-10',
            className,
          )}
          onValueChange={(values, sourceInfo) => {
            onValueChange?.(values, sourceInfo);
          }}
          onChange={onChange as any}
          inputMode={decimalScale != null ? 'decimal' : 'numeric'}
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
  },
);

NumberInput.displayName = 'NumberInput';

export { Input, LikeInput, NumberInput };
