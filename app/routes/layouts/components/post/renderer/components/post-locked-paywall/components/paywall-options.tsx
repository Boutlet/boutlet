import { XIcon } from 'lucide-react';

import { Currency } from '~/common/config';
import { Button } from '~/components/ui/button';
import FiatDecimalsValue from '~/components/ui/fiat-decimals-value';
// import NetworkIcon from '~/components/ui/network-icon';
import { useCurrency } from '~/hooks/use-currency';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { LockedPaywall } from '~/lib/api/posts/types/post.types';
import { cn, toComma } from '~/lib/utils';

// * 결제 옵션 카드
interface Props {
  lockedPaywall: LockedPaywall;
  onCancel: () => void;
  className?: string;
}

export default function PaywallOptions({ lockedPaywall, onCancel, className }: Props) {
  const { t: _t } = useRootLoaderData();
  const [currency] = useCurrency();

  // * 결제 함수
  // const { setLoginOpen } = useSideBarStore();
  // const { addPaywallContentsByKey, addAllowedPaywallKey } = useFeedStore();
  // const { status, isFetching } = useX402Payment();
  // const handlePaywallPayment = (option: PaywallOption) => {
  //   if (!user) {
  //     setLoginOpen(true);
  //     return;
  //   }
  //   paymentPaywallContent({ socialId, key: lockedPaywall.key, optionKey: option.key }).then((data) => {
  //     addPaywallContentsByKey({
  //       [lockedPaywall.key]: data,
  //     });
  //     addAllowedPaywallKey(lockedPaywall.key);
  //   });
  // };

  const totalOptions = lockedPaywall.options.length;

  return (
    <div className={cn('flex h-55 flex-col gap-4 bg-input/80 p-4', className)}>
      <div className="">
        <h2 className="text-[15px]">결제 옵션을 선택하세요.</h2>
        <div className="absolute top-3 right-3 z-1 flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon-sm-fit"
            onClick={(e) => {
              e.stopPropagation();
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
            className={cn('w-full justify-between', {
              'h-11': totalOptions === 1,
              'h-10': totalOptions === 2,
              'h-9': totalOptions > 2,
            })}
            onClick={(e) => {
              e.stopPropagation();
              // handlePaywallPayment(option);
            }}
            // disabled={status !== 'idle' || isFetching}
          >
            <span>
              {toComma(option.priceDisplay)} {option.tokenSymbol}
              {currency !== Currency.USD && (
                <span className="ml-1 text-sm text-muted-foreground/85">
                  (
                  <FiatDecimalsValue
                    value={Number(option.priceDisplay)}
                    quote={option.tokenSymbol}
                    className="px-px text-sm text-muted-foreground/85"
                    symbolClassName="text-[11px]"
                    valueClassName="text-[13px]"
                    decimalsClassName="text-[13px]"
                    maxDecimals={currency === Currency.JPY ? 2 : 1}
                  />
                  )
                </span>
              )}
            </span>
            {/* {status !== 'idle' && status !== 'disconnected' && (
              <Loader className="animate-spin" />
            )} */}
          </Button>
        ))}
      </div>

      <div className="text-xs text-muted-foreground/80">
        결제는 x402로 진행되며 별도의 전송수수료가 필요하지 않습니다.
      </div>
    </div>
  );
}
