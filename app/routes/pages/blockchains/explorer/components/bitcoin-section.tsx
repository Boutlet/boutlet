import numbro from 'numbro';
import { FaCaretDown, FaCaretUp } from 'react-icons/fa';

import NetworkIcon from '~/components/ui/network-icon';
import { cn, toComma } from '~/lib/utils';

import type {
  ClientBitcoinBlock,
  ClientBitcoinDifficulty,
  ClientBitcoinFee,
  ClientBitcoinHashrates,
  EstimatedNextBitcoinBlock,
} from '../../types/explorer';
import useExplorerLoaderData from '../hooks/use-explorer-loader-data';
import BitcoinBlocks from './bitcoin/bitcoin-blocks';
import BlocksSkeleton from './blocks-skeleton';
import ChainInfoSkeleton from './chain-info-skeleton';

interface Props {
  isLoading: boolean;
  bitcoinBlocks: ClientBitcoinBlock[];
  bitcoinFee?: ClientBitcoinFee;
  bitcoinHashrates?: ClientBitcoinHashrates;
  bitcoinDifficulty?: ClientBitcoinDifficulty;
  estimatedNextBitcoinBlock?: EstimatedNextBitcoinBlock;
}

export default function BitcoinSection({
  isLoading,
  bitcoinBlocks,
  // bitcoinFee,
  bitcoinHashrates,
  bitcoinDifficulty,
  estimatedNextBitcoinBlock,
}: Props) {
  const { t } = useExplorerLoaderData();

  return (
    <section className="@container rounded-xl bg-muted/30 p-2 pb-4 shadow-sm dark:border dark:shadow-none">
      <div className="mb-4 p-3 @md:px-4">
        <h2 className="flex items-center gap-1.5 text-xl font-medium">
          <NetworkIcon network="bitcoin" className="size-6 text-bitcoin" />
          {t.networks.bitcoin}
        </h2>
      </div>
      {isLoading ? (
        <ChainInfoSkeleton />
      ) : (
        <div className="mb-8 px-4 @md:px-7 @lg:px-10">
          <div className="flex justify-between gap-4">
            {/* 마지막 블록 */}
            <div className="flex flex-col items-end space-y-0.5">
              <p className="text-[13px] text-foreground/60">
                {t.blockchains.latestBlock}
              </p>
              <p className="text-base font-medium tabular-nums">
                {toComma(bitcoinBlocks[0]?.height)}
              </p>
            </div>
            {/* 해시레이트 */}
            <div className="flex flex-col items-end space-y-0.5">
              <p className="text-[13px] text-foreground/60">{t.blockchains.hashrate}</p>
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
              <p className="text-[13px] text-foreground/60">{t.blockchains.difficulty}</p>
              <div className="relative flex flex-col items-end">
                <p className="text-base font-medium tabular-nums">
                  {numbro(bitcoinDifficulty[0].difficulty)
                    .format({ average: true, mantissa: 2 })
                    .toUpperCase()}
                </p>
                <div
                  className={cn('absolute top-5.5 flex items-center', {
                    'text-positive': bitcoinDifficulty[0].changePercent > 0,
                    'text-negative': bitcoinDifficulty[0].changePercent < 0,
                  })}
                >
                  {bitcoinDifficulty[0].changePercent >= 0 ? (
                    <FaCaretUp className="size-2" />
                  ) : (
                    <FaCaretDown className="size-2" />
                  )}
                  <p className="ml-0.5 text-[10px] tabular-nums">
                    {toComma(bitcoinDifficulty[0].changePercent, 2)}
                  </p>
                  <span className="text-[9px]">%</span>
                </div>
              </div>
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
