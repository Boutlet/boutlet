import Big from 'big.js';
import { type Block, formatUnits } from 'ethers';
import { MdAccessTime } from 'react-icons/md';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import CopyCheck from '~/components/motion/icons/copy-check';
import { Button } from '~/components/ui/button';
import { QuestionTooltip } from '~/components/ui/question-tooltip';
import useClipboard from '~/hooks/use-clipboard';
import { useLanguage } from '~/hooks/use-language';
import { getTimeAgo } from '~/lib/date';
import { toComma, truncateString } from '~/lib/utils';

import useEvmBlockLoaderData from '../hooks/use-evm-block-loader-data';

interface Props {
  block: Block;
  className?: string;
}

export default function EvmBlockInfo({ block, className }: Props) {
  const { t } = useEvmBlockLoaderData();
  const [language] = useLanguage();
  const { copy, isCopied } = useClipboard(1500);
  const gasUsedPercent =
    ((Number(block?.gasUsed.toString()) ?? 0) /
      (Number(block?.gasLimit.toString()) ?? 1)) *
    100;
  const burntFees = block.baseFeePerGas
    ? Big(block.baseFeePerGas.toString()).times(block.gasUsed.toString()).toString()
    : '0';

  return (
    <BlurFadeIn>
      <BlurFadeInContent key={block.number}>
        <div className={className}>
          <h2 className="flex gap-3 text-xl font-medium">
            <span className="text-foreground/70">{t.explorer.block}</span>
            <span>{toComma(block.number)}</span>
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
                <span className="@2xl:hidden">{truncateString(block.hash, 32)}</span>
                <span className="hidden @2xl:inline">{block.hash}</span>
              </p>
              <Button variant="ghost" size="icon-xs" onClick={() => copy(block.hash)}>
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
              <p>{toComma(block.transactions.length)}</p>
            </div>
            {/* Gas Used */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.gasUsed}</QuestionTooltip>
                {t.explorer.gasUsed}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>
                <span>{toComma(block.gasUsed.toString(), 0)}</span>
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
              <p>{toComma(block.gasLimit.toString(), 0)}</p>
            </div>
            {/* Base Fee Per Gas */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.baseFeePerGas}</QuestionTooltip>
                {t.explorer.baseFeePerGas}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>
                <span>{toComma(formatUnits(block.baseFeePerGas, 'gwei'), 9)}</span>
                <span className="ml-1 text-sm text-foreground/80">Gwei</span>
              </p>
            </div>
            {/* Burnt Fees */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.burntFees}</QuestionTooltip>
                {t.explorer.burntFees}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p>
                <span>{toComma(formatUnits(burntFees, 'ether'), 18)}</span>
                <span className="ml-1 text-sm text-foreground/80">ETH</span>
              </p>
            </div>
          </div>
        </div>
      </BlurFadeInContent>
    </BlurFadeIn>
  );
}
