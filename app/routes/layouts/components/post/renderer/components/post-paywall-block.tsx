import { useState } from 'react';
import { IoMdCheckmarkCircleOutline } from 'react-icons/io';

import type { PaywallBlock } from '~/common/types/post-blocks-v1.types';
import { Button } from '~/components/ui/button';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import type { DraftBundlePaywall } from '~/lib/api/posts/types/post.types';
import { cn } from '~/lib/utils';

export function PostPaywallBlock({
  paywallBlock,
  paywall,
  hoverPreview = true,
  paidPreviewClassName,
  children,
  className,
}: {
  paywallBlock: PaywallBlock;
  paywall?: DraftBundlePaywall;
  hoverPreview?: boolean;
  paidPreviewClassName?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const [showPreview, setShowPreview] = useState(false);

  // 접근 가능한 경우: wrapper 유지 + 내부 children 렌더
  if (paywall) {
    return (
      <section
        data-paywall-key={paywallBlock.key}
        className={cn(
          'group/paywall relative',
          {
            'relative before:absolute before:h-full before:w-full before:rounded-xl before:border-dashed before:border-primary/60 hover:before:border':
              showPreview,
          },
          className,
        )}
      >
        {hoverPreview && (
          <PreviewCard open={showPreview} onOpenChange={setShowPreview}>
            <PreviewCardTrigger
              delay={50}
              onClick={(e) => {
                e.stopPropagation();
                setShowPreview((v) => !v);
              }}
              render={(props) => (
                <Button
                  {...props}
                  variant="ghost"
                  size="icon-xs-tight"
                  className={cn(
                    'absolute top-0 right-0 z-10 hover:bg-primary/6',
                    paidPreviewClassName,
                  )}
                >
                  <IoMdCheckmarkCircleOutline className="size-4 text-primary/60" />
                  {/* <MdOutlineSell className="size-4 text-primary/60" /> */}
                </Button>
              )}
            />
            <PreviewCardContent
              side="bottom"
              align="end"
              className="space-y-2.5"
              onClick={(e) => e.stopPropagation()}
            >
              test
            </PreviewCardContent>
          </PreviewCard>
        )}
        {children}
      </section>
    );
  }

  // 접근 불가능한 경우: 추후 payment card 자리
  return (
    <section
      data-paywall-key={paywallBlock.key}
      className={cn('my-4 rounded-xl border bg-muted/30 p-4', className)}
    >
      <div className="text-sm font-semibold">Protected Content</div>
      <div className="mt-1 text-sm text-muted-foreground">
        This content is protected and requires access.
      </div>
    </section>
  );
}
