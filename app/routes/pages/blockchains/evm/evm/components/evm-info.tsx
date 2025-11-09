import { formatUnits } from 'ethers';
import { AnimateNumber } from 'motion-plus/react';

import { Separator } from '~/components/ui/separator';
import { toComma } from '~/lib/utils';

import { useEvmTps } from '../../../explorer/hooks/use-evm-tps';
import type { ClientEthereumApr, ClientEvmBlock } from '../../../types/explorer';
import useEvmLoaderData from '../hooks/use-evm-loader-data';

interface Props {
  evmBlocks: ClientEvmBlock[];
  stakingApr?: ClientEthereumApr;
}

export default function EvmInfo({ evmBlocks, stakingApr }: Props) {
  const { t } = useEvmLoaderData();
  const tps = useEvmTps(evmBlocks);

  return (
    <section className="flex flex-wrap justify-between gap-6 rounded-xl border bg-muted/20 px-9 pt-9.5 pb-10 dark:bg-muted/30">
      {/* 마지막 블록 */}
      <div className="flex flex-col items-end space-y-0.5">
        <p className="text-sm text-foreground/60">{t.blockchains.latestBlock}</p>
        <p className="text-3xl font-medium tabular-nums">
          <AnimateNumber>{evmBlocks[0]?.number}</AnimateNumber>
        </p>
      </div>
      <Separator orientation="vertical" />
      {/* APR */}
      {stakingApr && (
        <div className="flex flex-col items-end space-y-0.5">
          <p className="text-sm text-foreground/60">{t.blockchains.stakingApr}</p>
          <p className="text-xl font-medium tabular-nums">
            {toComma(stakingApr.apr, 2)}
            <span className="ml-0.5 text-base">%</span>
          </p>
        </div>
      )}
      {/* TPS */}
      <div className="flex flex-col items-end space-y-0.5">
        <p className="text-sm text-foreground/60">{t.blockchains.tps}</p>
        <p className="text-xl font-medium tabular-nums">{toComma(tps, 0)}</p>
      </div>
      {/* Base Fee Per Gas */}
      <div className="flex flex-col items-end space-y-0.5">
        <p className="text-sm text-foreground/60">{t.blockchains.baseFee}</p>
        <p className="text-xl font-medium tabular-nums">
          {toComma(formatUnits(evmBlocks[0].baseFeePerGas, 'gwei'), 4)}
          <span className="ml-0.5 text-base">Gwei</span>
        </p>
      </div>
    </section>
  );
}
