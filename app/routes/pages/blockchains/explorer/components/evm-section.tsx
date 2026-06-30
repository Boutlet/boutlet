import { formatUnits } from 'ethers';
import { useMemo } from 'react';
import { FaArrowRight } from 'react-icons/fa';

import { Network } from '~/common/network';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import Link from '~/components/ui/link';
import NetworkIcon from '~/components/ui/network-icon';
import { useLanguage } from '~/hooks/use-language';
import { useMobileQuery } from '~/hooks/use-media-query';
import { cn, toComma } from '~/lib/utils';

import type { ClientEthereumApr, ClientEvmBlock } from '../../types/explorer';
import { useEvmAvgBlockTime } from '../hooks/use-evm-avg-block-time';
import { useEvmAvgNetworkLoad } from '../hooks/use-evm-avg-network-load';
import { useEvmBestFee } from '../hooks/use-evm-best-fee';
import { useEvmTps } from '../hooks/use-evm-tps';
import useExplorerLoaderData from '../hooks/use-explorer-loader-data';
import { formatAverageBlockTime } from '../utils/utils';
import BlocksSkeleton from './blocks-skeleton';
import ChainInfoSkeleton from './chain-info-skeleton';
import EvmBlocks from './evm/evm-blocks';

interface Props {
  isLoading: boolean;
  network: Network;
  evmBlocks: ClientEvmBlock[];
  stakingApr?: ClientEthereumApr;
}

export default function EvmSection({ isLoading, network, evmBlocks, stakingApr }: Props) {
  const { t } = useExplorerLoaderData();
  const [language] = useLanguage();
  const tps = useEvmTps(evmBlocks);
  const avgBlockTime = useEvmAvgBlockTime(evmBlocks, 10);
  const avgNetworkLoad = useEvmAvgNetworkLoad(evmBlocks, 10);
  const bestFee = useEvmBestFee(evmBlocks as any, {
    maxBlocks: 10,
  });
  const isMobile = useMobileQuery();

  const networkColor = useMemo(() => {
    switch (network) {
      case Network.ETHEREUM:
        return 'text-ethereum';
      case Network.BASE:
        return 'text-base-net';
      case Network.GIWA_SEPOLIA:
        return 'text-giwa';
      default:
        return 'text-foreground';
    }
  }, [network]);

  return (
    <section className="@container flex flex-col rounded-xl bg-muted/30 p-2 pb-4 shadow-sm dark:border dark:shadow-none">
      <div className="mb-4 flex items-center justify-between p-3 @md:px-4">
        <h2 className="flex items-center gap-1.5 text-xl font-medium">
          <NetworkIcon
            network={network}
            className={cn('size-6', networkColor, {
              'p-0.5': network === Network.GIWA_SEPOLIA,
            })}
          />
          {t.networks[network]}
          {network === Network.GIWA_SEPOLIA && <Badge variant="outline">Testnet</Badge>}
        </h2>
        <Link to={{ pathname: `/blockchains/explorer/${network}` }}>
          <Button variant="ghost" size="icon-sm-fit" className="text-foreground/80">
            <FaArrowRight />
          </Button>
        </Link>
      </div>
      {isLoading ? (
        <ChainInfoSkeleton className="mb-11" />
      ) : (
        <div className="mb-11 grow-1 px-2 @sm:px-3 @md:px-6 @lg:px-7 @xl:px-10">
          <div className="flex justify-between gap-4">
            {/* 마지막 블록 */}
            <div className="flex flex-col items-end space-y-0.5">
              <p className="text-[11px] text-foreground/60 @sm:text-[13px]">
                {t.blockchains.latestBlock}
              </p>
              <p className="font-medium tabular-nums">{toComma(evmBlocks[0]?.number)}</p>
            </div>
            {/* APR */}
            {!isMobile && stakingApr && (
              <div className="flex flex-col items-end space-y-0.5">
                <p className="text-[11px] text-foreground/60 @sm:text-[13px]">
                  {t.blockchains.stakingApr}
                </p>
                <p className="font-medium tabular-nums">
                  {toComma(stakingApr.apr, 2)}
                  <span className="ml-0.5 text-[15px]">%</span>
                </p>
              </div>
            )}
            {/* TPS */}
            <div className="flex flex-col items-end space-y-0.5">
              <p className="text-[11px] text-foreground/60 @sm:text-[13px]">
                {t.blockchains.tps}
              </p>
              <p className="font-medium tabular-nums">{toComma(tps, 0)}</p>
            </div>
            {/* Base Fee Per Gas */}
            <div className="flex flex-col items-end space-y-0.5">
              <p className="text-[11px] text-foreground/60 @sm:text-[13px]">
                {t.blockchains.baseFee}
              </p>
              <div className="flex items-baseline">
                <p className="font-medium tabular-nums">
                  {toComma(formatUnits((evmBlocks[0] as any).baseFeePerGas, 'gwei'), 4)}
                </p>
                <span className="ml-0.5 text-[15px]">Gwei</span>
              </div>
            </div>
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
          {/* 네트워크 혼잡도 */}
          <div className="flex flex-col items-end space-y-0.5">
            <p className="text-[11px] tracking-tight text-foreground/60 @sm:text-[13px]">
              {t.blockchains.networkLoad}
            </p>
            <p className="text-base font-medium tabular-nums">
              {toComma(avgNetworkLoad, 0)}
              <span className="ml-0.5 text-[15px]">%</span>
            </p>
          </div>
          {/* 전송 수수료 */}
          <div className="flex flex-col items-end space-y-0.5">
            <p className="text-[11px] tracking-tight text-foreground/60 @sm:text-[13px]">
              {t.blockchains.bestGas}
            </p>
            <div className="flex items-center gap-2">
              <p className="text-[11px] tracking-tight text-foreground/60 @sm:text-xs">
                {t.blockchains.maxFee}
              </p>
              <p className="text-sm font-medium tabular-nums">
                {toComma(bestFee.maxFeePerGasGwei, 4, 4)}
                <span className="ml-[1px] text-[13px]">Gwei</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p className="text-[11px] tracking-tight text-foreground/60 @sm:text-xs">
                {t.blockchains.priority}
              </p>
              <p className="text-sm font-medium tabular-nums">
                {toComma(bestFee.priorityFeePerGasGwei, 4, 4)}
                <span className="ml-[1px] text-[13px]">Gwei</span>
              </p>
            </div>
          </div>
        </div>
      )}
      {isLoading ? (
        <BlocksSkeleton />
      ) : (
        <EvmBlocks network={network} evmBlocks={evmBlocks} />
      )}
    </section>
  );
}
