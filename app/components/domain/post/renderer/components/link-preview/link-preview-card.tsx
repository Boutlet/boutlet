import { Loader2 } from 'lucide-react';
import type { CSSProperties } from 'react';
import { LuExternalLink } from 'react-icons/lu';
import { cn } from 'tailwind-variants';

import type {
  LinkPreviewImage,
  LinkPreviewStatus,
} from '~/common/types/post-blocks-v1.types';
import { LazyImage } from '~/components/ui/patterns/lazy-image';
import { Avatar } from '~/components/ui/primitives/avatar';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useUiTranslation } from '~/lib/i18n';

import { parseLinkPreviewImageJson } from '../../utils/link-preview-utils';
import { getPostLinkHref } from '../../utils/post-link-url';

export type LinkPreviewCardData = {
  url: string;
  title?: string;
  description?: string;
  siteName?: string;
  faviconUrl?: string;
  imageJson?: string;
  image?: LinkPreviewImage;
  status?: LinkPreviewStatus;
};

export const DEFAULT_LINK_PREVIEW_IMAGE_MAX_HEIGHT = 180;

function getImageWrapperStyle(imageMaxHeight: number): CSSProperties {
  return {
    width: '100%',
    maxWidth: '100%',
    height: `${imageMaxHeight}px`,
  };
}

function openLink(url: string) {
  if (!url) return;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function LinkPreviewCard({
  data,
  className,
  imageMaxHeight = DEFAULT_LINK_PREVIEW_IMAGE_MAX_HEIGHT,
  onClick,
}: {
  data: LinkPreviewCardData;
  className?: string;
  imageMaxHeight?: number;
  onClick?: (url: string) => void;
}) {
  const ui = useUiTranslation();
  const status = data.status ?? 'success';
  const image = data.image ?? parseLinkPreviewImageJson(data.imageJson);
  const href = getPostLinkHref(data.url);
  const displayTitle = data.title?.trim() || data.url;
  const displaySiteName = data.siteName?.trim() || getHostname(data.url);

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.stopPropagation();
    onClick?.(data.url);
  };

  if (status === 'pending') {
    return (
      <div
        role="status"
        aria-label={ui('posts.loadingLinkPreview_0f9b3')}
        className={cn(
          'overflow-hidden rounded-lg border border-border bg-surface',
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
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      className={cn(
        'relative block w-full cursor-pointer overflow-hidden rounded-xl border border-border bg-surface text-left transition-colors hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-brand-ring',
        className,
      )}
    >
      {image?.url ? (
        <div
          className="w-full overflow-hidden border-b bg-muted"
          style={getImageWrapperStyle(imageMaxHeight)}
        >
          <LazyImage
            src={image.url}
            alt={image.alt ?? displayTitle}
            className="aspect-auto h-full w-full"
            imageClassName="object-cover"
          />
        </div>
      ) : null}

      <div
        className={cn(
          'absolute top-3 rounded-sm bg-background/40 p-1',
          image?.url ? 'left-3' : 'right-3',
        )}
      >
        <LuExternalLink className="size-4 text-foreground/60" />
      </div>

      <div className={cn('space-y-1.75 p-3', !image?.url && 'pr-12')}>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {data.faviconUrl ? (
            <Avatar
              src={data.faviconUrl}
              alt=""
              fallback={displaySiteName?.substring(0, 2)}
              className="size-4 rounded-sm text-[9px]"
            />
          ) : null}
          <span className="truncate">{displaySiteName}</span>
          {status === 'failed' || status === 'blocked' ? (
            <span className="shrink-0">
              {status === 'blocked'
                ? ui('posts.previewUnavailable_1b610')
                : ui('posts.noPreview_51dd6')}
            </span>
          ) : null}
        </div>

        <div className="space-y-0.5">
          <p className="line-clamp-2 text-sm font-medium text-foreground">
            {displayTitle}
          </p>

          {data.description?.trim() ? (
            <p className="line-clamp-2 text-xs text-muted-foreground">
              {data.description}
            </p>
          ) : status === 'failed' || status === 'blocked' ? (
            <p className="truncate text-xs text-muted-foreground">{data.url}</p>
          ) : null}
        </div>
      </div>
    </a>
  );
}

export function LinkPreviewEditorBlockCard({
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
        'relative block w-full overflow-hidden rounded-lg border border-(--bn-colors-border) bg-(--bn-colors-bg-option-card) text-left',
        className,
      )}
    >
      {image?.url ? (
        <div
          className="w-full overflow-hidden border-b border-(--bn-colors-border) bg-muted"
          style={getImageWrapperStyle(240)}
        >
          <LazyImage
            src={image.url}
            alt={image.alt ?? displayTitle}
            className="aspect-auto h-full w-full"
            imageClassName="object-cover"
          />
        </div>
      ) : null}

      <div
        className={cn(
          'absolute top-3 rounded-sm bg-(--bn-colors-background-40) p-1',
          image?.url ? 'left-3' : 'right-3',
        )}
      >
        <LuExternalLink className="size-4 text-(--bn-colors-muted-foreground)" />
      </div>

      <div className={cn('space-y-1.5 p-3', !image?.url && 'pr-12')}>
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
