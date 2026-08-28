import { tv } from 'tailwind-variants';

export const otpFieldVariants = tv({
  slots: {
    root: [
      'group/otp-field flex w-fit max-w-full items-center gap-(--otp-gap)',
      '[--otp-border:var(--bui-border)] [--otp-focus-border:var(--bui-brand-border)]',
      '[--otp-ring:var(--bui-brand-ring)]',
      'data-invalid:[--otp-border:var(--bui-danger-border)]',
      'data-invalid:[--otp-focus-border:var(--bui-danger-border)]',
      'data-invalid:[--otp-ring:var(--bui-danger-ring)]',
      'data-disabled:cursor-not-allowed data-disabled:opacity-45',
    ],
    input: [
      'm-0 size-(--otp-slot-size) shrink-0 appearance-none p-0 text-center',
      'rounded-(--otp-radius) border border-(--otp-border) bg-surface-raised text-(length:--otp-font-size)',
      'font-semibold tracking-[0.025em] text-foreground tabular-nums caret-brand',
      'shadow-[inset_0_1px_0_rgb(255_255_255/0.5),0_1px_2px_rgb(15_23_42/0.08)]',
      'transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-out outline-none',
      'placeholder:font-normal placeholder:text-muted-foreground focus:placeholder:text-transparent',
      'hover:border-border-strong',
      'focus:z-10 focus:border-(--otp-focus-border) focus:ring-[3px] focus:ring-(--otp-ring)',
      'data-filled:border-border-strong',
      'data-invalid:border-danger-border data-invalid:ring-[3px] data-invalid:ring-danger-ring',
      'data-readonly:cursor-default data-readonly:bg-muted/45',
      'data-disabled:pointer-events-none data-disabled:cursor-not-allowed',
      'selection:bg-brand selection:text-brand-fg',
    ],
    group: 'flex items-center gap-(--otp-gap)',
  },
  variants: {
    size: {
      sm: {
        root: [
          '[--otp-font-size:0.875rem]',
          '[--otp-gap:0.375rem]',
          '[--otp-radius:0.5625rem]',
          '[--otp-separator-size:0.75rem]',
          '[--otp-slot-size:2rem]',
        ],
      },
      md: {
        root: [
          '[--otp-font-size:1rem]',
          '[--otp-gap:0.5rem]',
          '[--otp-radius:0.6875rem]',
          '[--otp-separator-size:1rem]',
          '[--otp-slot-size:2.5rem]',
        ],
      },
      lg: {
        root: [
          '[--otp-font-size:1.125rem]',
          '[--otp-gap:0.625rem]',
          '[--otp-radius:0.75rem]',
          '[--otp-separator-size:1.25rem]',
          '[--otp-slot-size:3rem]',
        ],
      },
    },
  },
  defaultVariants: {
    size: 'md',
  },
});

export const otpFieldSeparatorVariants = tv({
  base: 'pointer-events-none shrink-0 rounded-full bg-border-strong',
  variants: {
    orientation: {
      horizontal: 'h-px w-(--otp-separator-size)',
      vertical: 'h-(--otp-slot-size) w-px',
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
  },
});
