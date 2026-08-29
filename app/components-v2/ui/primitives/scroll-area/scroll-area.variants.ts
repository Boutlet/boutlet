import { tv } from 'tailwind-variants';

export const scrollAreaVariants = tv({
  slots: {
    root: 'relative isolate overflow-hidden rounded-[0.75rem]',
    content: 'min-h-full',
    thumb: [
      'relative rounded-full bg-(--scroll-area-thumb)',
      'shadow-[inset_0_1px_0_rgb(255_255_255/0.18)]',
      'transition-[background-color,opacity] duration-150 ease-out',
      'group-data-[orientation=vertical]/scrollbar:w-(--scroll-area-thumb-size)',
      'group-data-[orientation=horizontal]/scrollbar:h-(--scroll-area-thumb-size)',
      'group-data-hovering/scrollbar:bg-(--scroll-area-thumb-hover)',
      'group-data-scrolling/scrollbar:bg-(--scroll-area-thumb-active)',
      'motion-reduce:transition-none',
    ],
    corner: 'bg-(--scroll-area-track)',
  },
  variants: {
    tone: {
      neutral: {
        root: [
          '[--scroll-area-thumb:var(--bui-border-strong)]',
          '[--scroll-area-thumb-hover:var(--bui-fg-muted)]',
          '[--scroll-area-thumb-active:var(--bui-fg)]',
          '[--scroll-area-track:color-mix(in_oklab,var(--bui-neutral-soft)_78%,transparent)]',
        ],
      },
      brand: {
        root: [
          '[--scroll-area-thumb:var(--bui-brand-border)]',
          '[--scroll-area-thumb-hover:var(--bui-brand)]',
          '[--scroll-area-thumb-active:var(--bui-brand-hover)]',
          '[--scroll-area-track:color-mix(in_oklab,var(--bui-brand-soft)_72%,transparent)]',
        ],
      },
    },
    size: {
      sm: {
        root: [
          '[--scroll-area-scrollbar-size:0.625rem]',
          '[--scroll-area-thumb-size:0.1875rem]',
        ],
      },
      md: {
        root: [
          '[--scroll-area-scrollbar-size:0.75rem]',
          '[--scroll-area-thumb-size:0.25rem]',
        ],
      },
      lg: {
        root: [
          '[--scroll-area-scrollbar-size:1rem]',
          '[--scroll-area-thumb-size:0.375rem]',
        ],
      },
    },
  },
  defaultVariants: {
    tone: 'neutral',
    size: 'md',
  },
});

export const scrollAreaViewportVariants = tv({
  base: [
    'size-full overscroll-contain rounded-[inherit] outline-none',
    'focus-visible:ring-[2px] focus-visible:ring-brand-ring focus-visible:ring-inset',
    'transition-[box-shadow] duration-150 ease-out motion-reduce:transition-none',
    '[--scroll-area-fade-size:2.5rem]',
  ],
  variants: {
    fade: {
      none: '',
      vertical: [
        '[mask-image:linear-gradient(to_bottom,transparent_0,black_min(var(--scroll-area-fade-size),var(--scroll-area-overflow-y-start,0px)),black_calc(100%_-_min(var(--scroll-area-fade-size),var(--scroll-area-overflow-y-end,var(--scroll-area-fade-size)))),transparent_100%)]',
        '[mask-repeat:no-repeat]',
      ],
      horizontal: [
        '[mask-image:linear-gradient(to_right,transparent_0,black_min(var(--scroll-area-fade-size),var(--scroll-area-overflow-x-start,0px)),black_calc(100%_-_min(var(--scroll-area-fade-size),var(--scroll-area-overflow-x-end,var(--scroll-area-fade-size)))),transparent_100%)]',
        'rtl:[mask-image:linear-gradient(to_left,transparent_0,black_min(var(--scroll-area-fade-size),var(--scroll-area-overflow-x-start,0px)),black_calc(100%_-_min(var(--scroll-area-fade-size),var(--scroll-area-overflow-x-end,var(--scroll-area-fade-size)))),transparent_100%)]',
        '[mask-repeat:no-repeat]',
      ],
    },
  },
  defaultVariants: {
    fade: 'none',
  },
});

export const scrollAreaScrollbarVariants = tv({
  base: [
    'group/scrollbar z-10 flex touch-none select-none',
    'bg-(--scroll-area-track)',
    'transition-[background-color,opacity] duration-200 ease-out',
    'data-scrolling:duration-0 motion-reduce:transition-none',
    'data-[orientation=vertical]:w-(--scroll-area-scrollbar-size) data-[orientation=vertical]:justify-center data-[orientation=vertical]:py-1',
    'data-[orientation=horizontal]:h-(--scroll-area-scrollbar-size) data-[orientation=horizontal]:items-center data-[orientation=horizontal]:px-1',
  ],
  variants: {
    visibility: {
      auto: [
        'pointer-events-none opacity-0',
        'data-hovering:pointer-events-auto data-hovering:opacity-100',
        'data-scrolling:pointer-events-auto data-scrolling:opacity-100',
      ],
      scroll: [
        'pointer-events-none opacity-0',
        'data-scrolling:pointer-events-auto data-scrolling:opacity-100',
      ],
      always: 'pointer-events-auto opacity-100',
    },
  },
  defaultVariants: {
    visibility: 'auto',
  },
});
