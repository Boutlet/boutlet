import { tv } from 'tailwind-variants';

export const avatarVariants = tv({
  slots: {
    root: [
      'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full align-middle',
      'border border-border bg-neutral-soft text-neutral-text',
      'leading-none font-bold tracking-tight select-none',
      '[&:has([data-slot=avatar-image])]:border-0',
      '[&:has([data-slot=avatar-blurhash])]:border-0',
    ],
    image: [
      'size-full object-cover',
      'transition-[opacity,transform] duration-200 ease-out',
      'data-starting-style:scale-[1.04] data-starting-style:opacity-0',
      'data-ending-style:scale-[1.02] data-ending-style:opacity-0',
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
