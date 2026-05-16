import { mergeProps } from '@base-ui/react';
import { useRender } from '@base-ui/react/use-render';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { cn } from '~/lib/utils';

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-xs font-medium whitespace-nowrap transition-all duration-100 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-primary-foreground shadow-xs hover:bg-primary/75 dark:bg-primary/90 dark:hover:bg-primary',
        secondary:
          'bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/75',
        ghost: 'text-foreground hover:bg-accent/90 hover:text-accent-foreground',
        outline:
          'border bg-transparent text-foreground shadow-xs hover:bg-accent/90 hover:text-accent-foreground dark:hover:bg-accent/60',
        link: 'text-foreground hover:underline',
        destructive:
          'bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/80 focus-visible:ring-destructive/50',
        pure: '',
      },
      size: {
        xs: 'h-7 gap-0.5 px-2',
        sm: 'h-8 gap-1 px-3',
        md: 'h-9 px-4',
        lg: 'h-10 px-5',
        'icon-xs-fit': "size-5 [&_svg:not([class*='size-'])]:size-4",
        'icon-xs': "size-6 [&_svg:not([class*='size-'])]:size-4",
        'icon-xs-tight': "size-6 [&_svg:not([class*='size-'])]:size-5",
        'icon-sm-fit': "size-7 [&_svg:not([class*='size-'])]:size-4",
        'icon-sm': "size-8 [&_svg:not([class*='size-'])]:size-4",
        'icon-sm-tight': "size-7 [&_svg:not([class*='size-'])]:size-5",
        'icon-fit': "size-8 [&_svg:not([class*='size-'])]:size-5",
        icon: "size-9 [&_svg:not([class*='size-'])]:size-5",
        'icon-tight': "size-8 [&_svg:not([class*='size-'])]:size-6",
        'icon-lg-fit': "size-9 [&_svg:not([class*='size-'])]:size-6",
        'icon-lg': "size-10 [&_svg:not([class*='size-'])]:size-6",
        'icon-xl-fit': "size-10 [&_svg:not([class*='size-'])]:size-8",
        'icon-xl': "size-12 [&_svg:not([class*='size-'])]:size-8",
        'icon-2xl-fit': "size-12 [&_svg:not([class*='size-'])]:size-10",
        'icon-2xl': "size-13 [&_svg:not([class*='size-'])]:size-10",
        'icon-3xl-fit': "size-13 [&_svg:not([class*='size-'])]:size-12",
        'icon-3xl': "size-14 [&_svg:not([class*='size-'])]:size-12",
        'icon-4xl-fit': "size-14 [&_svg:not([class*='size-'])]:size-13",
        'icon-4xl': "size-15 [&_svg:not([class*='size-'])]:size-13",
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends
    VariantProps<typeof buttonVariants>,
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    useRender.ComponentProps<'button'> {}

function Button({
  className,
  variant,
  size,
  render = <button />,
  ...props
}: ButtonProps) {
  const defaultProps = {
    'data-slot': 'button',
    className: cn(buttonVariants({ variant, size, className })),
  } as const;

  const element = useRender({
    render,
    props: mergeProps<'button'>(defaultProps, props),
  });

  return element;
}

export { Button, buttonVariants };
