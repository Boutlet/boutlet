import { motion } from 'motion/react';

import { cn } from '~/lib/utils';

interface Props {
  children: React.ReactNode;
  className?: string;
}

export default function MobileBarLayout({ children, className }: Props) {
  return (
    <motion.div
      layout
      layoutRoot
      className={cn(
        'absolute bottom-0 z-201 flex h-12 w-full flex-wrap items-center justify-center gap-5 bg-background sm:flex-nowrap',
        className,
      )}
    >
      {children}
    </motion.div>
  );
}
