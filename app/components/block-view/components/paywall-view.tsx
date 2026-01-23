import { Loader } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Blurhash } from 'react-blurhash';
import { IoMdCheckmarkCircleOutline } from 'react-icons/io';
import { MdOutlineSell } from 'react-icons/md';

import { Currency } from '~/common/config';
import CopyCheck from '~/components/motion/icons/copy-check';
import { Button } from '~/components/ui/button';
import FiatDecimalsValue from '~/components/ui/fiat-decimals-value';
import Link from '~/components/ui/link';
import NetworkIcon from '~/components/ui/network-icon';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import { Skeleton } from '~/components/ui/skeleton';
import useClipboard from '~/hooks/use-clipboard';
import { useCurrency } from '~/hooks/use-currency';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useX402Payment } from '~/hooks/use-web3/use-x402-payment';
import type {
  PaywallBlock,
  PaywallContentPreview,
  PaywallContentsByKey,
  SocialBlock,
  SocialStructure,
} from '~/lib/social-note/types/social-block';
import { bts, cn, fetchJson, toComma } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import BlockView from '../block-view';
import { clamp } from './image-view';

export function PaywallLockedPreviewCard({
  socialId,
  block,
  preview,
  className,
}: {
  socialId?: string;
  block: PaywallBlock & SocialBlock;
  preview?: PaywallContentPreview;
  className?: string;
}) {
  const { t, user } = useRootLoaderData();
  const [currency] = useCurrency();
  const { config } = block;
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

  // * 결제 함수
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
    if (!socialId || status !== 'idle' || isFetching) return;
    paymentPaywallContent({ socialId, key: args.key }).then((data) => {
      addPaywallContentsByKey({
        [args.key]: data,
      });
      addAllowedPaywallKey(args.key);
    });
  };

  return (
    <div className={cn('my-4', className)}>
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
              {config.title || t.sideBar.feed.paywall.paywalledContent}
            </h2>
            <div className="mt-0.5 flex items-center gap-1">
              <NetworkIcon network={config.network} className="size-4" />
              <div className="flex items-baseline gap-0.75">
                <h3 className="text-[15px] font-medium text-foreground/75">
                  {toComma(config.price)}
                </h3>
                <h4 className="text-[13px] font-medium text-foreground/75">
                  {config.token}
                </h4>
                {currency !== Currency.USD && (
                  <p className="ml-0.75 text-[11px] text-muted-foreground/85">
                    (
                    <FiatDecimalsValue
                      value={Number(config.price)}
                      quote={config.token}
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
            <Button
              variant="primary"
              className="gap-1.5 bg-foreground/90! text-[14px] text-background hover:bg-foreground!"
              onClick={(e) => {
                e.stopPropagation();
                handlePaywallPayment({ key: block.key });
              }}
              disabled={status !== 'idle' || isFetching}
            >
              {status !== 'idle' && status !== 'disconnected' && (
                <Loader className="animate-spin" />
              )}
              {t.sideBar.feed.paywall.payToUnlock}
            </Button>
          </div>
        </div>

        {config.contentDescription && (
          <div className="absolute bottom-0 left-0 mx-3 mb-3 w-[calc(100%-24px)] rounded-lg bg-card/60 p-3 text-sm text-foreground/70 shadow-sm dark:shadow-none">
            <p className="line-clamp-2">{config.contentDescription}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export function PaywallUnlockedView({
  socialId,
  block,
  structure,
  onFullscreen,
  imageMaxH,
  paywallContentsByKey,
  hasPaywallAccess,
  onSignPaywallContents,
  showPaidMark = true,
  className,
  paidClassName,
}: {
  socialId?: string;
  block: PaywallBlock & SocialBlock;
  structure: SocialStructure;
  onFullscreen: (url: string) => void;
  imageMaxH?: number;
  paywallContentsByKey?: PaywallContentsByKey;
  hasPaywallAccess?: (key: string) => boolean;
  onSignPaywallContents?: (key: string) => void;
  showPaidMark?: boolean;
  className?: string;
  paidClassName?: string;
}) {
  const { t } = useRootLoaderData();
  const [highlight, setHighlight] = useState(false);

  const [paywallAccess, setPaywallAccess] = useState<any>(null);
  const fetchPaywallAccess = async (paywallContentId: string) => {
    try {
      const data = await fetchJson(`/api/paywalls/access/${paywallContentId}`);
      setPaywallAccess(data);
    } catch (error) {
      console.error(error);
    }
  };
  useEffect(() => {
    if (showPaidMark && block.contentRef && !paywallAccess) {
      requestAnimationFrame(() => fetchPaywallAccess(bts(block.contentRef)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showPaidMark]);

  const { copy, isCopied } = useClipboard(1500);

  // onSignPaywallContents 함수를 다시 래핑하여 key 고정 전달
  const handleSignPaywallContents = () => {
    onSignPaywallContents?.(block.key);
  };

  return (
    <div className={cn('relative', className, { 'mt-9 t:mt-0': showPaidMark })}>
      {showPaidMark && (
        <PreviewCard open={highlight} onOpenChange={setHighlight}>
          <PreviewCardTrigger
            delay={50}
            onClick={(e) => {
              e.stopPropagation();
              setHighlight((v) => !v);
            }}
            render={(props) => (
              <Button
                {...props}
                variant="ghost"
                size="icon-xs-tight"
                className={cn(
                  'absolute top-0 right-0 z-10 hover:bg-primary/7',
                  { '-top-7 t:top-0': showPaidMark },
                  paidClassName,
                )}
              >
                {paywallAccess && !paywallAccess.metadata.isOwner && (
                  <IoMdCheckmarkCircleOutline className="size-4 text-primary/70" />
                )}
                {paywallAccess && paywallAccess.metadata.isOwner && (
                  <MdOutlineSell className="size-4 text-primary/70" />
                )}
              </Button>
            )}
          />
          <PreviewCardContent
            side="bottom"
            align="end"
            className="space-y-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            {paywallAccess ? (
              paywallAccess.metadata.isOwner ? (
                <>
                  <h1 className="mb-3 text-sm font-semibold">{t.words.paywall}</h1>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">{t.words.token}</p>
                      <p className="text-sm text-foreground/80">{block.config.token}</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">{t.words.price}</p>
                      <p className="text-sm text-foreground/80">{block.config.price}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">
                        {t.words.paymentMethod}
                      </p>
                      <p className="text-sm text-foreground/80">x402</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">{t.words.network}</p>
                      <p className="flex items-center text-sm text-foreground/80">
                        <NetworkIcon
                          network={block.config.network}
                          className="mr-1 size-4"
                        />
                        {t.networks[block.config.network]}
                      </p>
                    </div>
                  </div>
                  {block.config.title && (
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">
                        {t.sideBar.feed.paywall.paywallTitle}
                      </p>
                      <p className="line-clamp-2 text-sm text-foreground/80">
                        {block.config.title}
                      </p>
                    </div>
                  )}
                  {block.config.contentDescription && (
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">
                        {t.sideBar.feed.paywall.contentDescription}
                      </p>
                      <p className="line-clamp-2 text-sm text-foreground/80">
                        {block.config.contentDescription}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <h1 className="mb-3 text-sm font-semibold">
                    {t.words.payment}:{' '}
                    {new Date(paywallAccess?.payment.updatedAt).toLocaleString()}
                  </h1>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">{t.words.token}</p>
                      <p className="text-sm text-foreground/80">
                        {paywallAccess?.payment.token}
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">
                        {t.words.paidAmount}
                      </p>
                      <p className="text-sm text-foreground/80">
                        {paywallAccess?.payment.amount}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">
                        {t.words.paymentMethod}
                      </p>
                      <p className="text-sm text-foreground/80">
                        {paywallAccess?.payment.method}
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">{t.words.network}</p>
                      <p className="flex items-center text-sm text-foreground/80">
                        <NetworkIcon
                          network={paywallAccess?.payment.network}
                          className="mr-1 size-4"
                        />
                        {t.networks[paywallAccess?.payment.network]}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs text-muted-foreground">
                      {t.blockchains.transaction}
                    </p>
                    <div className="flex items-center gap-2">
                      <Link
                        className="text-sm text-foreground/80 hover:underline"
                        to={{
                          pathname: `/blockchains/explorer/${paywallAccess?.payment.network}/txs/${paywallAccess?.metadata.transaction}`,
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {paywallAccess?.metadata.transaction.substring(0, 16)}...
                      </Link>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        className="hover:bg-muted/90"
                        onClick={() => copy(paywallAccess?.metadata.transaction || '')}
                      >
                        <CopyCheck className="" isCopied={isCopied} />
                      </Button>
                    </div>
                  </div>
                </>
              )
            ) : (
              <>
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-5 w-full" />
                <Skeleton className="h-5 w-1/3" />
              </>
            )}
          </PreviewCardContent>
        </PreviewCard>
      )}
      <div
        className={cn({
          'relative before:absolute before:h-full before:w-full before:rounded-xl before:border before:border-dashed before:border-primary/60':
            highlight,
        })}
      >
        {structure.blocks.map((b: any, i) => (
          <BlockView
            key={i}
            socialId={socialId}
            block={b}
            onFullscreen={onFullscreen}
            imageMaxH={imageMaxH}
            paywallContentsByKey={paywallContentsByKey}
            hasPaywallAccess={hasPaywallAccess}
            onSignPaywallContents={handleSignPaywallContents}
          />
        ))}
      </div>
    </div>
  );
}

export function PaywallLoadFailed({ className }: { className?: string }) {
  const { t } = useRootLoaderData();

  return (
    <div
      className={cn(
        'my-4 rounded-lg border border-border bg-background p-4 text-center text-sm text-muted-foreground',
        className,
      )}
    >
      {t.sideBar.feed.paywall.paywallLoadFailed}
    </div>
  );
}
