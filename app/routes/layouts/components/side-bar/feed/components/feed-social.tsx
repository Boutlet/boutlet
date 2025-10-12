/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
/* eslint-disable jsx-a11y/media-has-caption */
import { XIcon } from 'lucide-react';
import React, { memo, useCallback, useState } from 'react';

import { Avatar } from '~/components/ui/avatar';
import type { ContentBlock } from '~/components/ui/block-view';
import BlockView from '~/components/ui/block-view';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import LazyImage from '~/components/ui/lazy-image';
import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import { useLanguage } from '~/hooks/use-language';
import { getTimeAgo } from '~/lib/date';
import { cn } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';

interface Props {
  social: ClientSocial;
  ref?: React.Ref<HTMLDivElement>;
  className?: string;
}

export default memo(function FeedSocial({ social, ref, className }: Props) {
  const [language] = useLanguage();

  // 본문 블록
  const blocks = (social.structure.blocks ?? []) as ContentBlock[];

  // 이미지 풀스크린
  const { fullscreen, handleFullscreenChange } = useFeedStore();
  const [fullscreenSrc, setFullscreenSrc] = useState<string | null>(null);
  const handleImageClick = useCallback(
    (url: string) => {
      setFullscreenSrc(url);
      handleFullscreenChange(true);
    },
    [handleFullscreenChange],
  );

  return (
    <article className={className} ref={ref}>
      <div className="mt-4 flex items-start justify-between gap-2 text-sm t:items-center">
        <div className="flex items-center gap-2.5">
          <Avatar src={social.author.currentAvatar.originalUrl} fallback="tt" />
          <div className="flex flex-col gap-1">
            <h4 className="text-sm font-semibold">{social.author.name}</h4>
            <p
              className={cn(
                'text-muted-foreground',
                'text-[12px] leading-[12px] text-muted-foreground @xl:text-[13px] @xl:leading-[13px] @2xl:text-[14px] @2xl:leading-[14px]',
              )}
            >
              {getTimeAgo(social.publishedAt, language)}
            </p>
          </div>
        </div>
      </div>

      <section className="mt-6 space-y-4 t:mt-8">
        {blocks.map((b, idx) => (
          <div key={idx} className="text-sm text-foreground/80 select-none">
            <BlockView key={idx} block={b} onFullscreen={handleImageClick} />
          </div>
        ))}
      </section>

      {social.publishedAt && (
        <time
          dateTime={new Date(social.publishedAt).toISOString()}
          className="mt-6 block text-sm tracking-tight text-muted-foreground t:mt-8 @lg:tracking-normal"
        >
          {new Date(social.publishedAt).toLocaleString()}
        </time>
      )}

      {/* 이미지 풀스크린 */}
      <Dialog open={fullscreen} onOpenChange={handleFullscreenChange}>
        <DialogContent className="fixed top-0! left-0! translate-0! border-none! duration-75">
          <div
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                handleFullscreenChange(false);
              }
            }}
            className="fixed inset-0 z-200 flex h-dvh w-dvw items-center justify-center bg-black/90"
            onClick={() => {
              handleFullscreenChange(false);
            }}
          >
            <Button
              className="absolute top-4 right-4 text-muted-foreground hover:bg-muted-foreground/60"
              variant="ghost"
              size="icon-lg"
            >
              <XIcon />
              <span className="sr-only">Close</span>
            </Button>
            <div className="" onClick={(e) => e.stopPropagation()}>
              <LazyImage
                src={fullscreenSrc}
                alt="fullscreen"
                className="aspect-auto h-auto max-w-full object-contain object-center select-none d:max-w-[90vw]"
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </article>
  );
});
