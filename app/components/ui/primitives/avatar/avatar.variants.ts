import { tv } from 'tailwind-variants';

export const avatarVariants = tv({
  slots: {
    root: [
      'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full align-middle',
      'border border-border bg-neutral-soft text-neutral-text',
      'leading-none font-bold tracking-tight select-none',
      '[&:has([data-slot=avatar-image]:not([aria-hidden=true]))]:border-0',
      '[&:has([data-slot=avatar-blurhash])]:border-0',
    ],
    image: [
      'absolute inset-0 z-10 size-full object-cover',
      'aria-hidden:invisible aria-hidden:opacity-0 aria-hidden:transition-none',
      'data-ending-style:invisible',
    ],
    imageReveal: [
      'transition-opacity duration-100 ease-out motion-reduce:transition-none',
      'data-starting-style:opacity-0',
    ],
    underlay: [
      'transition-[visibility] duration-0',
      'data-loaded:invisible data-loaded:delay-120 motion-reduce:data-loaded:delay-0',
    ],
    fallback: [
      'flex size-full items-center justify-center overflow-hidden rounded-[inherit]',
      'bg-[radial-gradient(circle_at_30%_20%,var(--bui-brand-soft)_0%,var(--bui-neutral-soft)_72%)]',
      'text-neutral-text',
    ],
    blurhash: 'size-full overflow-hidden [&>canvas]:size-full',
  },
  variants: {
    size: {
      '2xs': { root: 'size-5 text-[0.625rem]' },
      xs: { root: 'size-6 text-[0.6875rem]' },
      sm: { root: 'size-8 text-xs' },
      md: { root: 'size-10 text-sm' },
      lg: { root: 'size-12 text-base' },
      xl: { root: 'size-14 text-lg' },
      '2xl': { root: 'size-16 text-xl' },
    },
  },
  defaultVariants: {
    size: 'md',
  },
});
