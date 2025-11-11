import { AnimateNumber } from 'motion-plus/react';
import numbro from 'numbro';
import { FaCaretDown, FaCaretUp } from 'react-icons/fa';

import { Separator } from '~/components/ui/separator';
import { useLanguage } from '~/hooks/use-language';
import { getTimeAgo } from '~/lib/date';
import { cn, toComma } from '~/lib/utils';

import type {
  ClientBitcoinBlock,
  ClientBitcoinDifficulty,
  ClientBitcoinHashrates,
} from '../../../types/explorer';
import useBitcoinLoaderData from '../hooks/use-bitcoin-loader-data';

interface Props {
  bitcoinBlocks: ClientBitcoinBlock[];
  bitcoinHashrates?: ClientBitcoinHashrates;
  bitcoinDifficulty?: ClientBitcoinDifficulty;
}

export default function BitcoinInfo({
  bitcoinBlocks,
  bitcoinHashrates,
  bitcoinDifficulty,
}: Props) {
  const { t } = useBitcoinLoaderData();
  const [language] = useLanguage();

  return (
    <section className="flex flex-wrap justify-around gap-6 rounded-xl border bg-muted/20 px-6 pt-8 pb-9 @lg:justify-between @lg:px-9 @lg:pt-9.5 @lg:pb-10 dark:bg-muted/30">
      {/* 마지막 블록 */}
      <div className="flex min-w-full flex-col items-center space-y-0.5 @lg:min-w-auto @lg:items-end">
        <p className="text-sm text-foreground/60">{t.blockchains.latestBlock}</p>
        <p className="text-3xl font-medium tabular-nums">
          <AnimateNumber>{bitcoinBlocks[0]?.height}</AnimateNumber>
        </p>
      </div>
      <Separator orientation="vertical" className="hidden @lg:block" />
      {/* 해시레이트 */}
      <div className="flex flex-col items-center space-y-0.5 @lg:items-end">
        <p className="text-sm text-foreground/60">{t.blockchains.hashrate}</p>
        <div className="relative flex flex-col items-end">
          <p className="text-xl font-medium tabular-nums">
            {toComma(bitcoinHashrates.currentHashratePerZh, 3)}
            <span className="ml-0.5 text-base">ZH/s</span>
          </p>
          <div
            className={cn('absolute top-6 flex items-center @lg:top-7', {
              'text-positive': bitcoinHashrates.hashratePerZhChangePercent24h > 0,
              'text-negative': bitcoinHashrates.hashratePerZhChangePercent24h < 0,
            })}
          >
            {bitcoinHashrates.hashratePerZhChangePercent24h >= 0 ? (
              <FaCaretUp className="size-2" />
            ) : (
              <FaCaretDown className="size-2" />
            )}
            <p className="ml-0.5 text-[11px] tabular-nums">
              {toComma(bitcoinHashrates.hashratePerZhChangePercent24h, 2)}
            </p>
            <span className="text-[10px]">%</span>
          </div>
        </div>
      </div>
      {/* 난이도 */}
      <div className="flex flex-col items-center space-y-0.5 @lg:items-end">
        <p className="text-sm text-foreground/60">{t.blockchains.difficulty}</p>
        <p className="text-xl font-medium tabular-nums">
          {numbro(bitcoinDifficulty.difficulty)
            .format({ average: true, mantissa: 2 })
            .toUpperCase()}
        </p>
      </div>
      {/* 난이도 조정 */}
      <div className="flex flex-col items-center space-y-0.5 @lg:items-end">
        <p className="text-sm text-foreground/60">{t.blockchains.difficultyRetarget}</p>
        <div className="relative flex items-center justify-end gap-1.5">
          <div
            className={cn('flex items-center', {
              'text-positive': bitcoinDifficulty.nextEstimatedChangePercent > 0,
              'text-negative': bitcoinDifficulty.nextEstimatedChangePercent < 0,
            })}
          >
            {bitcoinDifficulty.nextEstimatedChangePercent >= 0 ? (
              <FaCaretUp className="size-4" />
            ) : (
              <FaCaretDown className="size-4" />
            )}
            <p className="ml-0.5 text-xl font-medium tabular-nums">
              {toComma(bitcoinDifficulty.nextEstimatedChangePercent, 2)}
            </p>
            <span className="text-sm">%</span>
          </div>
          <p className="text-sm font-medium tracking-tight @lg:text-lg">
            ({getTimeAgo(new Date(bitcoinDifficulty.nextEstimatedDate), language)})
          </p>
        </div>
      </div>
    </section>
  );
}
