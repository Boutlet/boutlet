import { cva, type VariantProps } from 'class-variance-authority';
import { motion, type Variants } from 'motion/react';

import { cn } from '~/lib/utils';

const dotVariants = cva('rounded-full bg-brand/70 will-change-transform', {
  variants: {
    size: {
      xs: 'h-1 w-1',
      sm: 'h-1.5 w-1.5',
      md: 'h-2 w-2',
      lg: 'h-3 w-3',
    },
  },
  defaultVariants: {
    size: 'md',
  },
});

const containerVariants = cva('inline-flex items-center justify-center', {
  variants: {
    size: {
      xs: 'gap-1',
      sm: 'gap-1.5',
      md: 'gap-2',
      lg: 'gap-3',
    },
  },
  defaultVariants: {
    size: 'md',
  },
});

const dotMotionVariants: (size: Props['size']) => Variants = (size) => {
  let y: number;
  switch (size) {
    case 'xs':
      y = -4;
      break;
    case 'sm':
      y = -6;
      break;
    case 'lg':
      y = -12;
      break;
    case 'md':
    default:
      y = -8;
      break;
  }
  return {
    jump: {
      y,
      transition: {
        duration: 0.8,
        repeat: Infinity,
        repeatType: 'mirror',
        ease: 'easeInOut',
      },
    },
  };
};

interface Props extends VariantProps<typeof dotVariants> {
  className?: string;
  dotClassName?: string;
}

export default function LoadingDotsJumping({ size, className, dotClassName }: Props) {
  return (
    <motion.div
      animate="jump"
      transition={{ staggerChildren: -0.2, staggerDirection: -1 }}
      className={cn(containerVariants({ size }), className)}
    >
      <motion.div
        className={cn(dotVariants({ size }), dotClassName)}
        variants={dotMotionVariants(size)}
      />
      <motion.div
        className={cn(dotVariants({ size }), dotClassName)}
        variants={dotMotionVariants(size)}
      />
      <motion.div
        className={cn(dotVariants({ size }), dotClassName)}
        variants={dotMotionVariants(size)}
      />
    </motion.div>
  );
}
