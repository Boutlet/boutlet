import Big from 'big.js';
import {
  Block,
  formatUnits,
  type TransactionReceipt,
  type TransactionResponse,
} from 'ethers';
import { useEffect } from 'react';
import { MdAccessTime } from 'react-icons/md';

import { Currency, Language } from '~/common/config';
import type { Network } from '~/common/network';
import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import CopyCheck from '~/components/motion/icons/copy-check';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Link } from '~/components/ui/link';
import { QuestionTooltip } from '~/components/ui/question-tooltip';
import { Skeleton } from '~/components/ui/skeleton';
import useCalcFiat from '~/hooks/use-calc-fiat';
import useClipboard from '~/hooks/use-clipboard';
import { useCurrency } from '~/hooks/use-currency';
import { useLanguage } from '~/hooks/use-language';
import { getTimeAgo } from '~/lib/date';
import { toComma, truncateString } from '~/lib/utils';

import useEvmTxLoaderData from '../hooks/use-evm-tx-loader-data';

interface Props {
  network: Network;
  tx: TransactionResponse;
  receipt: TransactionReceipt;
  block?: Block;
  className?: string;
}

export default function EvmTxInfo({ network, tx, receipt, block, className }: Props) {
  const { t } = useEvmTxLoaderData();
  const [language] = useLanguage();
  const [currency] = useCurrency();
  const { copy, isCopied } = useClipboard(1500);
  const gasUsedPercent =
    ((Number(receipt.gasUsed.toString()) ?? 0) / (Number(tx.gasLimit.toString()) ?? 1)) *
    100;
  const txFee = formatUnits(receipt.fee, 'ether');
  const burntFees = formatUnits(
    block?.baseFeePerGas
      ? Big(block.baseFeePerGas.toString()).times(receipt.gasUsed.toString()).toString()
      : '0',
    'ether',
  );

  const calcFiat = useCalcFiat();

  // ? 디버그
  useEffect(() => {
    // console.log('block', block);
  }, [block]);

  return (
    <BlurFadeIn>
      <BlurFadeInContent key={tx.hash}>
        <div className={className}>
          <h2 className="flex gap-3 text-xl font-medium">
            <span className="text-foreground/70">{t.explorer.transactionDetails}</span>
          </h2>
          <div className="my-4 grid grid-cols-1 gap-1 rounded-xl border p-5 @4xl:grid-cols-[1fr_3fr] @4xl:gap-4">
            {/* TX Hash */}
            <div>
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.txHash}</QuestionTooltip>
                {t.explorer.hash}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <p className="tracking-tight">
                <span className="@2xl:hidden">{truncateString(tx.hash, 32)}</span>
                <span className="hidden @2xl:inline">{tx.hash}</span>
              </p>
              <Button variant="ghost" size="icon-xs" onClick={() => copy(tx.hash)}>
                <CopyCheck className="text-foreground/70" isCopied={isCopied} />
              </Button>
            </div>
            {/* Timestamp */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.txTimestamp}</QuestionTooltip>
                {t.explorer.timestamp}
              </p>
            </div>
            {block ? (
              <time className="flex items-center gap-1.5">
                <MdAccessTime />
                <p className="flex items-center">
                  <span>{getTimeAgo(new Date(block.timestamp * 1000), language)}</span>
                  <span className="ml-1.5">
                    ({new Date(block.timestamp * 1000).toLocaleString(language)})
                  </span>
                </p>
              </time>
            ) : (
              <Skeleton className="h-5 w-32" />
            )}
            {/* Block */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.txBlockNumber}</QuestionTooltip>
                {t.explorer.block}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {receipt.status === 1 && (
                <Link
                  to={{
                    pathname: `/blockchains/explorer/${network}/blocks/${receipt.blockNumber}`,
                  }}
                >
                  <p
                    className={`text-${network === 'base' ? 'base-net' : network} hover:underline`}
                  >
                    {receipt.blockNumber}
                  </p>
                </Link>
              )}
              {receipt.status === 1 ? (
                <Badge variant="success">{t.explorer.confirmed}</Badge>
              ) : (
                <Badge variant="warning">{t.explorer.unconfirmed}</Badge>
              )}
            </div>
            {/* Gas Usage */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.gasUsed}</QuestionTooltip>
                {t.explorer.gasUsed}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>
                <span>{toComma(receipt.gasUsed.toString(), 0)}</span>
                <span className="ml-1 text-sm text-foreground/80">
                  ({toComma(gasUsedPercent, 2)}%)
                </span>
              </p>
            </div>
            {/* Gas Limit */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.gasLimit}</QuestionTooltip>
                {t.explorer.gasLimit}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>{toComma(tx.gasLimit.toString(), 0)}</p>
            </div>
            {/* Gas Price */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>
                  <p className="mb-1">{t.tooltips.gasPriceTitle}</p>
                  <ul className="list-disc space-y-0.5 pl-3">
                    <li>{t.tooltips.baseFee}</li>
                    <li>{t.tooltips.maxFee}</li>
                    <li>{t.tooltips.priorityFee}</li>
                  </ul>
                </QuestionTooltip>
                {t.explorer.gasPrice}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex flex-wrap gap-2">
                {block ? (
                  <Badge variant="outline">
                    <span>{t.explorer.baseFeeShort}:</span>
                    <span>{toComma(formatUnits(block.baseFeePerGas, 'gwei'), 9)}</span>
                    <span>Gwei</span>
                  </Badge>
                ) : (
                  <Skeleton className="h-5 w-34" />
                )}
                {tx.maxFeePerGas && (
                  <Badge variant="outline">
                    <span>{t.explorer.maxFeeShort}:</span>
                    <span>{toComma(formatUnits(tx.maxFeePerGas, 'gwei'), 9)}</span>
                    <span>Gwei</span>
                  </Badge>
                )}
                {tx.maxPriorityFeePerGas && (
                  <Badge variant="outline">
                    <span>{t.explorer.maxPriorityShort}:</span>
                    <span>
                      {toComma(formatUnits(tx.maxPriorityFeePerGas, 'gwei'), 9)}
                    </span>
                    <span>Gwei</span>
                  </Badge>
                )}
              </div>
            </div>
            {/* TX Fee */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.evmTxFee}</QuestionTooltip>
                {t.explorer.txFee}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-baseline gap-1.5">
                <p>
                  <span>{toComma(txFee, 18, 18)}</span>
                  <span className="ml-1 text-sm text-foreground/80">ETH</span>
                </p>
                <p className="text-sm text-foreground/80">
                  (
                  {currency === Currency.USD && <span className="mr-0.5 text-xs">$</span>}
                  {currency === Currency.KRW && language !== Language.KO && (
                    <span className="mr-0.5 text-xs">₩</span>
                  )}
                  {currency === Currency.JPY && <span className="mr-0.5 text-xs">¥</span>}
                  <span>
                    {toComma(
                      calcFiat(Number(txFee), currency, 'ETH'),
                      currency === Currency.KRW ? 0 : 4,
                    )}
                  </span>
                  {currency === Currency.KRW && language === Language.KO && (
                    <span className="ml-0.5 text-xs">원</span>
                  )}
                  )
                </p>
              </div>
            </div>
            {/* Burnt Fees */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.burntFees}</QuestionTooltip>
                {t.explorer.burntFees}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-baseline gap-1.5">
                <p>
                  <span>{toComma(burntFees, 18, 18)}</span>
                  <span className="ml-1 text-sm text-foreground/80">ETH</span>
                </p>
                <p className="text-sm text-foreground/80">
                  (
                  {currency === Currency.USD && <span className="mr-0.5 text-xs">$</span>}
                  {currency === Currency.KRW && language !== Language.KO && (
                    <span className="mr-0.5 text-xs">₩</span>
                  )}
                  {currency === Currency.JPY && <span className="mr-0.5 text-xs">¥</span>}
                  <span>
                    {toComma(
                      calcFiat(Number(burntFees), currency, 'ETH'),
                      currency === Currency.KRW ? 0 : 4,
                    )}
                  </span>
                  {currency === Currency.KRW && language === Language.KO && (
                    <span className="ml-0.5 text-xs">원</span>
                  )}
                  )
                </p>
              </div>
            </div>
          </div>
        </div>
      </BlurFadeInContent>
    </BlurFadeIn>
  );
}
