import { View } from 'lucide-react';
import { startTransition, useEffect, useState } from 'react';

import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { LockedPaywall } from '~/lib/api/posts/types/post.types';
import { cn } from '~/lib/utils';
import PaywallOptions from '~/routes/layouts/components/post/renderer/components/post-locked-paywall/components/paywall-options';
import PaywallPreview from '~/routes/layouts/components/post/renderer/components/post-locked-paywall/components/paywall-preview';
import PaywallThumbnail from '~/routes/layouts/components/post/renderer/components/post-locked-paywall/components/paywall-thumbnail';
import type { RenderFile } from '~/routes/layouts/components/post/renderer/types/post-renderer.types';

import EditorButton from '../editor-button';

interface Props {
  lockedPaywall: LockedPaywall;
  thumbnail?: RenderFile;
  disabled?: boolean;
  className?: string;
}

export default function PaywallPreviewPayment({
  lockedPaywall,
  thumbnail,
  disabled,
  className,
}: Props) {
  const { t } = useRootLoaderData();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'preview' | 'options'>('preview');

  useEffect(() => {
    if (!open) {
      startTransition(() => {
        setTab('preview');
      });
    }
  }, [open]);

  return (
    <PreviewCard open={open} onOpenChange={setOpen}>
      <PreviewCardTrigger
        delay={200}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        render={(props) => (
          <EditorButton
            {...props}
            type="button"
            variant="ghost"
            size="md"
            className={cn('text-(--bn-colors-foreground-75)!', className)}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setOpen((v) => !v);
            }}
            disabled={disabled}
          >
            <View />
            {t.sideBar.feed.paywall.previewButton}
          </EditorButton>
        )}
      />
      <PreviewCardContent
        side="bottom"
        align="start"
        className="max-w-[calc(100vw-2rem)] min-w-md px-8 py-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="@container my-4 min-h-55 overflow-hidden rounded-xl border shadow-sm dark:shadow-none">
          {tab === 'preview' &&
            (thumbnail ? (
              <PaywallThumbnail
                lockedPaywall={lockedPaywall}
                thumbnail={thumbnail}
                onPayClick={() => setTab('options')}
              />
            ) : (
              <PaywallPreview
                lockedPaywall={lockedPaywall}
                onPayClick={() => setTab('options')}
              />
            ))}
          {tab === 'options' && (
            <PaywallOptions
              lockedPaywall={lockedPaywall}
              onCancel={() => setTab('preview')}
              existThumbnail={!!thumbnail}
            />
          )}
        </div>
        <p className="text-center text-xs text-muted-foreground!">
          {t.sideBar.feed.paywall.previewDescription}
        </p>
      </PreviewCardContent>
    </PreviewCard>
  );
}
