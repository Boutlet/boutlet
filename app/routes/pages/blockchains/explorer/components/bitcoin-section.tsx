import numbro from 'numbro';
import { FaArrowRight, FaCaretDown, FaCaretUp } from 'react-icons/fa';

import { Button } from '~/components/ui/button';
import { Link } from '~/components/ui/link';
import NetworkIcon from '~/components/ui/network-icon';
import { useLanguage } from '~/hooks/use-language';
import { useMobileQuery } from '~/hooks/use-media-query';
import { getTimeAgo } from '~/lib/date';
import { cn, toComma } from '~/lib/utils';

import type {
  ClientBitcoinBlock,
  ClientBitcoinDifficulty,
  ClientBitcoinFee,
  ClientBitcoinHashrates,
  ClientBitcoinMempool,
  EstimatedNextBitcoinBlock,
} from '../../types/explorer';
import { useBitcoinAvgBlockTime } from '../hooks/use-bitcoin-avg-block-time';
import useExplorerLoaderData from '../hooks/use-explorer-loader-data';
import { formatAverageBlockTime } from '../utils/utils';
import BitcoinBlocks from './bitcoin/bitcoin-blocks';
import BlocksSkeleton from './blocks-skeleton';
import ChainInfoSkeleton from './chain-info-skeleton';

interface Props {
  isLoading: boolean;
  bitcoinBlocks: ClientBitcoinBlock[];
  bitcoinFee?: ClientBitcoinFee;
  bitcoinHashrates?: ClientBitcoinHashrates;
  bitcoinDifficulty?: ClientBitcoinDifficulty;
  bitcoinMempool?: ClientBitcoinMempool;
  estimatedNextBitcoinBlock?: EstimatedNextBitcoinBlock;
}

