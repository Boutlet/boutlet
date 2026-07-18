import { cva, type VariantProps } from 'class-variance-authority';

import { Button, type ButtonProps } from '~/components/ui/button';
import { cn } from '~/lib/utils';

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md border-(--bn-colors-border) text-xs font-medium whitespace-nowrap transition-all duration-100 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary:
          'bg-(--bn-colors-bg-primary)! text-(--bn-colors-primary-foreground)! shadow-xs hover:bg-(--bn-colors-bg-primary-hover)!',
        secondary:
          'bg-(--bn-colors-secondary)! text-(--bn-colors-secondary-foreground)! shadow-xs hover:bg-(--bn-colors-secondary-75)!',
        ghost:
          'text-(--bn-colors-foreground)! hover:bg-(--bn-colors-accent-90)! hover:text-(--bn-colors-accent-foreground)!',
        outline:
          'border bg-transparent text-(--bn-colors-foreground)! shadow-xs hover:bg-(--bn-colors-accent-90)! hover:text-(--bn-colors-accent-foreground)!',
        link: 'text-(--bn-colors-foreground)! hover:underline',
        destructive:
          'bg-(--bn-colors-destructive)! text-(--bn-colors-destructive-foreground)! shadow-xs hover:bg-(--bn-colors-destructive-80)! focus-visible:ring-(--bn-colors-destructive-50)!',
        pure: '',
      },
    },
    defaultVariants: {
      variant: 'primary',
    },
  },
);

export interface EditorButtonProps
  extends ButtonProps, VariantProps<typeof buttonVariants> {}

export default function EditorButton({
  className,
  variant,
  children,
  ...props
}: EditorButtonProps) {
  const defaultProps = {
    'data-slot': 'button',
    className: cn(buttonVariants({ variant, className })),
  } as const;

  return (
    <Button variant="pure" {...defaultProps} {...props}>
      {children}
    </Button>
  );
}
