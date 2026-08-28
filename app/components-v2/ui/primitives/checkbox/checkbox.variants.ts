import { tv } from 'tailwind-variants';

export const checkboxVariants = tv({
  slots: {
    root: [
      'relative inline-flex shrink-0 items-center justify-center p-0',
      'border border-border-strong bg-surface-raised text-brand-fg',
      'shadow-[inset_0_1px_0_rgb(255_255_255/0.5),0_1px_2px_rgb(15_23_42/0.1)]',
      'outline-none select-none',
      'transition-[color,background-color,border-color,box-shadow,opacity,transform] duration-150 ease-out',
      'hover:border-brand-border hover:bg-brand-soft/45 active:scale-[0.94]',
      'focus-visible:border-brand-border focus-visible:ring-[3px] focus-visible:ring-brand-ring',
      'data-checked:border-brand data-checked:bg-brand data-checked:text-brand-fg',
      'data-checked:hover:border-brand-hover data-checked:hover:bg-brand-hover',
      'data-indeterminate:border-brand data-indeterminate:bg-brand data-indeterminate:text-brand-fg',
      'data-indeterminate:hover:border-brand-hover data-indeterminate:hover:bg-brand-hover',
      'data-readonly:cursor-default data-readonly:active:scale-100',
      'data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-45',
      'data-invalid:border-danger-border data-invalid:ring-[3px] data-invalid:ring-danger-ring',
      'aria-invalid:border-danger-border aria-invalid:ring-[3px] aria-invalid:ring-danger-ring',
    ],
    indicator: [
      'flex items-center justify-center',
      'transition-[opacity,transform] duration-100 ease-out',
      'data-unchecked:hidden',
      'data-starting-style:scale-50 data-starting-style:opacity-0',
      'data-ending-style:scale-50 data-ending-style:opacity-0',
      '[&_svg]:pointer-events-none [&_svg]:size-(--checkbox-icon-size) [&_svg]:shrink-0',
      '[&>[data-slot=checkbox-indeterminate-icon]]:hidden',
      'data-indeterminate:[&>[data-slot=checkbox-check-icon]]:hidden',
      'data-indeterminate:[&>[data-slot=checkbox-indeterminate-icon]]:block',
    ],
  },
  variants: {
    size: {
      sm: {
        root: 'size-4 rounded-[0.3125rem] [--checkbox-icon-size:0.75rem]',
      },
      md: {
        root: 'size-4.5 rounded-[0.375rem] [--checkbox-icon-size:0.875rem]',
      },
      lg: {
        root: 'size-5 rounded-[0.4375rem] [--checkbox-icon-size:1rem]',
      },
    },
  },
  defaultVariants: {
    size: 'md',
  },
});
