import { motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Separator } from '~/components/ui/separator';
import { useLanguage } from '~/hooks/use-language';
import { useTimeAgo } from '~/hooks/use-time-ago';
import { calcBlockUtilization } from '~/lib/bitcoin';
import { cn, toComma } from '~/lib/utils';

import type {
  ClientBitcoinBlock,
  EstimatedNextBitcoinBlock,
} from '../../../types/explorer';

interface Props {
  bitcoinBlocks: ClientBitcoinBlock[];
  estimatedNextBitcoinBlock?: EstimatedNextBitcoinBlock;
  className?: string;
}

export default function BitcoinBlocks({
  bitcoinBlocks,
  estimatedNextBitcoinBlock,
  className,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [constraints, setConstraints] = useState({ left: 0, right: 0 });

  // 컨테이너/콘텐츠 폭으로 drag 제약 계산
  useEffect(() => {
    if (!containerRef.current || !listRef.current) return;

    const measure = () => {
      const cw = containerRef.current!.clientWidth;
      const sw = listRef.current!.scrollWidth;
      const max = Math.max(0, sw - cw);
      setConstraints({ left: -max, right: 0 });
    };
    measure();

    const ro1 = new ResizeObserver(measure);
    const ro2 = new ResizeObserver(measure);
    ro1.observe(containerRef.current);
    ro2.observe(listRef.current);
    return () => {
      ro1.disconnect();
      ro2.disconnect();
    };
  }, []);

  const utilGradient = useCallback((util: number, isEstimated?: boolean) => {
    const p = Math.max(0, Math.min(100, util));
    return `linear-gradient(
  to top,
  color-mix(in oklab, var(--bitcoin) ${isEstimated ? '60' : '80'}%, transparent) ${p}%,
  color-mix(in oklab, var(--bitcoin) 5%, transparent) ${p}%
)`;
  }, []);

  const [language] = useLanguage();
  const timeAfter = useTimeAgo(
    new Date(
      estimatedNextBitcoinBlock
        ? estimatedNextBitcoinBlock.timestampNextBlock * 1000
        : bitcoinBlocks[0]
          ? bitcoinBlocks[0].timestamp * 1000
          : Date.now(),
    ),
    language,
    {
      minUnit: 'minute',
      forceFutureLabel: true,
    },
  );

  return (
    <div
      ref={containerRef}
      className={cn('relative w-full overflow-hidden py-2 select-none', className)}
    >
      <motion.ul
        ref={listRef}
        className="flex gap-3"
        drag="x"
        dragConstraints={constraints}
        dragElastic={0.15}
        dragTransition={{ power: 0.15, timeConstant: 280 }}
      >
        {estimatedNextBitcoinBlock && bitcoinBlocks.length > 0 && (
          <li className="flex flex-col items-center gap-1">
            <motion.div
              className="relative flex h-[100px] max-w-[80px] min-w-[80px] animate-pulse list-none flex-col items-center justify-center overflow-hidden rounded-2xl shadow-md dark:border dark:shadow-none"
              animate={{
                background: utilGradient(estimatedNextBitcoinBlock.utilizationPct, true),
              }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
            >
              <p className="text-xs text-foreground/35">
                {estimatedNextBitcoinBlock.avgFeeRateNextBlock <= 1
                  ? 1
                  : estimatedNextBitcoinBlock.avgFeeRateNextBlock.toFixed(0)}
                <span className="ml-[1px] text-[11px] tracking-tighter">sat/vB</span>
              </p>
            </motion.div>
            <p
              className={cn(
                'text-sm tracking-tight text-muted-foreground/60 tabular-nums',
              )}
            >
              {timeAfter}
            </p>
          </li>
        )}
        <Separator orientation="vertical" className="mr-1 mb-5.5" />
        {bitcoinBlocks.map((block, i) => (
          <li key={i} className="flex flex-col items-center gap-1">
            <motion.div
              className={cn(
                'relative flex h-[100px] max-w-[85px] min-w-[85px] list-none flex-col items-center justify-center overflow-hidden rounded-2xl shadow-md dark:border dark:shadow-none',
                {
                  'outline-2 outline-offset-2 outline-bitcoin/50': i === 0,
                },
              )}
              animate={{
                background: utilGradient(calcBlockUtilization(block).utilization),
              }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
            >
              <p className="text-xs text-foreground/35">
                {block.extras.avgFeeRate < 1 ? 1 : block.extras.avgFeeRate}
                <span className="ml-[1px] text-[11px] tracking-tighter">sat/vB</span>
              </p>
            </motion.div>
            <p
              className={cn('text-sm tracking-tight text-foreground/80 tabular-nums', {
                'font-medium text-bitcoin': i === 0,
              })}
            >
              {toComma(block.height)}
            </p>
          </li>
        ))}
      </motion.ul>
    </div>
  );
}
