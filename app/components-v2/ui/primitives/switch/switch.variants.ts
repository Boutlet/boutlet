import { tv } from 'tailwind-variants';

export const switchVariants = tv({
  slots: {
    root: [
      'relative inline-flex shrink-0 items-center rounded-full border border-border-strong bg-neutral-soft p-0.5',
      'shadow-[inset_0_1px_2px_rgb(15_23_42/0.14),0_1px_2px_rgb(15_23_42/0.08)]',
      'outline-none select-none',
      'transition-[background-color,border-color,box-shadow,opacity,transform] duration-200 ease-in-out',
      'hover:border-(--switch-border) hover:bg-neutral-soft-hover active:scale-[0.98]',
      'focus-visible:border-(--switch-border) focus-visible:ring-[3px] focus-visible:ring-(--switch-ring)',
      'data-checked:border-(--switch-border) data-checked:bg-(--switch-fill)',
      'data-checked:hover:bg-(--switch-fill-hover)',
      'data-readonly:cursor-default data-readonly:active:scale-100',
      'data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-45',
      'data-invalid:[--switch-border:var(--bui-danger-border)]',
      'data-invalid:[--switch-fill:var(--bui-danger)]',
      'data-invalid:[--switch-fill-hover:var(--bui-danger-hover)]',
      'data-invalid:[--switch-ring:var(--bui-danger-ring)]',
      'aria-invalid:[--switch-border:var(--bui-danger-border)]',
      'aria-invalid:[--switch-fill:var(--bui-danger)]',
      'aria-invalid:[--switch-fill-hover:var(--bui-danger-hover)]',
      'aria-invalid:[--switch-ring:var(--bui-danger-ring)]',
    ],
    thumb: [
      'pointer-events-none block size-(--switch-thumb-size) rounded-full bg-surface-raised',
      'shadow-[inset_0_1px_0_rgb(255_255_255/0.65),0_1px_3px_rgb(15_23_42/0.28)]',
      'transition-[background-color,box-shadow,translate] duration-200 ease-in-out',
      'data-unchecked:translate-x-0',
      'data-checked:translate-x-(--switch-travel) data-checked:bg-(--switch-fg)',
      'rtl:data-checked:translate-x-[calc(var(--switch-travel)*-1)]',
    ],
  },
  variants: {
    tone: {
      brand: {
        root: [
          '[--switch-fill:var(--bui-brand)]',
          '[--switch-fill-hover:var(--bui-brand-hover)]',
          '[--switch-fg:var(--bui-neutral-fg)]', // Switch Brand의 경우 Thumb의 색상을 Neutral로 변경
          '[--switch-border:var(--bui-brand-border)]',
          '[--switch-ring:var(--bui-brand-ring)]',
        ],
      },
      neutral: {
        root: [
          '[--switch-fill:var(--bui-neutral)]',
          '[--switch-fill-hover:var(--bui-neutral-hover)]',
          '[--switch-fg:var(--bui-neutral-fg)]',
          '[--switch-border:var(--bui-neutral-border)]',
          '[--switch-ring:var(--bui-neutral-ring)]',
        ],
      },
      danger: {
        root: [
          '[--switch-fill:var(--bui-danger)]',
          '[--switch-fill-hover:var(--bui-danger-hover)]',
          '[--switch-fg:var(--bui-danger-fg)]',
          '[--switch-border:var(--bui-danger-border)]',
          '[--switch-ring:var(--bui-danger-ring)]',
        ],
      },
    },
    size: {
      sm: {
        root: 'h-4.5 w-8 [--switch-thumb-size:0.75rem] [--switch-travel:0.875rem]',
      },
      md: {
        root: 'h-5.5 w-10 [--switch-thumb-size:1rem] [--switch-travel:1.125rem]',
      },
      lg: {
        root: 'h-6.5 w-12 [--switch-thumb-size:1.25rem] [--switch-travel:1.375rem]',
      },
    },
  },
  defaultVariants: {
    tone: 'brand',
    size: 'md',
  },
});