export default function BitcoinSection({
  isLoading,
  bitcoinBlocks,
  bitcoinFee,
  bitcoinHashrates,
  bitcoinDifficulty,
  bitcoinMempool,
  estimatedNextBitcoinBlock,
}: Props) {
  const { t } = useExplorerLoaderData();
  const [language] = useLanguage();
  const avgBlockTime = useBitcoinAvgBlockTime(bitcoinBlocks, 10);
  const isMobile = useMobileQuery();

  return (
    <section className="@container flex flex-col rounded-xl bg-muted/30 p-2 pb-4 shadow-sm dark:border dark:shadow-none">
      <div className="mb-4 flex items-center justify-between p-3 @md:px-4">
        <h2 className="flex items-center gap-1.5 text-xl font-medium">
          <NetworkIcon network="bitcoin" className="size-6 text-bitcoin" />
          {t.networks.bitcoin}
        </h2>
        <Link to={{ pathname: '/blockchains/explorer/bitcoin' }}>
          <Button variant="ghost" size="icon-sm-fit" className="text-foreground/80">
            <FaArrowRight />
          </Button>
        </Link>
      </div>
      {isLoading ? (
        <ChainInfoSkeleton className="mb-11" />
      ) : (
        <div className="mb-11 px-2 @sm:px-3 @md:px-6 @lg:px-7 @xl:px-10">
          <div className="flex justify-between gap-4">
            {/* 마지막 블록 */}
            <div className="flex flex-col items-end space-y-0.5">
              <p className="text-[11px] text-foreground/60 @sm:text-[13px]">
                {t.blockchains.latestBlock}
              </p>
              <p className="text-base font-medium tabular-nums">
                {toComma(bitcoinBlocks[0]?.height)}
              </p>
            </div>
            {/* 해시레이트 */}
            <div className="flex flex-col items-end space-y-0.5">
              <p className="text-[11px] text-foreground/60 @sm:text-[13px]">
                {t.blockchains.hashrate}
              </p>
              <div className="relative flex flex-col items-end">
                <p className="text-base font-medium tabular-nums">
                  {toComma(bitcoinHashrates.currentHashratePerZh, 3)}
                  <span className="ml-0.5 text-[13px]">ZH/s</span>
                </p>
                <div
                  className={cn('absolute top-5.5 flex items-center', {
                    'text-positive': bitcoinHashrates.hashratePerZhChangePercent24h > 0,
                    'text-negative': bitcoinHashrates.hashratePerZhChangePercent24h < 0,
                  })}
                >
                  {bitcoinHashrates.hashratePerZhChangePercent24h >= 0 ? (
                    <FaCaretUp className="size-2" />
                  ) : (
                    <FaCaretDown className="size-2" />
                  )}
                  <p className="ml-0.5 text-[10px] tabular-nums">
                    {toComma(bitcoinHashrates.hashratePerZhChangePercent24h, 2)}
                  </p>
                  <span className="text-[9px]">%</span>
                </div>
              </div>
            </div>
            {/* 난이도 */}
            <div className="flex flex-col items-end space-y-0.5">
              <p className="text-[11px] text-foreground/60 @sm:text-[13px]">
                {t.blockchains.difficulty}
              </p>
              <p className="text-base font-medium tabular-nums">
                {numbro(bitcoinDifficulty.difficulty)
                  .format({ average: true, mantissa: 2 })
                  .toUpperCase()}
              </p>
            </div>
            {/* 난이도 조정 */}
            {!isMobile && (
              <div className="flex flex-col items-end space-y-0.5">
                <p className="text-[13px] tracking-tight text-foreground/60">
                  {t.blockchains.difficultyRetarget}
                </p>
                <div className="relative flex items-baseline justify-end gap-0.5">
                  <div
                    className={cn('flex items-center', {
                      'text-positive': bitcoinDifficulty.nextEstimatedChangePercent > 0,
                      'text-negative': bitcoinDifficulty.nextEstimatedChangePercent < 0,
                    })}
                  >
                    {bitcoinDifficulty.nextEstimatedChangePercent >= 0 ? (
                      <FaCaretUp className="size-2" />
                    ) : (
                      <FaCaretDown className="size-2" />
                    )}
                    <p className="ml-0.5 text-base font-medium tabular-nums">
                      {toComma(Math.abs(bitcoinDifficulty.nextEstimatedChangePercent), 2)}
                    </p>
                    <span className="text-sm">%</span>
                  </div>
                  <p className="text-xs font-medium tracking-tight">
                    ({getTimeAgo(new Date(bitcoinDifficulty.nextEstimatedDate), language)}
                    )
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {isLoading ? (
        <ChainInfoSkeleton className="mb-8 h-[63.5px]" />
      ) : (
        <div className="mb-8 flex grow-1 justify-between gap-4 px-2 @sm:px-3 @md:px-6 @lg:px-7 @xl:px-10">
          {/* 평균 블록 시간 */}
          <div className="flex flex-col items-end space-y-0.5">
            <p className="text-[11px] tracking-tight text-foreground/60 @sm:text-[13px]">
              {t.blockchains.avgBlockTime}
            </p>
            <p className="text-base font-medium tabular-nums">
              {formatAverageBlockTime(avgBlockTime, language)}
            </p>
          </div>
          {/* 대기 트랜잭션 */}
          <div className="flex flex-col items-end space-y-0.5">
            <p className="text-[11px] tracking-tight text-foreground/60 @sm:text-[13px]">
              {isMobile ? t.blockchains.pendingTxsShort : t.blockchains.pendingTxs}
            </p>
            <p className="text-base font-medium tabular-nums">
              {toComma(bitcoinMempool.count, 0)}
            </p>
          </div>
          {/* 전송 수수료 */}
          <div className="flex flex-col items-end space-y-0.5">
            <p className="text-[11px] tracking-tight text-foreground/60 @sm:text-[13px]">
              {t.blockchains.txFee}
            </p>
            <div className="flex items-center gap-2">
              <p className="text-[11px] tracking-tight text-foreground/60 @sm:text-xs">
                {t.blockchains.best}
              </p>
              <p className="text-sm font-medium tabular-nums">
                {toComma(bitcoinFee.halfHourFee, 0)}
                <span className="ml-[1px] text-[13px]">sat/vB</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p className="text-[11px] tracking-tight text-foreground/60 @sm:text-xs">
                {t.blockchains.high}
              </p>
              <p className="text-sm font-medium tabular-nums">
                {toComma(bitcoinFee.fastestFee, 0)}
                <span className="ml-[1px] text-[13px]">sat/vB</span>
              </p>
            </div>
          </div>
        </div>
      )}
      {isLoading ? (
        <BlocksSkeleton />
      ) : (
        <BitcoinBlocks
          bitcoinBlocks={bitcoinBlocks}
          estimatedNextBitcoinBlock={estimatedNextBitcoinBlock}
        />
      )}
    </section>
  );
}
