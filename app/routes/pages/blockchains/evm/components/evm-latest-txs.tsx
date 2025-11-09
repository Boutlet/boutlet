import { formatUnits, type TransactionResponse } from 'ethers';
import { useEffect, useState } from 'react';
import { LuRefreshCw } from 'react-icons/lu';
import { MdAccessTime } from 'react-icons/md';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Link } from '~/components/ui/link';
import { Skeleton } from '~/components/ui/skeleton';
import { useLanguage } from '~/hooks/use-language';
import { useMobileQuery } from '~/hooks/use-media-query';
import { getTimeAgo } from '~/lib/date';
import { classifyTxSync } from '~/lib/evm/evm';
import { toComma, truncateString } from '~/lib/utils';

import type { ClientEvmBlock } from '../../types/explorer';
import useEvmLoaderData from '../evm/hooks/use-evm-loader-data';

interface Props {
  network: string;
  isLoading: boolean;
  latestBlock: ClientEvmBlock;
  txs: TransactionResponse[];
  onRefresh: () => void;
}

export default function EvmLatestTxs({
  network,
  isLoading,
  latestBlock,
  txs,
  onRefresh,
}: Props) {
  const { t } = useEvmLoaderData();
  const [language] = useLanguage();
  const isMobile = useMobileQuery();
  const txClass = (tx) => {
    const kind = classifyTxSync(tx);
    const variant = () => {
      switch (kind) {
        case 'ETH_TRANSFER':
          return 'success';
        case 'NONCE_BUMP':
          return 'warning';
        case 'CONTRACT_CALL_LIKELY':
          return 'info';
        default:
          return 'outline';
      }
    };
    return <Badge variant={variant()}>{t.evmTxKinds[kind]}</Badge>;
  };

  // 타임키 (시간 리렌더링용)
  const [timeKey, setTimeKey] = useState(Date.now());
  useEffect(() => {
    const interval = setInterval(() => {
      setTimeKey(Date.now());
    }, 1_000); // 1초마다 갱신
    return () => {
      clearInterval(interval);
    };
  }, []);

  return (
    <section className="rounded-xl border bg-muted/20 dark:bg-muted/30">
      <div className="flex items-center justify-between border-b px-4 py-4.5 @lg:px-6">
        <div className="flex items-center gap-1.5">
          <h3 className="text-base text-foreground/70">
            {t.explorer.latestTransactions}
          </h3>
          <Button
            variant="ghost"
            size="icon-sm-fit"
            className="text-foreground/90"
            onClick={onRefresh}
            disabled={isLoading}
          >
            <LuRefreshCw />
          </Button>
        </div>
        <time className="flex items-center gap-1.5 text-sm text-foreground/70">
          <MdAccessTime />
          <p className="flex items-center">
            <span key={timeKey}>
              {getTimeAgo(new Date(latestBlock.timestamp * 1000), language)}
            </span>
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
          <BlurFadeInContent key={latestBlock.number} className="px-4 py-4.5 @lg:px-6">
            {txs.map((tx) => (
              <div key={tx.hash} className="flex justify-between gap-4 py-2">
                <Link
                  to={{ pathname: `/blockchains/explorer/${network}/txs/${tx.hash}` }}
                >
                  <p
                    className={`tracking-tight break-all text-${network === 'base' ? 'base-net' : network} hover:underline`}
                  >
                    {truncateString(tx.hash, isMobile ? 16 : 40)}
                  </p>
                </Link>
                <div className="flex items-center gap-2">
                  {txClass(tx)}
                  {!isMobile && (
                    <Badge variant="secondary" className="px-2 py-1">
                      <span className="font-medium">
                        {toComma(formatUnits(tx.value, 'ether'), 6, 6)}
                      </span>
                      <span className="ml-0.5">ETH</span>
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </BlurFadeInContent>
        )}
      </BlurFadeIn>
    </section>
  );
}
