import { cn } from 'tailwind-variants';

import type { LinkPreviewBlock } from '~/common/types/post-blocks-v1.types';

import { LinkPreviewCard } from './link-preview/link-preview-card';

export function PostLinkPreviewBlock({
  block,
  className,
  imageMaxHeight,
}: {
  block: LinkPreviewBlock;
  className?: string;
  imageMaxHeight?: number;
}) {
  return (
    <div className={cn('my-4', className)}>
      <LinkPreviewCard
        imageMaxHeight={imageMaxHeight}
        data={{
          url: block.url,
          title: block.title,
          description: block.description,
          siteName: block.siteName,
          faviconUrl: block.faviconUrl,
          imageJson: block.image ? JSON.stringify(block.image) : '',
          status: block.status ?? 'success',
        }}
      />
    </div>
  );
}
