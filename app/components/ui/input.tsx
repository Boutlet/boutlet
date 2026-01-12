import { Input as BaseInput } from '@base-ui/react/input';
import * as React from 'react';
import { NumericFormat, type NumericFormatProps } from 'react-number-format';

import { cn } from '~/lib/utils';

interface InputProps extends React.ComponentProps<typeof BaseInput> {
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
      {...props}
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

/**
 * Input과 동일한 UI/스타일 + react-number-format 래핑
 */
export interface NumberInputProps extends NumberInputCoreProps {
  inputContainerClassName?: string;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;

  /** Input과 동일하게 className을 input에 적용 */
  className?: string;

  /** 숫자 값 (string/number 모두 허용) */
  value?: NumberInputValue;

  /** react-number-format 주요 옵션 */
  thousandSeparator?: boolean | string;
  decimalScale?: number;
  fixedDecimalScale?: boolean;
  allowNegative?: boolean;
  allowLeadingZeros?: boolean;
  prefix?: string;
  suffix?: string;
  valueIsNumericString?: boolean;

  /**
   * 원하면 부모가 숫자/원문/포맷 값을 동시에 받을 수 있게 노출
   * - values.value: 콤마 없는 string
   * - values.floatValue: number | undefined
   * - values.formattedValue: 표시 문자열
   */
  onValueChange?: NumericFormatProps['onValueChange'];

  /**
   * 기존 input onChange 패턴이 필요한 경우를 위해 제공
   * (react-number-format은 실제 input change를 내부에서 처리하므로
   *  onValueChange를 쓰는 걸 권장)
   */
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
          /**
           * 필요 시 기존 input onChange도 함께 받을 수 있게 브릿지
           * (권장: onValueChange 사용)
           */
          onChange={onChange as any}
          // inputMode는 숫자 키보드 UX에 도움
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
