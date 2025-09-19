import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '~/lib/utils';

import FlagIcon from './flag-icon';

const avatarVariants = cva(
  'relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent-foreground/5',
  {
    variants: {
      size: {
        '2xs': 'size-5 text-xs',
        xs: 'size-6 text-xs',
        sm: 'size-8 text-sm',
        md: 'size-10 text-base',
        lg: 'size-12 text-lg',
        xl: 'size-14 text-xl',
        '2xl': 'size-16 text-2xl',
      },
    },
    defaultVariants: {
      size: 'md',
    },
  },
);

interface Props extends VariantProps<typeof avatarVariants> {
  base: string;
  quote: string;
  className?: string;
}

export default function ForexAvatar({ base, quote, size, className }: Props) {
  return (
    <div className={cn(avatarVariants({ size }), className)}>
      <FlagIcon symbol={base} className="relative top-[3px] left-[4px] z-1" />
      <FlagIcon symbol={quote} className="relative right-[4px] bottom-[3px] z-0" />
    </div>
  );
}
