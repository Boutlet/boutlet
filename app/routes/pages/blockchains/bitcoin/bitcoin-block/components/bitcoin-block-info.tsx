import type { Block } from '@mempool/mempool.js/lib/interfaces/bitcoin/blocks';
import { MdAccessTime } from 'react-icons/md';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import CopyCheck from '~/components/motion/icons/copy-check';
import { Button } from '~/components/ui/button';
import { QuestionTooltip } from '~/components/ui/question-tooltip';
import useClipboard from '~/hooks/use-clipboard';
import { useLanguage } from '~/hooks/use-language';
import { calcBlockUtilization, toBtc } from '~/lib/bitcoin/bitcoin';
import { getTimeAgo } from '~/lib/date';
import { toComma, truncateString } from '~/lib/utils';

import useBitcoinLayoutLoaderData from '../../hooks/use-bitcoin-layout-loader-data';

interface Props {
  block: Block;
  className?: string;
}

export default function BitcoinBlockInfo({ block, className }: Props) {
  const { t } = useBitcoinLayoutLoaderData();
  const [language] = useLanguage();
  const { copy, isCopied } = useClipboard(1500);
  const weight = calcBlockUtilization(block);
  const sizeMb = block.size / (1024 * 1024);

  return (
    <BlurFadeIn>
      <BlurFadeInContent key={block.height}>
        <div className={className}>
          <h2 className="flex gap-3 text-xl font-medium">
            <span className="text-foreground/70">{t.explorer.block}</span>
            <span>{toComma(block.height)}</span>
          </h2>
          <div className="my-4 grid grid-cols-1 gap-1 rounded-xl border p-5 @4xl:grid-cols-[1fr_3fr] @4xl:gap-4">
            {/* Hash */}
            <div>
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.hash}</QuestionTooltip>
                {t.explorer.hash}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <p className="tracking-tight">
                <span className="@2xl:hidden">{truncateString(block.id, 32)}</span>
                <span className="hidden @2xl:inline">{block.id}</span>
              </p>
              <Button variant="ghost" size="icon-xs" onClick={() => copy(block.id)}>
                <CopyCheck className="text-foreground/70" isCopied={isCopied} />
              </Button>
            </div>
            {/* Timestamp */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.timestamp}</QuestionTooltip>
                {t.explorer.timestamp}
              </p>
            </div>
            <time className="flex items-center gap-1.5">
              <MdAccessTime />
              <p className="flex items-center">
                <span>{getTimeAgo(new Date(block.timestamp * 1000), language)}</span>
                <span className="ml-1.5">
                  ({new Date(block.timestamp * 1000).toLocaleString(language)})
                </span>
              </p>
            </time>
            {/* Transactions Count */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.transactionCount}</QuestionTooltip>
                {t.explorer.transactions}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>{toComma(block.tx_count)}</p>
            </div>
            {/* Block Size */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.blockSize}</QuestionTooltip>
                {t.explorer.size}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>
                <span>{toComma(sizeMb, 4)}</span>
                <span className="ml-1 text-sm text-foreground/80">MB</span>
              </p>
            </div>
            {/* Block Weight */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.blockWeight}</QuestionTooltip>
                {t.explorer.weight}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>
                <span>{toComma(block.weight)}</span>
                <span className="ml-1 text-sm text-foreground/80">WU</span>
              </p>
            </div>
            {/* Block Usage */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.blockUsage}</QuestionTooltip>
                {t.explorer.usage}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>
                <span>{toComma(weight.vSize)}</span>
                <span className="ml-1 text-sm text-foreground/80">vB</span>
                <span className="ml-2">({toComma(weight.utilization, 2)}%)</span>
              </p>
            </div>
            {/* Avg Fee */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.avgFeeRate}</QuestionTooltip>
                {t.explorer.avgFeeRate}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>
                <span>
                  {toComma(block.extras.avgFeeRate < 1 ? 1 : block.extras.avgFeeRate)}
                </span>
                <span className="ml-1 text-sm text-foreground/80">sat/vB</span>
              </p>
            </div>
            {/* Total Fee */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.powTotalFee}</QuestionTooltip>
                {t.explorer.totalFee}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>
                <span>{toComma(toBtc(block.extras.totalFees), 8)}</span>
                <span className="ml-1 text-sm text-foreground/80">BTC</span>
              </p>
            </div>
            {/* Reward */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.blockRewards}</QuestionTooltip>
                {t.explorer.rewards}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>
                <span>{toComma(toBtc(block.extras.reward), 8)}</span>
                <span className="ml-1 text-sm text-foreground/80">BTC</span>
              </p>
            </div>
          </div>
        </div>
      </BlurFadeInContent>
    </BlurFadeIn>
  );
}
