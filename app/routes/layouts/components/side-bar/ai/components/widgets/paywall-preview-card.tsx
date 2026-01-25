import { Loader } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Blurhash } from 'react-blurhash';
import { flushSync } from 'react-dom';

import { Currency } from '~/common/config';
import type { ClientListing } from '~/common/types';
import { clamp } from '~/components/block-view/components/image-view';
import { Button } from '~/components/ui/button';
import FiatDecimalsValue from '~/components/ui/fiat-decimals-value';
import NetworkIcon from '~/components/ui/network-icon';
import { Skeleton } from '~/components/ui/skeleton';
import type { ClientAiChat } from '~/hooks/use-ai/types/ai';
import { useCurrency } from '~/hooks/use-currency';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useX402Payment } from '~/hooks/use-web3/use-x402-payment';
import type { PaywallContentPreview } from '~/lib/social-note/types/social-block';
import { cn, fetchJson, toComma } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

// const receiptMessage = ({
//   listingId,
//   socialDocId,
//   paywallKey,
// }: {
//   listingId: string;
//   socialDocId: string;
//   paywallKey: string;
// }) => {
//   return `<!--PAYWALL:RECEIPT:BEGIN-->
// \`\`\`paywall+receipt
// {
//   "event": "paywall_unlocked",
//   "method": "x402",
//   "version": 2,
//   "listingId": "${listingId}",
//   "socialDocId": "${socialDocId}",
//   "paywallKey": "${paywallKey}",
// }
// \`\`\`
// <!--PAYWALL:RECEIPT:END-->
// `;
// };

