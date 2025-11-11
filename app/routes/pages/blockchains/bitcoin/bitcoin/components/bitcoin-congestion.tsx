import { Separator } from '~/components/ui/separator';
import { useLanguage } from '~/hooks/use-language';
import { useMobileQuery } from '~/hooks/use-media-query';
import { toComma } from '~/lib/utils';

import { useBitcoinAvgBlockTime } from '../../../explorer/hooks/use-bitcoin-avg-block-time';
import { formatAverageBlockTime } from '../../../explorer/utils/utils';
import type {
  ClientBitcoinBlock,
  ClientBitcoinFee,
  ClientBitcoinMempool,
} from '../../../types/explorer';
import useBitcoinLoaderData from '../hooks/use-bitcoin-loader-data';

interface Props {
  bitcoinBlocks: ClientBitcoinBlock[];
  bitcoinFee?: ClientBitcoinFee;
  bitcoinMempool?: ClientBitcoinMempool;
}

export default function BitcoinCongestion({
  bitcoinBlocks,
  bitcoinFee,
  bitcoinMempool,
}: Props) {
  const { t } = useBitcoinLoaderData();
  const [language] = useLanguage();
  const avgBlockTime = useBitcoinAvgBlockTime(bitcoinBlocks, 10);
  const isMobile = useMobileQuery();

  return (
    <section className="flex flex-wrap justify-around gap-6 rounded-xl border bg-muted/20 px-6 pt-8 pb-9 @lg:justify-between @lg:px-9 @lg:pt-9.5 @lg:pb-10 dark:bg-muted/30">
      {/* 평균 블록 시간 */}
      <div className="flex min-w-[40%] flex-col items-center space-y-0.5 @lg:min-w-auto @lg:items-end">
        <p className="text-sm text-foreground/60">{t.blockchains.avgBlockTime}</p>
        <p className="text-xl font-medium tabular-nums">
          {formatAverageBlockTime(avgBlockTime, language)}
        </p>
      </div>
      {/* 대기 트랜잭션 */}
      <div className="flex min-w-[40%] flex-col items-center space-y-0.5 @lg:min-w-auto @lg:items-end">
        <p className="text-sm text-foreground/60">{t.blockchains.pendingTxs}</p>
        <p className="text-xl font-medium tabular-nums">
          {toComma(bitcoinMempool.count, 0)}
        </p>
      </div>
      {!isMobile && <Separator orientation="vertical" />}
      {/* 최적 수수료 */}
      <div className="flex min-w-[40%] flex-col items-center space-y-0.5 @lg:min-w-auto @lg:items-end">
        <p className="text-sm text-foreground/60">{t.explorer.bestFee}</p>
        <p className="text-xl font-medium tabular-nums">
          {toComma(bitcoinFee.halfHourFee, 0)}
          <span className="ml-0.5 text-base">sat/vB</span>
        </p>
      </div>
      {/* 빠른 수수료 */}
      <div className="flex min-w-[40%] flex-col items-center space-y-0.5 @lg:min-w-auto @lg:items-end">
        <p className="text-sm text-foreground/60">{t.explorer.fastFee}</p>
        <p className="text-xl font-medium tabular-nums">
          {toComma(bitcoinFee.fastestFee, 0)}
          <span className="ml-0.5 text-base">sat/vB</span>
        </p>
      </div>
    </section>
  );
}
