import { Progress } from '@base-ui/react';
import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import { useEffect } from 'react';

import { cn } from '~/lib/utils';

interface Props {
  value: number;
  size?: number;
  maxValue?: number;
  className?: string;
  valueClassName?: string;
  maxValueClassName?: string;
}

export default function RoundProgress({
  value,
  size = 150,
  maxValue = 100,
  className,
  valueClassName,
  maxValueClassName,
}: Props) {
  const progress = useMotionValue(0);
  const roundedProgress = useTransform(() => Math.round(progress.get()));
  const pathLength = useTransform(progress, [0, maxValue], [0, 1]);
  const strokeLinecap = useTransform(() => (pathLength.get() === 0 ? 'none' : 'round'));
  const { scale, opacity } = useTransform(progress, [0, maxValue], {
    scale: [0.5, 1],
    opacity: [0.5, 1],
  });

  useEffect(() => {
    animate(progress, value, { duration: 1, ease: [0.31, 0.05, 0.28, 0.85] });
  }, [progress, value]);

  return (
    <div
      className={cn(
        `flex min-h-[${size}px] items-center justify-center text-foreground`,
        className,
      )}
    >
      <Progress.Root
        className={cn(`relative h-[${size}px] w-[${size}px]`)}
        value={roundedProgress.get()}
      >
        <Progress.Indicator
          render={
            <div className="relative h-full w-full" style={{ width: '100%' }}>
              <svg className="h-full w-full" viewBox="0 0 100 100">
                {/* background circle */}
                <motion.path
                  d="M50 10 A40 40 0 1 1 50 90 A40 40 0 1 1 50 10"
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth="8"
                />

                {/* progress circle */}
                <motion.path
                  d="M50 10 A40 40 0 1 1 50 90 A40 40 0 1 1 50 10"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  style={{
                    pathLength,
                    strokeLinecap,
                  }}
                />
              </svg>

              <div
                className={cn(
                  'absolute inset-0 flex flex-col items-center justify-center',
                )}
              >
                <motion.div
                  className={cn('text-center text-4xl font-medium', valueClassName)}
                  style={{
                    scale,
                    opacity,
                    willChange: 'transform, opacity',
                  }}
                >
                  {roundedProgress}
                </motion.div>
                <span
                  className={cn(
                    'text-xs tracking-tight text-muted-foreground/80',
                    maxValueClassName,
                  )}
                >
                  / {maxValue}
                </span>
              </div>
            </div>
          }
        />
      </Progress.Root>
    </div>
  );
}