export function PaywallPreviewCard({
  listing,
  preview,
  // activeAiChat,
  // submit,
  className,
}: {
  listing: ClientListing;
  preview?: PaywallContentPreview;
  activeAiChat?: ClientAiChat;
  submit: (content: string, mode: string, activeAiChat?: string) => void;
  className?: string;
}) {
  const { t, user } = useRootLoaderData();
  const [currency] = useCurrency();
  const targetW = preview?.width ? clamp(preview.width, 1, 720) : 720;
  const maxH = 220;
  const hasRatioMeta =
    typeof preview?.width === 'number' &&
    typeof preview?.height === 'number' &&
    preview?.width > 0 &&
    preview?.height > 0;
  const ratio = hasRatioMeta ? preview.height / preview.width : undefined;
  const naturalH = ratio ? targetW * ratio : undefined;
  const shouldCover = typeof naturalH === 'number' && naturalH > maxH;
  const wrapperStyle: React.CSSProperties = {
    width: '100%',
    maxWidth: '100%',
    ...(shouldCover
      ? { height: `${maxH}px` }
      : hasRatioMeta
        ? { aspectRatio: `${preview.width}/${preview.height}` } // modern browsers
        : {}),
  };
  const maxDecimals = currency === Currency.JPY ? 2 : 1;

  // * 결제 여부
  const [isAllowed, setIsAllowed] = useState<boolean | null>(null);
  const fetchPaywallAccess = async (paywallContentId: string) => {
    try {
      const data = await fetchJson(`/api/paywalls/access/${paywallContentId}`);
      if (data) {
        setIsAllowed(data);
      } else {
        setIsAllowed(false);
      }
    } catch (error) {
      console.error(error);
    }
  };
  useEffect(() => {
    if (isAllowed === null) {
      requestAnimationFrame(() => fetchPaywallAccess(listing.paywallContentDocId));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // * 결제 함수
  const [, setQueries] = useQueries<{ feed?: string }>();
  const { handleLoginOpenChange } = useSideBarStore();
  const { addPaywallContentsByKey, addAllowedPaywallKey } = useFeedStore();
  const { status, isFetching, paymentPaywallContent } = useX402Payment();
  const handlePaywallPayment = (args: {
    key: string;
    // config: PaywallBlock['config'];
  }) => {
    if (!user) {
      handleLoginOpenChange(true);
      return;
    }
    if (!listing.socialDocId || status !== 'idle' || isFetching) return;
    paymentPaywallContent({ socialId: listing.socialDocId, key: args.key }).then(
      (data) => {
        addPaywallContentsByKey({
          [args.key]: data,
        });
        addAllowedPaywallKey(args.key);
        flushSync(() => {
          setQueries(() => {
            const params = new URLSearchParams(window.location.search);
            params.set('feed', listing.socialDocId);
            return params;
          });
        });
      },
    );
  };
  const handleSeeContent = (socialDocId: string) => {
    flushSync(() => {
      setQueries(() => {
        const params = new URLSearchParams(window.location.search);
        params.set('feed', socialDocId);
        return params;
      });
      setIsAllowed(true);
      // submit(
      //   receiptMessage({
      //     listingId: listing.id,
      //     socialDocId: listing.socialDocId,
      //     paywallKey: listing.paywallKey,
      //   }),
      //   'agent',
      //   activeAiChat?.id,
      // );
    });
  };

  return (
    <div className={cn(className)}>
      <div className="relative overflow-hidden rounded-xl border bg-card select-none">
        {preview?.blurhash ? (
          <div className="overflow-hidden rounded-lg" style={wrapperStyle}>
            <Blurhash hash={preview.blurhash} width="100%" height="100%" punch={1} />
          </div>
        ) : (
          <div className="bg-foreground/30 dark:bg-accent" style={{ height: maxH }} />
        )}

        {/* 흐릿한 더미 라인(내용이 있는 느낌만) */}
        {(preview?.type === 'image-and-text' || preview?.type === 'text') && (
          <div
            className={cn('absolute inset-4 top-20', {
              'space-y-2.25': preview.textSize === 'lg',
              'space-y-2.5': preview.textSize !== 'lg',
            })}
          >
            {preview.textSize === 'lg' ? (
              <>
                <div className="h-3 w-[92%] rounded bg-background/50" />
                <div className="h-3 w-[66%] rounded bg-background/50" />
                <div className="h-3 w-[82%] rounded bg-background/50" />
                <div className="h-3 w-[75%] rounded bg-background/50" />
              </>
            ) : (
              <>
                <div className="mt-1 h-4 w-[82%] rounded bg-background/50" />
                <div className="h-4 w-[68%] rounded bg-background/50" />
                <div className="h-4 w-[46%] rounded bg-background/50" />
              </>
            )}
          </div>
        )}
        {/* blur/gradient overlay */}
        <div className="pointer-events-none absolute inset-0 rounded-xl">
          <div className="absolute inset-1 backdrop-blur-[2px]" />
          <div className="absolute inset-0 bg-linear-to-b from-transparent via-card/40 to-card/80" />
        </div>

        <div className="absolute top-0 left-0 flex w-full flex-col items-start justify-between gap-0.5 border-b bg-background/90 px-4 py-3 text-xs text-foreground/60 @md:flex-row @md:items-center @md:gap-2">
          <div className="z-1">
            <h2 className="line-clamp-2 text-[17px] font-medium tracking-tight text-foreground">
              {listing.title || t.sideBar.feed.paywall.paywalledContent}
            </h2>
            <div className="mt-0.5 flex items-center gap-1">
              <NetworkIcon network={listing.network} className="size-4" />
              <div className="flex items-baseline gap-0.75">
                <h3 className="text-[15px] font-medium text-foreground/75">
                  {toComma(listing.priceAmount)}
                </h3>
                <h4 className="text-[13px] font-medium text-foreground/75">
                  {listing.token}
                </h4>
                {currency !== Currency.USD && (
                  <p className="ml-0.75 text-[11px] text-muted-foreground/85">
                    (
                    <FiatDecimalsValue
                      value={Number(listing.priceAmount)}
                      quote={listing.token}
                      className="px-px text-sm text-muted-foreground/85"
                      symbolClassName="text-[11px]"
                      valueClassName="text-[13px]"
                      decimalsClassName="text-[13px]"
                      maxDecimals={maxDecimals}
                    />
                    )
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="z-1 mt-2 self-end @md:mt-0 @md:self-auto">
            {isAllowed === null && <Skeleton className="h-9 w-24 rounded-md" />}
            {isAllowed === false && (
              <Button
                variant="primary"
                className="gap-1.5 bg-foreground/90! text-[14px] text-background hover:bg-foreground!"
                onClick={() => {
                  handlePaywallPayment({ key: listing.paywallKey });
                }}
                disabled={status !== 'idle' || isFetching}
              >
                {status !== 'idle' && status !== 'disconnected' && (
                  <Loader className="animate-spin" />
                )}
                {t.sideBar.feed.paywall.payToUnlock}
              </Button>
            )}
            {isAllowed && (
              <Button
                variant="outline"
                className="gap-1.5"
                onClick={() => {
                  handleSeeContent(listing.socialDocId);
                }}
              >
                {t.sideBar.feed.paywall.seeContent}
              </Button>
            )}
          </div>
        </div>

        {listing.description && (
          <div className="absolute bottom-0 left-0 mx-3 mb-3 w-[calc(100%-24px)] rounded-lg bg-card/60 p-3 text-sm text-foreground/70 shadow-sm dark:shadow-none">
            <p className="line-clamp-2">{listing.description}</p>
          </div>
        )}
      </div>
    </div>
  );
}
