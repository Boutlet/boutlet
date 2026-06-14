import { Loader2 } from 'lucide-react';

import type { LinkPreviewStatus } from '~/common/types/post-blocks-v1.types';
import LazyImage from '~/components/ui/lazy-image';
import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

import { parseLinkPreviewImageJson } from '../../utils/link-preview-utils';

export type LinkPreviewCardData = {
  url: string;
  title?: string;
  description?: string;
  siteName?: string;
  faviconUrl?: string;
  imageJson?: string;
  status?: LinkPreviewStatus;
};

function openLink(url: string) {
  if (!url) return;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function LinkPreviewCard({
  data,
  className,
  onClick,
}: {
  data: LinkPreviewCardData;
  className?: string;
  onClick?: (url: string) => void;
}) {
  const status = data.status ?? 'success';
  const image = parseLinkPreviewImageJson(data.imageJson);
  const displayTitle = data.title?.trim() || data.url;
  const displaySiteName = data.siteName?.trim() || getHostname(data.url);

  const handleClick = () => {
    onClick?.(data.url);
    openLink(data.url);
  };

  if (status === 'pending') {
    return (
      <div
        className={cn(
          'overflow-hidden rounded-lg border border-(--bn-colors-border) bg-(--bn-colors-bg-option-card)',
          className,
        )}
      >
        <div className="flex min-h-24 items-center gap-3 p-4">
          <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        'block w-full overflow-hidden rounded-lg border border-(--bn-colors-border) bg-(--bn-colors-bg-option-card) text-left transition-colors hover:bg-(--bn-colors-bg-option-card-hover)',
        className,
      )}
    >
      {image?.url ? (
        <div className="aspect-[1.91/1] w-full overflow-hidden border-b border-(--bn-colors-border) bg-muted">
          <LazyImage
            src={image.url}
            alt={image.alt ?? displayTitle}
            className="h-full w-full object-cover"
          />
        </div>
      ) : null}

      <div className="space-y-1.5 p-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {data.faviconUrl ? (
            <img
              src={data.faviconUrl}
              alt=""
              className="size-4 shrink-0 rounded-sm object-cover"
            />
          ) : null}
          <span className="truncate">{displaySiteName}</span>
          {status === 'failed' || status === 'blocked' ? (
            <span className="shrink-0 uppercase">{status}</span>
          ) : null}
        </div>

        <p className="line-clamp-2 text-sm font-medium text-(--bn-colors-foreground)">
          {displayTitle}
        </p>

        {data.description?.trim() ? (
          <p className="line-clamp-2 text-xs text-muted-foreground">{data.description}</p>
        ) : status === 'failed' || status === 'blocked' ? (
          <p className="truncate text-xs text-muted-foreground">{data.url}</p>
        ) : null}
      </div>
    </button>
  );
}

function getHostname(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}
