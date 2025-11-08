import type { Block } from '@mempool/mempool.js/lib/interfaces/bitcoin/blocks';
import type { Tx } from '@mempool/mempool.js/lib/interfaces/bitcoin/transactions';
import { MdAccessTime } from 'react-icons/md';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { Link } from '~/components/ui/link';
import { Skeleton } from '~/components/ui/skeleton';
import { useLanguage } from '~/hooks/use-language';
import { useMobileQuery } from '~/hooks/use-media-query';
import { toBtc } from '~/lib/bitcoin/bitcoin';
import { getTimeAgo } from '~/lib/date';
import { toComma, truncateString } from '~/lib/utils';

import useBitcoinLoaderData from '../hooks/use-bitcoin-loader-data';

interface Props {
  isLoading: boolean;
  latestBlock: Block;
  txs: Tx[];
}

export default function BitcoinLatestTxs({ isLoading, latestBlock, txs }: Props) {
  const { t } = useBitcoinLoaderData();
  const [language] = useLanguage();
  const totalOutput = (tx: Tx) => tx.vout.reduce((sum, output) => sum + output.value, 0);
  const isMobile = useMobileQuery();

  return (
    <section className="rounded-xl border bg-muted/20 dark:bg-muted/30">
      <div className="flex items-center justify-between border-b px-4 py-4.5 @lg:px-6">
        <h3 className="text-base text-foreground/70">{t.explorer.latestTransactions}</h3>
        <time className="flex items-center gap-1.5 text-sm text-foreground/70">
          <MdAccessTime />
          <p className="flex items-center">
            <span>{getTimeAgo(new Date(latestBlock.timestamp * 1000), language)}</span>
            <span className="ml-1 hidden @lg:inline">
              ({new Date(latestBlock.timestamp * 1000).toLocaleString(language)})
            </span>
          </p>
        </time>
      </div>
      <BlurFadeIn>
        {isLoading ? (
          <div className="px-4 py-4.5 @lg:px-6">
            {Array.from({ length: 30 }).map((_, index) => (
              <div key={index} className="flex justify-between py-2">
                <Skeleton className="h-6 w-1/2" />
                <Skeleton className="h-6 w-20" />
              </div>
            ))}
          </div>
        ) : (
          <BlurFadeInContent key={latestBlock.height} className="px-4 py-4.5 @lg:px-6">
            {txs.slice(0, 30).map((tx) => (
              <div key={tx.txid} className="flex justify-between py-2">
                <Link to={{ pathname: `/blockchains/explorer/bitcoin/txs/${tx.txid}` }}>
                  <p className="tracking-tight break-all text-bitcoin hover:underline dark:text-bitcoin/90">
                    {truncateString(tx.txid, isMobile ? 16 : 40)}
                  </p>
                </Link>
                <p>
                  <span className="font-medium">
                    {toComma(toBtc(totalOutput(tx)), 8, 8)}
                  </span>
                  <span className="ml-0.5 text-xs text-foreground/70">BTC</span>
                </p>
              </div>
            ))}
          </BlurFadeInContent>
        )}
      </BlurFadeIn>
    </section>
  );
}
