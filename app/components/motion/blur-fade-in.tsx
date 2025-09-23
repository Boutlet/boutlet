import { AnimatePresence, motion } from 'motion/react';

import { cn } from '~/lib/utils';

interface BlurFadeInProps {
  children: React.ReactNode;
}

export const BlurFadeIn = ({ children }: BlurFadeInProps) => {
  return <AnimatePresence initial={true}>{children}</AnimatePresence>;
};

interface BlurFadeInContentProps {
  children: React.ReactNode;
  opacityDuration?: number;
  filterDuration?: number;
  className?: string;
  ref?: React.Ref<HTMLDivElement>;
}

export const BlurFadeInContent = ({
  children,
  opacityDuration = 0.15,
  filterDuration = 0.22,
  className,
  ref,
}: BlurFadeInContentProps) => {
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, filter: 'blur(5px)' }}
      animate={{
        opacity: 1,
        filter: 'blur(0px)',
        transition: {
          opacity: { duration: opacityDuration },
          filter: { duration: filterDuration },
        },
      }}
      className={cn('h-full will-change-[opacity,filter]', className)}
    >
      {children}
    </motion.div>
  );
};
