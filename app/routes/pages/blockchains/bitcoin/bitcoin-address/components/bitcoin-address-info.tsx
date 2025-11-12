import type { Address } from '@mempool/mempool.js/lib/interfaces/bitcoin/addresses';
import { useMemo } from 'react';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import CopyCheck from '~/components/motion/icons/copy-check';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { QuestionTooltip } from '~/components/ui/question-tooltip';
import useClipboard from '~/hooks/use-clipboard';
import { detectBitcoinAddress, toBtc } from '~/lib/bitcoin/bitcoin';
import { toComma, truncateString } from '~/lib/utils';

import useBitcoinLayoutLoaderData from '../../hooks/use-bitcoin-layout-loader-data';

interface Props {
  addressInfo: Address;
  balanceSats: number;
  className?: string;
}

export default function BitcoinAddressInfo({
  addressInfo,
  balanceSats,
  className,
}: Props) {
  const { t } = useBitcoinLayoutLoaderData();
  const { copy, isCopied } = useClipboard(1500);
  const addressTypeInfo = useMemo(() => {
    return detectBitcoinAddress(addressInfo.address);
  }, [addressInfo.address]);

  return (
    <BlurFadeIn>
      <BlurFadeInContent key={addressInfo.address}>
        <div className={className}>
          <h2 className="flex gap-3 text-xl font-medium">
            <span className="text-foreground/70">{t.explorer.addressDetails}</span>
          </h2>
          <div className="my-4 grid grid-cols-1 gap-1 rounded-xl border p-5 @4xl:grid-cols-[1fr_3fr] @4xl:gap-4">
            {/* Address */}
            <div>
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.address}</QuestionTooltip>
                {t.explorer.address}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <p className="tracking-tight">
                <span className="@2xl:hidden">
                  {truncateString(addressInfo.address, 32)}
                </span>
                <span className="hidden @2xl:inline">{addressInfo.address}</span>
              </p>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => copy(addressInfo.address)}
              >
                <CopyCheck className="text-foreground/70" isCopied={isCopied} />
              </Button>
            </div>
            {/* Address Type */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>
                  <p className="mb-1">{t.tooltips.addressTypeTitle}</p>
                  <ul className="list-disc space-y-0.5 pl-3">
                    <li>{t.tooltips.P2PKH}</li>
                    <li>{t.tooltips.P2SH}</li>
                    <li>{t.tooltips.P2WPKH}</li>
                    <li>{t.tooltips.P2WSH}</li>
                  </ul>
                </QuestionTooltip>
                {t.explorer.addressType}
              </p>
            </div>
            <div>
              <Badge variant="secondary" className="px-2 py-1">
                {addressTypeInfo.type}{' '}
                {addressTypeInfo.network !== 'mainnet' && `(${addressTypeInfo.network})`}
              </Badge>
            </div>
            {/* Balance */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.utxoBalance}</QuestionTooltip>
                {t.explorer.balance}
              </p>
            </div>
            <div>
              <p>
                <span>{toComma(toBtc(balanceSats), 8)}</span>
                <span className="ml-1 text-sm text-foreground/80">BTC</span>
              </p>
            </div>
            {/* Total Received */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.totalReceived}</QuestionTooltip>
                {t.explorer.totalReceived}
              </p>
            </div>
            <div>
              <p>
                <span>{toComma(toBtc(addressInfo.chain_stats.funded_txo_sum), 8)}</span>
                <span className="ml-1 text-sm text-foreground/80">BTC</span>
              </p>
            </div>
            {/* Total Sent */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>{t.tooltips.totalSent}</QuestionTooltip>
                {t.explorer.totalSent}
              </p>
            </div>
            <div>
              <p>
                <span>{toComma(toBtc(addressInfo.chain_stats.spent_txo_sum), 8)}</span>
                <span className="ml-1 text-sm text-foreground/80">BTC</span>
              </p>
            </div>
          </div>
        </div>
      </BlurFadeInContent>
    </BlurFadeIn>
  );
}
