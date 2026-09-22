import { useState } from 'react';
import { IoMdCheckmarkCircleOutline } from 'react-icons/io';
import { MdOutlineSell } from 'react-icons/md';
import { Link } from 'react-router';
import { cn } from 'tailwind-variants';

import type { PaywallBlock } from '~/common/types/post-blocks-v1.types';
import CopyCheck from '~/components/icons/animated/copy-check';
import NetworkIcon from '~/components/icons/network-icon';
import { Button } from '~/components/ui/primitives/button';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/primitives/preview-card';
import useClipboard from '~/hooks/use-clipboard';
import { useLanguage } from '~/hooks/use-language';
import type { DraftBundlePaywall, LockedPaywall } from '~/lib/api/posts/types/post.types';
import { getTimeAgo } from '~/lib/date';
import { useUiTranslation } from '~/lib/i18n';
import { interpolate, toComma } from '~/lib/utils';

import type { RenderFilesById } from '../types/post-renderer.types';
import { PostLockedPaywall } from './post-locked-paywall/post-locked-paywall';

export function PostPaywallBlock({
  paywallBlock,
  paywall,
  lockedPaywall,
  filesById,
  hoverPreview = true,
  paidPreviewClassName,
  children,
  className,
}: {
  paywallBlock: PaywallBlock;
  paywall?: DraftBundlePaywall;
  lockedPaywall?: LockedPaywall;
  filesById?: RenderFilesById;
  hoverPreview?: boolean;
  paidPreviewClassName?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const ui = useUiTranslation();
  const [language] = useLanguage();
  const [showPreview, setShowPreview] = useState(false);
  const mainAccess = paywall?.accesses?.[0];
  const defaultOption = paywall?.options.find((option) => option.isDefault);
  const { copy, isCopied } = useClipboard(1500);

  // * 접근 가능한 경우: wrapper 유지 + 내부 children 렌더
  if (paywall) {
    return (
      <section
        data-paywall-key={paywallBlock.key}
        className={cn(
          'paywall-block group/paywall relative',
          {
            'before:border-primary/60 relative before:absolute before:h-full before:w-full before:rounded-xl before:border-dashed hover:before:border':
              showPreview,
          },
          className,
        )}
      >
        {hoverPreview && mainAccess && (
          <PreviewCard open={showPreview} onOpenChange={setShowPreview}>
            <PreviewCardTrigger
              delay={200}
              onClick={(e) => {
                e.stopPropagation();
                setShowPreview((v) => !v);
              }}
              render={
                <Button
                  className={cn(
                    'text-primary/80 hover:bg-primary/10 hover:text-primary absolute top-0 right-0 z-10',
                    paidPreviewClassName,
                  )}
                >
                  {mainAccess.grantType === 'AUTHOR' ? (
                    <MdOutlineSell className="size-4" />
                  ) : (
                    <IoMdCheckmarkCircleOutline className="size-4" />
                  )}
                </Button>
              }
            />
            <PreviewCardContent
              side="bottom"
              align="end"
              className="space-y-2.5 p-5"
              onClick={(e) => e.stopPropagation()}
            >
              {mainAccess.grantType === 'AUTHOR' ? (
                <>
                  <p className="mb-3 text-[15px] font-semibold">
                    <span>{defaultOption?.priceDisplay}</span>
                    <span className="ml-0.5">{defaultOption?.tokenSymbol}</span>
                    {paywall?.options.length > 1 && (
                      <span className="ml-2 text-xs font-medium tracking-tighter text-muted-foreground">
                        (
                        {interpolate(ui('wallet.legacyOptionsCount'), {
                          count: paywall.options.length,
                        })}
                        )
                      </span>
                    )}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">
                        {ui('wallet.legacySales')}
                      </p>
                      <p className="text-[13px] text-foreground/80">
                        {toComma(paywall.purchaseCount)}
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">
                        {ui('wallet.legacyLastSale')}
                      </p>
                      <p className="text-[13px] text-foreground/80">
                        {paywall.lastPurchasedAt
                          ? getTimeAgo(paywall.lastPurchasedAt, language)
                          : '-'}
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <h1 className="mb-3 text-sm font-semibold">
                    {ui('wallet.legacyPayment')}:{' '}
                    {new Date(mainAccess?.purchase?.createdAt).toLocaleString(language)}
                  </h1>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">
                        {ui('wallet.legacyToken')}
                      </p>
                      <p className="text-sm text-foreground/80">
                        {mainAccess?.purchase?.tokenSymbol}
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">
                        {ui('wallet.legacyPaidAmount')}
                      </p>
                      <p className="text-sm text-foreground/80">
                        {mainAccess?.purchase?.priceDisplay}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">
                        {ui('wallet.legacyPaymentMethod')}
                      </p>
                      <p className="text-sm text-foreground/80">x402</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">
                        {ui('wallet.legacyNetwork')}
                      </p>
                      <p className="flex items-center text-sm text-foreground/80">
                        <NetworkIcon
                          network={mainAccess?.purchase?.network}
                          className="mr-1 size-4"
                        />
                        {ui('wallet.network_' + mainAccess?.purchase?.network)}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs text-muted-foreground">
                      {ui('wallet.legacyTransaction')}
                    </p>
                    <div className="flex items-center gap-2">
                      <Link
                        className="text-sm text-foreground/80 hover:underline"
                        to={{
                          pathname: `/blockchains/explorer/${mainAccess?.purchase?.network}/txs/${mainAccess?.purchase?.txHash}`,
                          search: `?post=${paywall.postId}`,
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {mainAccess?.purchase?.txHash.substring(0, 16)}...
                      </Link>
                      <Button
                        className="hover:bg-muted/90"
                        onClick={() => copy(mainAccess?.purchase?.txHash || '')}
                      >
                        <CopyCheck className="" isCopied={isCopied} />
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </PreviewCardContent>
          </PreviewCard>
        )}
        {children}
      </section>
    );
  }

  // * 접근 불가능한 경우: PostLockedPaywall 렌더
  return (
    <PostLockedPaywall
      lockedPaywall={lockedPaywall!}
      filesById={filesById}
      className={className}
    />
  );
}
