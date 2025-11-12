import type { Tx } from '@mempool/mempool.js/lib/interfaces/bitcoin/transactions';
import { MdAccessTime } from 'react-icons/md';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import CopyCheck from '~/components/motion/icons/copy-check';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Link } from '~/components/ui/link';
import { QuestionTooltip } from '~/components/ui/question-tooltip';
import useClipboard from '~/hooks/use-clipboard';
import { useLanguage } from '~/hooks/use-language';
import { calcSatPerVb, calcTxVSize, toBtc } from '~/lib/bitcoin/bitcoin';
import { getTimeAgo } from '~/lib/date';
import { toComma, truncateString } from '~/lib/utils';

import useBitcoinLayoutLoaderData from '../../hooks/use-bitcoin-layout-loader-data';

interface Props {
  tx: Tx;
  className?: string;
}

export default function BitcoinTxInfo({ tx, className }: Props) {
  const { t } = useBitcoinLayoutLoaderData();
  const [language] = useLanguage();
  const { copy, isCopied } = useClipboard(1500);

  return (
    <BlurFadeIn>
      <BlurFadeInContent key={tx.txid}>
        <div className={className}>
          <h2 className="flex gap-3 text-xl font-medium">
            <span className="text-foreground/70">{t.explorer.transactionDetails}</span>
          </h2>
          <div className="my-4 grid grid-cols-1 gap-1 rounded-xl border p-5 @4xl:grid-cols-[1fr_3fr] @4xl:gap-4">
            {/* TXID */}
            <div>
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.txid}</QuestionTooltip>
                {t.explorer.txid}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <p className="tracking-tight">
                <span className="@2xl:hidden">{truncateString(tx.txid, 32)}</span>
                <span className="hidden @2xl:inline">{tx.txid}</span>
              </p>
              <Button variant="ghost" size="icon-xs" onClick={() => copy(tx.txid)}>
                <CopyCheck className="text-foreground/70" isCopied={isCopied} />
              </Button>
            </div>
            {/* Timestamp */}
            {tx.status.block_time && (
              <>
                <div className="mt-4 @4xl:mt-0">
                  <p className="flex items-center gap-1 text-foreground/70">
                    <QuestionTooltip>{t.tooltips.txTimestamp}</QuestionTooltip>
                    {t.explorer.timestamp}
                  </p>
                </div>
                <time className="flex items-center gap-1.5">
                  <MdAccessTime />
                  <p className="flex items-center">
                    <span>
                      {getTimeAgo(new Date(tx.status.block_time * 1000), language)}
                    </span>
                    <span className="ml-1.5">
                      ({new Date(tx.status.block_time * 1000).toLocaleString(language)})
                    </span>
                  </p>
                </time>
              </>
            )}
            {/* Block */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.txBlockHeight}</QuestionTooltip>
                {t.explorer.block}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {tx.status.block_height && (
                <Link
                  to={{
                    pathname: `/blockchains/explorer/bitcoin/blocks/${tx.status.block_height}`,
                  }}
                >
                  <p className="text-bitcoin hover:underline dark:text-bitcoin/90">
                    {tx.status.block_height}
                  </p>
                </Link>
              )}
              {tx.status.confirmed ? (
                <Badge variant="success">{t.explorer.confirmed}</Badge>
              ) : (
                <Badge variant="warning">{t.explorer.unconfirmed}</Badge>
              )}
            </div>
            {/* Weight */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.txWeight}</QuestionTooltip>
                {t.explorer.txWeight}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>
                <span>{toComma(tx.weight)}</span>
                <span className="ml-1 text-sm text-foreground/80">WU</span>
              </p>
            </div>
            {/* Size */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.txSize}</QuestionTooltip>
                {t.explorer.txSize}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>
                <span>{toComma(tx.size)}</span>
                <span className="ml-1 text-sm text-foreground/80">bytes</span>
              </p>
            </div>
            {/* vSize */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.txUsage}</QuestionTooltip>
                {t.explorer.usage}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>
                <span>{toComma(calcTxVSize(tx), 2)}</span>
                <span className="ml-1 text-sm text-foreground/80">vB</span>
              </p>
            </div>
            {/* Fee */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.powTxFee}</QuestionTooltip>
                {t.explorer.fee}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>
                <span>{toComma(toBtc(tx.fee), 8)}</span>
                <span className="ml-1 text-sm text-foreground/80">BTC</span>
              </p>
            </div>
            {/* Fee Rate */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.txFeeRate}</QuestionTooltip>
                {t.explorer.feeRate}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>
                <span>{toComma(calcSatPerVb(tx.fee, tx.weight), 1)}</span>
                <span className="ml-1 text-sm text-foreground/80">sat/vB</span>
              </p>
            </div>
          </div>
        </div>
      </BlurFadeInContent>
    </BlurFadeIn>
  );
}
