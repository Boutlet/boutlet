import { tv } from 'tailwind-variants';

export const toastVariants = tv({
  slots: {
    viewport: 'outline-none',
    root: [
      'isolate box-border border border-(--toast-border) bg-(--toast-bg) text-(--toast-fg)',
      'rounded-[0.875rem] shadow-[0_18px_48px_-18px_rgb(15_23_42/0.38),0_4px_14px_-8px_rgb(15_23_42/0.22),inset_0_1px_0_rgb(255_255_255/0.35)]',
      'cursor-default overflow-visible outline-none select-none',
      'focus-visible:ring-[3px] focus-visible:ring-(--toast-ring)',
    ],
    content: [
      'flex min-w-0 items-start overflow-hidden',
      'transition-opacity duration-200 ease-out',
      'data-behind:opacity-0 data-expanded:opacity-100',
      'motion-reduce:transition-none',
    ],
    icon: 'flex shrink-0 items-center justify-center text-(--toast-icon) [&_svg]:shrink-0',
    text: 'flex min-w-0 flex-1 flex-col',
    title: 'font-bold tracking-[-0.01em] text-current',
    description: 'text-current/75',
    action: [
      'inline-flex shrink-0 items-center justify-center rounded-[0.5625rem] border border-(--toast-action-border)',
      'bg-(--toast-action-bg) font-semibold whitespace-nowrap text-(--toast-action-fg) outline-none',
      'transition-[background-color,border-color,box-shadow,transform] duration-150 ease-out',
      'hover:bg-(--toast-action-hover) active:scale-[0.97]',
      'focus-visible:ring-[3px] focus-visible:ring-(--toast-ring)',
      'data-disabled:pointer-events-none data-disabled:opacity-45',
    ],
    close: [
      'inline-flex shrink-0 items-center justify-center rounded-[0.5625rem] text-current/65 outline-none',
      'transition-[color,background-color,box-shadow,transform] duration-150 ease-out',
      'hover:bg-current/10 hover:text-current active:scale-[0.94]',
      'focus-visible:ring-[3px] focus-visible:ring-(--toast-ring)',
      'data-disabled:pointer-events-none data-disabled:opacity-45',
      '[&_svg]:shrink-0',
    ],
    positioner: [
      'pointer-events-auto z-[calc(1000-var(--toast-index))] max-w-(--available-width) outline-none',
      'data-anchor-hidden:hidden',
    ],
    arrow: [
      'pointer-events-none z-1 flex h-1.5 w-3 text-(--toast-bg)',
      'after:absolute after:top-full after:left-0 after:h-0.5 after:w-full after:bg-(--toast-bg) after:content-["_"]',
      'data-[side=bottom]:-top-1.5 data-[side=top]:-bottom-1.5',
      'data-[side=left]:-right-2.25 data-[side=left]:rotate-90',
      'data-[side=right]:-left-2.25 data-[side=right]:-rotate-90',
      'data-[side=top]:rotate-180',
      'data-[side=none]:hidden',
    ],
  },
  variants: {
    layout: {
      stacked: {
        viewport: [
          'fixed right-4 bottom-4 z-80 mx-auto w-[calc(100vw-2rem)] max-w-96',
          'max-d:bottom-14 t:right-6 t:bottom-6 d:bottom-4',
        ],
        root: [
          '[--gap:0.75rem] [--peek:0.625rem]',
          '[--scale:calc(max(0,1-(var(--toast-index)*0.075)))]',
          '[--shrink:calc(1-var(--scale))]',
          '[--height:var(--toast-frontmost-height,var(--toast-height))]',
          '[--offset-y:calc(var(--toast-offset-y)*-1+(var(--toast-index)*var(--gap)*-1)+var(--toast-swipe-movement-y))]',
          'absolute right-0 bottom-0 left-auto z-[calc(1000-var(--toast-index))] w-full origin-bottom',
          'h-(--height)',
          'transform-[translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)-(var(--toast-index)*var(--peek))-(var(--shrink)*var(--height))))_scale(var(--scale))]',
          '[transition:transform_0.5s_cubic-bezier(0.22,1,0.36,1),opacity_0.3s_ease-out,height_0.15s_ease-out]',
          'after:absolute after:top-full after:left-0 after:h-[calc(var(--gap)+1px)] after:w-full after:content-["_"]',
          'data-expanded:h-(--toast-height) data-expanded:transform-[translateX(var(--toast-swipe-movement-x))_translateY(var(--offset-y))]',
          'data-limited:pointer-events-none data-limited:opacity-0',
          'data-starting-style:[transform:translateY(150%)] data-starting-style:opacity-0',
          '[&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:[transform:translateY(150%)]',
          'data-ending-style:opacity-0',
          'data-ending-style:data-[swipe-direction=down]:transform-[translateY(calc(var(--toast-swipe-movement-y)+150%))]',
          'data-expanded:data-ending-style:data-[swipe-direction=down]:transform-[translateY(calc(var(--toast-swipe-movement-y)+150%))]',
          'data-ending-style:data-[swipe-direction=up]:transform-[translateY(calc(var(--toast-swipe-movement-y)-150%))]',
          'data-expanded:data-ending-style:data-[swipe-direction=up]:transform-[translateY(calc(var(--toast-swipe-movement-y)-150%))]',
          'data-ending-style:data-[swipe-direction=right]:transform-[translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]',
          'data-expanded:data-ending-style:data-[swipe-direction=right]:transform-[translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]',
          'data-ending-style:data-[swipe-direction=left]:transform-[translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]',
          'data-expanded:data-ending-style:data-[swipe-direction=left]:transform-[translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]',
          'motion-reduce:transition-[opacity,height]',
        ],
      },
      anchored: {
        viewport: 'pointer-events-none fixed inset-0 z-80',
        root: [
          'relative w-max max-w-[min(20rem,var(--available-width))] origin-(--transform-origin)',
          'transition-[scale,opacity] duration-150 ease-out',
          'data-starting-style:scale-[0.97] data-starting-style:opacity-0',
          'data-ending-style:scale-[0.97] data-ending-style:opacity-0',
          'motion-reduce:transition-none',
        ],
      },
    },
    appearance: {
      solid: {
        root: [
          '[--toast-bg:var(--toast-fill)] [--toast-fg:var(--toast-fill-fg)]',
          '[--toast-border:var(--toast-fill)] [--toast-icon:var(--toast-fill-fg)]',
          '[--toast-action-bg:transparent] [--toast-action-fg:var(--toast-fill-fg)]',
          '[--toast-action-border:var(--toast-fill-fg)] [--toast-action-hover:color-mix(in_oklab,var(--toast-fill-fg)_12%,transparent)]',
        ],
      },
      soft: {
        root: [
          '[--toast-bg:var(--toast-soft)] [--toast-fg:var(--toast-text)]',
          '[--toast-border:var(--toast-tone-border)] [--toast-icon:var(--toast-text)]',
          '[--toast-action-bg:var(--toast-fill)] [--toast-action-fg:var(--toast-fill-fg)]',
          '[--toast-action-border:var(--toast-fill)] [--toast-action-hover:var(--toast-fill-hover)]',
        ],
      },
      outline: {
        root: [
          '[--toast-bg:var(--bui-surface-raised)] [--toast-fg:var(--bui-fg)]',
          '[--toast-border:var(--toast-tone-border)] [--toast-icon:var(--toast-text)]',
          '[--toast-action-bg:var(--toast-fill)] [--toast-action-fg:var(--toast-fill-fg)]',
          '[--toast-action-border:var(--toast-fill)] [--toast-action-hover:var(--toast-fill-hover)]',
        ],
      },
    },
    tone: {
      neutral: {
        root: [
          '[--toast-fill-hover:var(--bui-neutral-hover)] [--toast-fill:var(--bui-neutral)]',
          '[--toast-fill-fg:var(--bui-neutral-fg)] [--toast-soft:var(--bui-neutral-soft)]',
          '[--toast-text:var(--bui-neutral-text)] [--toast-tone-border:var(--bui-neutral-border)]',
          '[--toast-ring:var(--bui-neutral-ring)]',
        ],
      },
      brand: {
        root: [
          '[--toast-fill-hover:var(--bui-brand-hover)] [--toast-fill:var(--bui-brand)]',
          '[--toast-fill-fg:var(--bui-brand-fg)] [--toast-soft:var(--bui-brand-soft)]',
          '[--toast-text:var(--bui-brand-text)] [--toast-tone-border:var(--bui-brand-border)]',
          '[--toast-ring:var(--bui-brand-ring)]',
        ],
      },
      danger: {
        root: [
          '[--toast-fill-hover:var(--bui-danger-hover)] [--toast-fill:var(--bui-danger)]',
          '[--toast-fill-fg:var(--bui-danger-fg)] [--toast-soft:var(--bui-danger-soft)]',
          '[--toast-text:var(--bui-danger-text)] [--toast-tone-border:var(--bui-danger-border)]',
          '[--toast-ring:var(--bui-danger-ring)]',
        ],
      },
      warning: {
        root: [
          '[--toast-fill-hover:var(--bui-warning-hover)] [--toast-fill:var(--bui-warning)]',
          '[--toast-fill-fg:var(--bui-warning-fg)] [--toast-soft:var(--bui-warning-soft)]',
          '[--toast-text:var(--bui-warning-text)] [--toast-tone-border:var(--bui-warning-border)]',
          '[--toast-ring:var(--bui-warning-ring)]',
        ],
      },
      success: {
        root: [
          '[--toast-fill-hover:var(--bui-success-hover)] [--toast-fill:var(--bui-success)]',
          '[--toast-fill-fg:var(--bui-success-fg)] [--toast-soft:var(--bui-success-soft)]',
          '[--toast-text:var(--bui-success-text)] [--toast-tone-border:var(--bui-success-border)]',
          '[--toast-ring:var(--bui-success-ring)]',
        ],
      },
    },
    size: {
      sm: {
        content: 'gap-2.5 px-3 py-2.5',
        icon: '[&_svg]:size-3.5',
        text: 'gap-0.5',
        title: 'text-[0.8125rem] leading-4.5',
        description: 'text-xs leading-4',
        action: 'h-7 px-2.5 text-xs',
        close: 'size-7 [&_svg]:size-3.5',
      },
      md: {
        content: 'gap-3 px-4 py-3.5',
        icon: '[&_svg]:size-4',
        text: 'gap-0.5',
        title: 'text-sm leading-5',
        description: 'text-[0.8125rem] leading-4.5',
        action: 'h-8 px-3 text-xs',
        close: 'size-8 [&_svg]:size-4',
      },
      lg: {
        content: 'gap-3.5 px-5 py-4.5',
        icon: '[&_svg]:size-5',
        text: 'gap-1',
        title: 'text-base leading-5.5',
        description: 'text-sm leading-5',
        action: 'h-9 px-3.5 text-sm',
        close: 'size-9 [&_svg]:size-4.5',
      },
    },
  },
  defaultVariants: {
    layout: 'stacked',
    appearance: 'soft',
    tone: 'neutral',
    size: 'md',
  },
});
