import { XIcon } from 'lucide-react';

import { Network } from '~/common/network';
// import { Currency } from '~/common/config';
import { Button } from '~/components/ui/button';
import CryptoIcon from '~/components/ui/crypto-icon';
// import FiatDecimalsValue from '~/components/ui/fiat-decimals-value';
import NetworkIcon from '~/components/ui/network-icon';
// import { useCurrency } from '~/hooks/use-currency';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { LockedPaywall } from '~/lib/api/posts/types/post.types';
import { cn, toComma } from '~/lib/utils';

// * 결제 옵션 카드
interface Props {
  lockedPaywall: LockedPaywall;
  onCancel: () => void;
  onPay?: (optionId: string) => void;
  existThumbnail?: boolean;
  className?: string;
}

export default function PaywallOptions({
  lockedPaywall,
  onCancel,
  onPay,
  existThumbnail,
  className,
}: Props) {
  const { t } = useRootLoaderData();
  // const [currency] = useCurrency();

  const totalOptions = lockedPaywall.options.length;

  return (
    <div
      className={cn(
        'relative flex h-60 flex-col gap-4 bg-input/80 p-4 @lg:px-5 @xl:px-6 @xl:py-6',
        { 'h-72 gap-8': existThumbnail },
        className,
      )}
    >
      <div className="">
        <h2 className="text-[15px]">{t.sideBar.feed.paywall.selectPaymentOption}</h2>
        <div className="absolute top-3 right-3 z-1 flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon-sm-fit"
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onCancel();
            }}
          >
            <XIcon />
          </Button>
        </div>
      </div>

      <div className="flex-1 space-y-3">
        {lockedPaywall.options.map((option) => (
          <Button
            key={option.id}
            variant="outline"
            className={cn('w-full justify-between px-3 @sm:px-3.5 @lg:px-4.5 @xl:px-5', {
              'h-11': totalOptions === 1,
              'h-10': !existThumbnail && totalOptions === 2,
              'h-9': !existThumbnail && totalOptions > 2,
            })}
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onPay?.(option.id);
            }}
            // disabled={status !== 'idle' || isFetching}
          >
            <div className="flex shrink-0 items-baseline gap-1.25">
              <CryptoIcon
                symbol={option.tokenSymbol}
                className="relative top-px size-3 rounded-full"
              />
              <span>
                <span className="text-[14px]">{toComma(option.priceDisplay)}</span>
                <span className="ml-0.5 text-[13.5px]">{option.tokenSymbol}</span>
                {/* {currency !== Currency.USD && (
                  <span className="ml-1.25 text-[12px] text-muted-foreground/85">
                    (
                    <FiatDecimalsValue
                      value={Number(option.priceDisplay)}
                      quote={option.tokenSymbol}
                      className="px-px text-sm text-muted-foreground/85"
                      symbolClassName="text-[11px]"
                      valueClassName="text-[12.5px]"
                      decimalsClassName="text-[11.5px]"
                      maxDecimals={currency === Currency.JPY ? 2 : 1}
                    />
                    )
                  </span>
                )} */}
              </span>
            </div>

            <div className="flex items-center gap-1 text-foreground/80">
              <NetworkIcon network={option.network} className="size-3.5" />
              <span>{t.networks[option.network]}</span>
              {option.network === Network.GIWA_SEPOLIA && (
                <span>{t.networks.testnet}</span>
              )}
            </div>
          </Button>
        ))}
      </div>

      <div className="text-xs text-muted-foreground/80">
        {t.sideBar.feed.paywall.x402MethodDisclaimer}
      </div>
    </div>
  );
}
