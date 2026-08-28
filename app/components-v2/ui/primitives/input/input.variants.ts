import { tv } from 'tailwind-variants';

export const inputVariants = tv({
  base: [
    'flex w-full min-w-0 appearance-none rounded-[0.6875rem] border border-border bg-surface-raised text-foreground',
    'font-medium tracking-[-0.006em] shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_1px_2px_rgb(15_23_42/0.08)]',
    'transition-[color,background-color,border-color,box-shadow] duration-150 ease-out outline-none',
    'placeholder:font-normal placeholder:text-muted-foreground',
    'selection:bg-brand selection:text-brand-fg',
    'hover:border-border-strong',
    'focus:border-brand-border focus-visible:ring-[3px] focus-visible:ring-brand-ring',
    'data-focused:border-brand-border',
    'data-invalid:border-danger-border data-invalid:ring-[3px] data-invalid:ring-danger-ring',
    'aria-invalid:border-danger-border aria-invalid:ring-[3px] aria-invalid:ring-danger-ring',
    'read-only:cursor-default read-only:bg-muted/45',
    'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45',
    'data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-45',
    'file:mr-3 file:inline-flex file:border-0 file:bg-transparent file:font-semibold file:text-foreground',
  ],
  variants: {
    controlSize: {
      sm: 'h-8 px-3 text-xs file:text-xs',
      md: 'h-9 px-3.5 text-sm file:text-sm',
      lg: 'h-11 px-4 text-sm file:text-sm',
    },
  },
  defaultVariants: {
    controlSize: 'md',
  },
});
