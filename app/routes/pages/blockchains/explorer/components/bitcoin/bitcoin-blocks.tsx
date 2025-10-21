import { motion, AnimatePresence } from 'motion/react';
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
import { getTimeAgo } from '~/lib/date';
import useExplorerLoaderData from '../../hooks/use-explorer-loader-data';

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
  const { t } = useExplorerLoaderData();
  const [language] = useLanguage();
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [constraints, setConstraints] = useState({ left: 0, right: 0 });

  // * 마우스 오버시 블록 크랭크 일시정지
  const [mouseOver, setMouseOver] = useState(false);
  const [stopCrank, setStopCrank] = useState(false);
  const timeRef = useRef<NodeJS.Timeout | null>(null);
  const [blocks, setBlocks] = useState<ClientBitcoinBlock[]>(bitcoinBlocks);
  useEffect(() => {
    if (stopCrank) return;
    setBlocks(bitcoinBlocks);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bitcoinBlocks]);
  useEffect(() => {
    if (mouseOver) {
      setStopCrank(true);
      if (timeRef.current) clearTimeout(timeRef.current);
    } else {
      timeRef.current = setTimeout(() => {
        document.startViewTransition(() => {
          setBlocks(bitcoinBlocks);
          setStopCrank(false);
        });
      }, 500);
    }
    return () => {
      if (timeRef.current) clearTimeout(timeRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mouseOver]);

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

  const beforeHeadHeight = useRef<number | null>(null);
  useEffect(() => {
    if (bitcoinBlocks.length === 0) return;
    beforeHeadHeight.current = bitcoinBlocks[0].height;
  }, [bitcoinBlocks]);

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
      className={cn('relative w-full overflow-hidden px-1 py-2 select-none', className)}
      onMouseEnter={() => setMouseOver(true)}
      onMouseLeave={() => setMouseOver(false)}
    >
      <motion.ul
        ref={listRef}
        className="flex gap-3"
        drag="x"
        dragConstraints={constraints}
        dragElastic={0.15}
        dragTransition={{ power: 0.15, timeConstant: 280 }}
        /** 새 카드가 들어오면 나머지가 자연스럽게 "오른쪽으로" 밀리도록 레이아웃 애니메이션 */
        layout
        transition={{ layout: { type: 'spring', stiffness: 420, damping: 32 } }}
      >
        {estimatedNextBitcoinBlock && bitcoinBlocks.length > 0 && (
          <li className="flex flex-col items-center gap-1.5">
            <p className="text-xs tracking-tight text-foreground/60 tabular-nums">
              {t.words.next}
            </p>
            <motion.div
              className="relative flex h-[100px] max-w-[75px] min-w-[75px] animate-pulse list-none flex-col items-center justify-center overflow-hidden rounded-2xl shadow-md dark:border dark:shadow-none"
              animate={{
                background: utilGradient(estimatedNextBitcoinBlock.utilizationPct, true),
              }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
            >
              <p className="text-xs text-foreground/40">
                {estimatedNextBitcoinBlock.avgFeeRateNextBlock <= 1
                  ? 1
                  : estimatedNextBitcoinBlock.avgFeeRateNextBlock.toFixed(0)}
                <span className="ml-[1px] text-[11px] tracking-tighter">sat/vB</span>
              </p>
            </motion.div>
            <p className="text-xs tracking-tight text-muted-foreground/80 tabular-nums">
              {timeAfter}
            </p>
          </li>
        )}

        <Separator orientation="vertical" className="mr-1 mb-5.5" />

        {/* 기존 map을 AnimatePresence로 감싸고, 각 아이템에 layout + key(높이/해시) 부여 */}
        <AnimatePresence initial={false}>
          {blocks.map((block, i) => {
            const isHead = i === 0;
            const isJustBorn = isHead && beforeHeadHeight.current !== null;

            return (
              <motion.li
                key={block.id} // 고유 키 (가능하면 hash 사용)
                className="flex flex-col items-center gap-1.5"
                layout // 위치 변화(밀림) 애니메이션
                /* 오래된 카드가 빠질 때를 대비한 exit (선택) */
                exit={{ opacity: 0, scale: 0.95, y: 6, transition: { duration: 0.18 } }}
              >
                <p
                  className={cn(
                    'text-xs tracking-tight text-foreground/70 tabular-nums',
                    {
                      'font-medium text-bitcoin': isHead,
                    },
                  )}
                >
                  {toComma(block.height)}
                </p>

                {/* 카드 본체: 새 블록이면 spawn, 아니면 util 그라디언트 업데이트 */}
                <motion.div
                  className={cn(
                    'relative flex h-[100px] max-w-[80px] min-w-[85px] list-none flex-col items-center justify-center overflow-hidden rounded-2xl shadow-md dark:border dark:shadow-none',
                    { 'outline-2 outline-offset-1 outline-bitcoin/50': isHead },
                  )}
                  /* spawn 애니메이션 */
                  initial={isJustBorn ? { opacity: 0, scale: 0.85, y: -10 } : false}
                  animate={
                    isJustBorn
                      ? {
                          opacity: 1,
                          scale: 1,
                          y: 0,
                          transition: { type: 'spring', stiffness: 480, damping: 28 },
                          background: utilGradient(
                            calcBlockUtilization(block).utilization,
                          ),
                        }
                      : {
                          transition: { duration: 0.45, ease: 'easeOut' },
                          background: utilGradient(
                            calcBlockUtilization(block).utilization,
                          ),
                        }
                  }
                >
                  <p className="text-xs text-foreground/40">
                    {block.extras.avgFeeRate < 1 ? 1 : block.extras.avgFeeRate}
                    <span className="ml-[1px] text-[11px] tracking-tighter">sat/vB</span>
                  </p>
                </motion.div>

                <p className="text-xs tracking-tight text-muted-foreground/80 tabular-nums">
                  {getTimeAgo(new Date(block.timestamp * 1000), language)}
                </p>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </motion.ul>
    </div>
  );
}
