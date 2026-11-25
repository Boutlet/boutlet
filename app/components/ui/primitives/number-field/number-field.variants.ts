import { tv } from 'tailwind-variants';

export const numberFieldVariants = tv({
  slots: {
    root: 'grid w-full min-w-0 gap-1.5',
    group: 'relative w-full min-w-0',
    input: [
      'tabular-nums',
      '[appearance:textfield]',
      '[&::-webkit-inner-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none',
      '[&::-webkit-outer-spin-button]:m-0 [&::-webkit-outer-spin-button]:appearance-none',
    ],
    stepper: [
      'absolute inset-y-1 z-1 flex w-7 items-center justify-center',
      'rounded-[0.5rem] text-muted-foreground outline-none select-none',
      'transition-[color,background-color,box-shadow,opacity] duration-150 ease-out',
      'hover:bg-neutral-soft hover:text-foreground',
      'focus-visible:ring-[3px] focus-visible:ring-brand-ring',
      'data-disabled:pointer-events-none data-disabled:opacity-35',
      'data-readonly:pointer-events-none data-readonly:opacity-35',
      '[&_svg]:pointer-events-none [&_svg]:size-3.5 [&_svg]:shrink-0',
    ],
    decrement: 'left-1',
    increment: 'right-1',
    scrubArea: [
      'inline-flex w-fit cursor-ew-resize touch-none items-center gap-1.5 rounded-[0.4375rem] px-1 py-0.5',
      'text-xs font-semibold text-foreground outline-none select-none',
      'transition-[color,background-color,box-shadow,opacity] duration-150 ease-out',
      'hover:bg-neutral-soft',
      'focus-visible:ring-[3px] focus-visible:ring-brand-ring',
      'data-scrubbing:bg-brand-soft data-scrubbing:text-brand-text',
      'data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-45',
      'data-readonly:pointer-events-none data-readonly:cursor-default data-readonly:opacity-70',
    ],
    scrubAreaCursor: [
      'z-100 flex h-5 w-8 items-center justify-center rounded-full',
      'bg-neutral text-neutral-fg shadow-[0_3px_10px_rgb(15_23_42/0.3)]',
      '[&_svg]:size-3.5',
    ],
  },
  variants: {
    variant: {
      stepper: {
        group: '[&>[data-slot=number-field-input]]:px-10',
        input: 'text-center',
      },
      plain: {
        input: 'text-left',
      },
    },
  },
  defaultVariants: { variant: 'stepper' },
});
