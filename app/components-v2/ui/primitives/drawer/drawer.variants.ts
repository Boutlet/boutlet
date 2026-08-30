import { tv } from 'tailwind-variants';

export const drawerVariants = tv({
  slots: {
    backdrop: [
      'fixed inset-0 z-70 min-h-dvh bg-black/45 backdrop-blur-[2px]',
      '[--drawer-backdrop-opacity:0.45] dark:[--drawer-backdrop-opacity:0.68]',
      'opacity-[calc(var(--drawer-backdrop-opacity)*(1-var(--drawer-swipe-progress,0)))]',
      'transition-opacity duration-450 ease-[cubic-bezier(0.32,0.72,0,1)]',
      'data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0',
      'data-ending-style:duration-[calc(var(--drawer-swipe-strength,1)*400ms)]',
      'supports-[-webkit-touch-callout:none]:absolute motion-reduce:transition-none',
    ],
    viewport: [
      'fixed inset-0 z-70 overflow-hidden',
      'supports-[-webkit-touch-callout:none]:absolute',
    ],
    popup: [
      'group/drawer-popup absolute isolate flex flex-col overflow-hidden border text-foreground outline-none',
      'after:pointer-events-none after:absolute after:inset-0 after:bg-black/8 after:opacity-0',
      'transition-[transform,scale,opacity,box-shadow] duration-450 ease-[cubic-bezier(0.32,0.72,0,1)]',
      'after:transition-opacity after:duration-300',
      'will-change-transform data-swiping:duration-0 data-swiping:select-none',
      'data-nested-drawer-swiping:duration-0',
      'data-ending-style:duration-[calc(var(--drawer-swipe-strength,1)*400ms)]',
      'data-nested-drawer-open:scale-[calc(1-0.035*var(--nested-drawers))]',
      'data-nested-drawer-open:after:opacity-100',
      'focus-visible:ring-[3px] focus-visible:ring-(--drawer-ring)',
      'motion-reduce:transition-none motion-reduce:after:transition-none',

      'data-[swipe-direction=down]:inset-x-0 data-[swipe-direction=down]:bottom-0 data-[swipe-direction=down]:origin-bottom',
      'data-[swipe-direction=down]:max-h-[calc(100dvh-1rem)] data-[swipe-direction=down]:rounded-t-[1.5rem]',
      'data-[swipe-direction=down]:[transform:translate3d(0,calc(var(--drawer-snap-point-offset,0px)+var(--drawer-swipe-movement-y,0px)),0)]',
      'data-starting-style:data-[swipe-direction=down]:[transform:translate3d(0,calc(100%_+_2px),0)]',
      'data-ending-style:data-[swipe-direction=down]:[transform:translate3d(0,calc(100%_+_2px),0)]',

      'data-[swipe-direction=up]:inset-x-0 data-[swipe-direction=up]:top-0 data-[swipe-direction=up]:origin-top',
      'data-[swipe-direction=up]:max-h-[calc(100dvh-1rem)] data-[swipe-direction=up]:rounded-b-[1.5rem]',
      'data-[swipe-direction=up]:[transform:translate3d(0,calc(var(--drawer-snap-point-offset,0px)+var(--drawer-swipe-movement-y,0px)),0)]',
      'data-starting-style:data-[swipe-direction=up]:[transform:translate3d(0,calc(-100%_-_2px),0)]',
      'data-ending-style:data-[swipe-direction=up]:[transform:translate3d(0,calc(-100%_-_2px),0)]',

      'data-[swipe-direction=right]:inset-y-0 data-[swipe-direction=right]:right-0 data-[swipe-direction=right]:origin-right',
      'data-[swipe-direction=right]:max-w-[calc(100vw-1rem)] data-[swipe-direction=right]:rounded-l-[1.5rem]',
      'data-[swipe-direction=right]:[transform:translate3d(var(--drawer-swipe-movement-x,0px),0,0)]',
      'data-starting-style:data-[swipe-direction=right]:[transform:translate3d(calc(100%_+_2px),0,0)]',
      'data-ending-style:data-[swipe-direction=right]:[transform:translate3d(calc(100%_+_2px),0,0)]',

      'data-[swipe-direction=left]:inset-y-0 data-[swipe-direction=left]:left-0 data-[swipe-direction=left]:origin-left',
      'data-[swipe-direction=left]:max-w-[calc(100vw-1rem)] data-[swipe-direction=left]:rounded-r-[1.5rem]',
      'data-[swipe-direction=left]:[transform:translate3d(var(--drawer-swipe-movement-x,0px),0,0)]',
      'data-starting-style:data-[swipe-direction=left]:[transform:translate3d(calc(-100%_-_2px),0,0)]',
      'data-ending-style:data-[swipe-direction=left]:[transform:translate3d(calc(-100%_-_2px),0,0)]',
    ],
    grip: [
      'pointer-events-none absolute z-10 rounded-full bg-border-strong transition-opacity duration-200',
      'group-data-[swipe-direction=down]/drawer-popup:top-3 group-data-[swipe-direction=down]/drawer-popup:left-1/2',
      'group-data-[swipe-direction=down]/drawer-popup:h-1 group-data-[swipe-direction=down]/drawer-popup:w-12 group-data-[swipe-direction=down]/drawer-popup:-translate-x-1/2',
      'group-data-[swipe-direction=up]/drawer-popup:bottom-3 group-data-[swipe-direction=up]/drawer-popup:left-1/2',
      'group-data-[swipe-direction=up]/drawer-popup:h-1 group-data-[swipe-direction=up]/drawer-popup:w-12 group-data-[swipe-direction=up]/drawer-popup:-translate-x-1/2',
      'group-data-[swipe-direction=right]/drawer-popup:top-1/2 group-data-[swipe-direction=right]/drawer-popup:left-3',
      'group-data-[swipe-direction=right]/drawer-popup:h-12 group-data-[swipe-direction=right]/drawer-popup:w-1 group-data-[swipe-direction=right]/drawer-popup:-translate-y-1/2',
      'group-data-[swipe-direction=left]/drawer-popup:top-1/2 group-data-[swipe-direction=left]/drawer-popup:right-3',
      'group-data-[swipe-direction=left]/drawer-popup:h-12 group-data-[swipe-direction=left]/drawer-popup:w-1 group-data-[swipe-direction=left]/drawer-popup:-translate-y-1/2',
      'group-data-nested-drawer-open/drawer-popup:opacity-0',
      'group-data-nested-drawer-swiping/drawer-popup:opacity-100',
    ],
    content: [
      'flex min-h-0 w-full flex-1 touch-auto flex-col overflow-y-auto overscroll-contain',
      'transition-opacity duration-300 ease-out',
      'group-data-nested-drawer-open/drawer-popup:opacity-65',
      'group-data-nested-drawer-swiping/drawer-popup:opacity-100',
    ],
    header:
      'flex min-w-0 shrink-0 flex-col gap-1.5 px-5 pt-7 pr-14 t:px-6 t:pt-8 t:pr-16',
    title: 'text-lg leading-6 font-bold tracking-[-0.02em] text-foreground',
    description: 'text-sm leading-5.5 text-muted-foreground',
    body: 'min-w-0 flex-1 px-5 py-5 text-sm leading-6 text-foreground t:px-6',
    footer: [
      'mt-auto flex shrink-0 flex-col-reverse gap-2.5 px-5 pt-3',
      'pb-[calc(1.25rem+env(safe-area-inset-bottom,0px)+var(--drawer-keyboard-inset,0px))]',
      't:flex-row t:items-center t:justify-end t:px-6',
    ],
    closeButton: [
      'absolute top-4 right-4 z-20 inline-flex size-8 items-center justify-center rounded-[0.625rem]',
      'border border-transparent bg-transparent text-muted-foreground outline-none',
      'transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-out',
      'hover:bg-neutral-soft hover:text-foreground active:scale-[0.96] active:bg-neutral-soft-hover',
      'focus-visible:ring-[3px] focus-visible:ring-(--drawer-ring)',
      'data-disabled:pointer-events-none data-disabled:opacity-45',
      '[&_svg]:size-4 [&_svg]:shrink-0',
    ],
    swipeArea: [
      'fixed z-60 touch-none data-disabled:pointer-events-none',
      'data-[swipe-direction=up]:inset-x-0 data-[swipe-direction=up]:bottom-0 data-[swipe-direction=up]:h-5',
      'data-[swipe-direction=down]:inset-x-0 data-[swipe-direction=down]:top-0 data-[swipe-direction=down]:h-5',
      'data-[swipe-direction=left]:inset-y-0 data-[swipe-direction=left]:right-0 data-[swipe-direction=left]:w-5',
      'data-[swipe-direction=right]:inset-y-0 data-[swipe-direction=right]:left-0 data-[swipe-direction=right]:w-5',
    ],
    indentBackground: 'fixed inset-0 bg-neutral',
    indent: [
      'relative origin-top transition-[transform,border-radius] duration-400 ease-[cubic-bezier(0.32,0.72,0,1)]',
      'data-active:translate-y-2 data-active:scale-[0.985] data-active:rounded-t-[1.25rem]',
      'motion-reduce:transition-none',
    ],
  },
  variants: {
    appearance: {
      raised: {
        popup: [
          'border-border bg-surface-raised',
          'shadow-[0_28px_80px_-24px_rgb(15_23_42/0.42),0_10px_28px_-18px_rgb(15_23_42/0.28),inset_0_1px_0_rgb(255_255_255/0.5)]',
        ],
      },
      soft: {
        popup: [
          'border-border-strong bg-surface',
          'shadow-[0_22px_64px_-30px_rgb(15_23_42/0.35),inset_0_1px_0_rgb(255_255_255/0.35)]',
        ],
      },
    },
    tone: {
      neutral: {
        popup: '[--drawer-ring:var(--bui-neutral-ring)]',
      },
      brand: {
        popup: '[--drawer-ring:var(--bui-brand-ring)]',
      },
      danger: {
        popup: '[--drawer-ring:var(--bui-danger-ring)]',
      },
    },
    size: {
      sm: {
        popup: [
          'data-[swipe-direction=down]:max-h-[50dvh] data-[swipe-direction=up]:max-h-[50dvh]',
          'data-[swipe-direction=left]:w-80 data-[swipe-direction=right]:w-80',
        ],
      },
      md: {
        popup: [
          'data-[swipe-direction=down]:max-h-[75dvh] data-[swipe-direction=up]:max-h-[75dvh]',
          'data-[swipe-direction=left]:w-104 data-[swipe-direction=right]:w-104',
        ],
      },
      lg: {
        popup: [
          'data-[swipe-direction=down]:max-h-[calc(100dvh-1rem)] data-[swipe-direction=up]:max-h-[calc(100dvh-1rem)]',
          'data-[swipe-direction=left]:w-136 data-[swipe-direction=right]:w-136',
        ],
      },
    },
  },
  defaultVariants: {
    appearance: 'raised',
    tone: 'neutral',
    size: 'md',
  },
});
