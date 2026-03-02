import { AnimatePresence, motion, useAnimationControls } from 'motion/react';
import { useCallback, useEffect } from 'react';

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
  exitEffect?: boolean;
  className?: string;
  style?: React.CSSProperties;
  ref?: React.Ref<HTMLDivElement>;
}

export const BlurFadeInContent = ({
  children,
  opacityDuration = 0.15,
  filterDuration = 0.22,
  exitEffect = false,
  className,
  style,
  ref,
}: BlurFadeInContentProps) => {
  return (
    <motion.div
      ref={ref}
      style={style}
      initial={{ opacity: 0, filter: 'blur(5px)' }}
      animate={{
        opacity: 1,
        filter: 'blur(0px)',
        transition: {
          opacity: { duration: opacityDuration },
          filter: { duration: filterDuration },
        },
      }}
      exit={
        exitEffect
          ? {
              opacity: 0,
              filter: 'blur(5px)',
              transition: {
                opacity: { duration: opacityDuration },
                filter: { duration: filterDuration },
              },
            }
          : undefined
      }
      className={cn('h-full will-change-[opacity,filter]', className)}
    >
      {children}
    </motion.div>
  );
};

interface BlurFadeInPlayableContentProps {
  children: React.ReactNode;
  opacityDuration?: number;
  filterDuration?: number;
  exitEffect?: boolean;
  className?: string;
  style?: React.CSSProperties;
  replayKey?: number;
  active?: boolean;
}

export const BlurFadeInPlayableContent = ({
  children,
  opacityDuration = 0.15,
  filterDuration = 0.22,
  className,
  style,
  replayKey,
  active = true,
}: BlurFadeInPlayableContentProps) => {
  const controls = useAnimationControls();

  const play = useCallback(() => {
    // 1) 즉시 초기 상태로 되돌리고(깜빡임 방지 위해 duration 0)
    controls.set({ opacity: 0, filter: 'blur(5px)' });
    // 2) 그 다음 animate 재생
    controls.start({
      opacity: 1,
      filter: 'blur(0px)',
      transition: {
        opacity: { duration: opacityDuration },
        filter: { duration: filterDuration },
      },
    });
  }, [controls, opacityDuration, filterDuration]);

  useEffect(() => {
    if (!active) return;
    // replayKey가 바뀌거나 active가 true가 되는 시점에 재생
    play();
  }, [active, replayKey, play]);

  return (
    <motion.div
      style={style}
      // keepMounted에서는 initial을 꺼두는게 안전(초기 마운트 깜빡임 방지)
      initial={false}
      animate={controls}
      className={cn('h-full will-change-[opacity,filter]', className)}
    >
      {children}
    </motion.div>
  );
};
