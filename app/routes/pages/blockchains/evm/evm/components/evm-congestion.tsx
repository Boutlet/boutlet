import { Separator } from '~/components/ui/separator';
import { useLanguage } from '~/hooks/use-language';
import { toComma } from '~/lib/utils';

import { useEvmAvgBlockTime } from '../../../explorer/hooks/use-evm-avg-block-time';
import { useEvmAvgNetworkLoad } from '../../../explorer/hooks/use-evm-avg-network-load';
import { useEvmBestFee } from '../../../explorer/hooks/use-evm-best-fee';
import { formatAverageBlockTime } from '../../../explorer/utils/utils';
import type { ClientEvmBlock } from '../../../types/explorer';
import useEvmLoaderData from '../hooks/use-evm-loader-data';

interface Props {
  evmBlocks: ClientEvmBlock[];
}

export default function EvmCongestion({ evmBlocks }: Props) {
  const { t } = useEvmLoaderData();
  const [language] = useLanguage();
  const avgBlockTime = useEvmAvgBlockTime(evmBlocks, 10);
  const avgNetworkLoad = useEvmAvgNetworkLoad(evmBlocks, 10);
  const bestFee = useEvmBestFee(evmBlocks, {
    maxBlocks: 10,
  });

  return (
    <section className="flex flex-wrap justify-evenly gap-6 rounded-xl border bg-muted/20 px-6 pt-8 pb-9 @lg:justify-between @lg:px-9 @lg:pt-9.5 @lg:pb-10 dark:bg-muted/30">
      {/* 평균 블록 시간 */}
      <div className="flex min-w-[40%] flex-col items-center space-y-0.5 @lg:min-w-auto @lg:items-end">
        <p className="text-sm text-foreground/60">{t.blockchains.avgBlockTime}</p>
        <p className="text-xl font-medium tabular-nums">
          {formatAverageBlockTime(avgBlockTime, language)}
        </p>
      </div>
      {/* 네트워크 혼잡도 */}
      <div className="flex min-w-[40%] flex-col items-center space-y-0.5 @lg:min-w-auto @lg:items-end">
        <p className="text-sm text-foreground/60">{t.blockchains.networkLoad}</p>
        <p className="text-xl font-medium tabular-nums">
          {toComma(avgNetworkLoad, 0)}
          <span className="ml-0.5 text-base">%</span>
        </p>
      </div>
      <Separator orientation="vertical" className="hidden @lg:block" />
      {/* Max Fee Per Gas */}
      <div className="flex min-w-[40%] flex-col items-center space-y-0.5 @lg:min-w-auto @lg:items-end">
        <p className="text-sm text-foreground/60">{t.explorer.bestMaxFee}</p>
        <p className="text-xl font-medium tabular-nums">
          {toComma(bestFee.maxFeePerGasGwei, 4, 4)}
          <span className="ml-0.5 text-base">Gwei</span>
        </p>
      </div>
      {/* 빠른 수수료 */}
      <div className="flex min-w-[40%] flex-col items-center space-y-0.5 @lg:min-w-auto @lg:items-end">
        <p className="text-sm text-foreground/60">{t.explorer.bestPriority}</p>
        <p className="text-xl font-medium tabular-nums">
          {toComma(bestFee.priorityFeePerGasGwei, 4, 4)}
          <span className="ml-0.5 text-base">Gwei</span>
        </p>
      </div>
    </section>
  );
}
