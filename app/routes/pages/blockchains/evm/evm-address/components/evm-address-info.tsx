import { formatUnits } from 'ethers';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import CopyCheck from '~/components/motion/icons/copy-check';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { QuestionTooltip } from '~/components/ui/question-tooltip';
import { Skeleton } from '~/components/ui/skeleton';
import useClipboard from '~/hooks/use-clipboard';
import { interpolate, toComma, truncateString } from '~/lib/utils';

import useEvmAddressLoaderData from '../hooks/use-evm-tx-loader-data';

interface Props {
  balance: bigint;
  isContract: boolean;
  className?: string;
}

export default function EvmAddressInfo({ balance, isContract, className }: Props) {
  const { t, network, address } = useEvmAddressLoaderData();
  const { copy, isCopied } = useClipboard(1500);

  return (
    <BlurFadeIn>
      <BlurFadeInContent key={address}>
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
                <span className="@2xl:hidden">{truncateString(address, 32)}</span>
                <span className="hidden @2xl:inline">{address}</span>
              </p>
              <Button variant="ghost" size="icon-xs" onClick={() => copy(address)}>
                <CopyCheck className="text-foreground/70" isCopied={isCopied} />
              </Button>
            </div>
            {/* Address Type */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>
                  <p className="mb-1">{t.tooltips.evmAddressTypeTitle}</p>
                  <ul className="list-disc space-y-0.5 pl-3">
                    <li>{t.tooltips.eoa}</li>
                    <li>{t.tooltips.contractAddress}</li>
                  </ul>
                </QuestionTooltip>
                {t.explorer.addressType}
              </p>
            </div>
            <div>
              <Badge variant={isContract ? 'info' : 'secondary'} className="px-2 py-1">
                {isContract ? t.explorer.contract : t.explorer.eoa}
              </Badge>
            </div>
            {/* Balance */}
            <div className="mt-4 @4xl:mt-0">
              <p className="flex items-center gap-1 text-foreground/70">
                <QuestionTooltip>
                  {interpolate(t.tooltips.evmBalance, { network: t.networks[network] })}
                </QuestionTooltip>
                {t.explorer.balance}
              </p>
            </div>
            {typeof balance === 'bigint' ? (
              <div>
                <p>
                  <span>{toComma(formatUnits(balance, 'ether'), 18)}</span>
                  <span className="ml-1 text-sm text-foreground/80">ETH</span>
                </p>
              </div>
            ) : (
              <Skeleton className="h-5 w-24" />
            )}
          </div>
        </div>
      </BlurFadeInContent>
    </BlurFadeIn>
  );
}
