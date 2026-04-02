import { motion, useAnimationControls } from 'motion/react';
import { useCallback, useLayoutEffect, useRef } from 'react';

import { cn } from '~/lib/utils';

const EASE: [number, number, number, number] = [0.25, 1, 0.5, 1];

export function SmoothFadeIn({
  children,
  ref,
  replayKey,
  skipInitialAnimation = true,
  active = true,
  offsetX = 12,
  offsetY = 0,
  blur = 5,
  opacityDuration = 0.15,
  filterDuration = 0.22,
  moveDuration = 0.22,
  className,
  style,
}: {
  children: React.ReactNode;
  ref?: React.Ref<HTMLDivElement>;
  replayKey?: string | number;
  skipInitialAnimation?: boolean;
  active?: boolean;
  offsetX?: number;
  offsetY?: number;
  blur?: number;
  opacityDuration?: number;
  filterDuration?: number;
  moveDuration?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const controls = useAnimationControls();
  const firstRef = useRef(true);
  const prevKeyRef = useRef(replayKey);

  const enter = useCallback(() => {
    controls.set({
      opacity: 0,
      filter: `blur(${blur}px)`,
      x: offsetX,
      y: offsetY,
    });

    controls.start({
      opacity: 1,
      filter: 'blur(0px)',
      x: 0,
      y: 0,
      transition: {
        opacity: { duration: opacityDuration },
        filter: { duration: filterDuration },
        x: { duration: moveDuration, ease: EASE },
        y: { duration: moveDuration, ease: EASE },
      },
    });
  }, [controls, blur, offsetX, offsetY, opacityDuration, filterDuration, moveDuration]);

  useLayoutEffect(() => {
    if (!active) return;

    if (firstRef.current) {
      firstRef.current = false;
      prevKeyRef.current = replayKey;

      if (skipInitialAnimation) {
        controls.set({
          opacity: 1,
          filter: 'blur(0px)',
          x: 0,
          y: 0,
        });
      } else {
        enter();
      }
      return;
    }

    if (prevKeyRef.current !== replayKey) {
      prevKeyRef.current = replayKey;
      enter();
    }
  }, [active, replayKey, skipInitialAnimation, controls, enter]);

  return (
    <motion.div
      ref={ref}
      initial={false}
      animate={controls}
      style={style}
      className={cn('h-full will-change-[transform,opacity,filter]', className)}
    >
      {children}
    </motion.div>
  );
}
