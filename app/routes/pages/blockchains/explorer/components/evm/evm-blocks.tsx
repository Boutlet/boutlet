import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { Network } from '~/common/network';
import { Separator } from '~/components/ui/separator';
import { useLanguage } from '~/hooks/use-language';
import { getTimeAgo } from '~/lib/date';
import { calcEvmBlockUtilization } from '~/lib/evm';
import { cn, toComma } from '~/lib/utils';

import type { ClientEvmBlock } from '../../../types/explorer';

interface Props {
  network: Network;
  evmBlocks: ClientEvmBlock[];
  className?: string;
}

export default function EvmBlocks({ network, evmBlocks, className }: Props) {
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

  const utilGradient = useCallback(
    (util: number, isEstimated?: boolean) => {
      const p = Math.max(0, Math.min(100, util));
      return `linear-gradient(
  to top,
  color-mix(in oklab, var(--${network}) ${isEstimated ? '60' : '80'}%, transparent) ${p}%,
  color-mix(in oklab, var(--${network}) 5%, transparent) ${p}%
)`;
    },
    [network],
  );

  /** 새 블록 등장 감지 */
  const prevFirstNumber = useRef<number | null>(null);
  const [justBornNumber, setJustBornNumber] = useState<number | null>(null);

  useEffect(() => {
    const head = evmBlocks?.[0]?.number ?? null;
    const prev = prevFirstNumber.current;

    // 마운트 이후, 헤드가 증가했다면 새 블록 등장
    if (head && prev && head > prev) {
      setJustBornNumber(head);
      const t = setTimeout(() => setJustBornNumber(null), 1200); // 1.2s만 '신규' 표시
      return () => clearTimeout(t);
    }
    prevFirstNumber.current = head;
  }, [evmBlocks]);

  const [language] = useLanguage();
  // const timeAfter = useTimeAgo(
  //   new Date(
  //     estimatedNextBitcoinBlock
  //       ? estimatedNextBitcoinBlock.timestampNextBlock * 1000
  //       : bitcoinBlocks[0]
  //         ? bitcoinBlocks[0].timestamp * 1000
  //         : Date.now(),
  //   ),
  //   language,
  //   {
  //     minUnit: 'minute',
  //     forceFutureLabel: true,
  //   },
  // );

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
        /** 새 카드가 들어오면 나머지가 자연스럽게 "오른쪽으로" 밀리도록 레이아웃 애니메이션 */
        layout
        transition={{ layout: { type: 'spring', stiffness: 420, damping: 32 } }}
      >
        {/* {estimatedNextBitcoinBlock && bitcoinBlocks.length > 0 && (
          <li className="flex flex-col items-center gap-1.5">
            <p className="text-xs tracking-tight text-foreground/60 tabular-nums">다음</p>
            <motion.div
              className="relative flex h-[100px] max-w-[75px] min-w-[75px] animate-pulse list-none flex-col items-center justify-center overflow-hidden rounded-2xl shadow-md dark:border dark:shadow-none"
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
            <p className="text-xs tracking-tight text-muted-foreground/80 tabular-nums">
              {timeAfter}
            </p>
          </li>
        )} */}

        <Separator orientation="vertical" className="mr-1 mb-5.5" />

        {/* 기존 map을 AnimatePresence로 감싸고, 각 아이템에 layout + key(높이/해시) 부여 */}
        <AnimatePresence initial={false}>
          {evmBlocks.map((block, i) => {
            const isHead = i === 0;
            const isJustBorn = isHead && justBornNumber === block.number;

            return (
              <motion.li
                key={block.number} // 고유 키 (가능하면 hash 사용)
                className="flex flex-col items-center gap-1.5"
                layout // 위치 변화(밀림) 애니메이션
                /* 오래된 카드가 빠질 때를 대비한 exit (선택) */
                exit={{ opacity: 0, scale: 0.95, y: 6, transition: { duration: 0.18 } }}
              >
                <p
                  className={cn(
                    'text-xs tracking-tight text-foreground/70 tabular-nums',
                    { 'text-ethereum': network === 'ethereum' && isHead },
                    { 'text-[var(--base)]': network === 'base' && isHead },
                    { 'font-medium': isHead },
                  )}
                >
                  {toComma(block.number)}
                </p>

                {/* 카드 본체: 새 블록이면 spawn, 아니면 util 그라디언트 업데이트 */}
                <motion.div
                  className={cn(
                    'relative flex h-[100px] max-w-[80px] min-w-[85px] list-none flex-col items-center justify-center overflow-hidden rounded-2xl shadow-md dark:border dark:shadow-none',
                    { 'outline-ethereum/50': network === 'ethereum' },
                    { 'outline-base/50': network === 'base' },
                    { 'outline-2 outline-offset-1': isHead },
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
                        }
                      : {
                          background: utilGradient(calcEvmBlockUtilization(block)),
                        }
                  }
                  transition={
                    !isJustBorn ? { duration: 0.45, ease: 'easeOut' } : undefined
                  }
                >
                  {/* <p className="text-xs text-foreground/35">
                    {block.extras.avgFeeRate < 1 ? 1 : block.extras.avgFeeRate}
                    <span className="ml-[1px] text-[11px] tracking-tighter">sat/vB</span>
                  </p> */}
                </motion.div>

                <p
                  className={cn(
                    'text-xs tracking-tight text-muted-foreground/80 tabular-nums',
                    { 'tracking-tighter': language === 'en' },
                  )}
                >
                  {getTimeAgo(new Date(block.timestamp * 1000), language, {
                    minUnit: 'second',
                  })}
                </p>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </motion.ul>
    </div>
  );
}
