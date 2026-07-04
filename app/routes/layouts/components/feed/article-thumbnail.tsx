import { Blurhash } from 'react-blurhash';

import type { SafePost } from '~/common/types/data.types';
import LazyImage from '~/components/ui/lazy-image';
import { useLanguage } from '~/hooks/use-language';
import { clamp, cn } from '~/lib/utils';

import type { RenderFile } from '../post/renderer/types/post-renderer.types';

// * 결제 썸네일 카드
interface Props {
  post: SafePost;
  thumbnail: RenderFile;
  className?: string;
}

export default function ArticleThumbnail({ post, thumbnail, className }: Props) {
  const [language] = useLanguage();
  const title = post.i18n?.title?.[language] ?? post.title;
  const previewText = post.i18n?.previewText?.[language] ?? post.previewText;

  const image = thumbnail.renderCache?.preview || thumbnail.renderCache?.original;
  const targetW = image.width ? clamp(image.width, 1, 720) : 720;
  const maxH = 220;
  const hasRatioMeta =
    typeof image.width === 'number' &&
    typeof image.height === 'number' &&
    image.width > 0 &&
    image.height > 0;
  const ratio = hasRatioMeta ? image.height / image.width : undefined;
  const naturalH = ratio ? targetW * ratio : undefined;
  const shouldCover = typeof naturalH === 'number' && naturalH > maxH;
  const wrapperStyle: React.CSSProperties = {
    width: '100%',
    maxWidth: '100%',
    ...(shouldCover
      ? { height: `${maxH}px` }
      : hasRatioMeta
        ? { aspectRatio: `${image.width}/${image.height}` } // modern browsers
        : {}),
  };

  return (
    <div className={cn('relative h-82 bg-card select-none @lg:h-88', className)}>
      <div className="w-full overflow-hidden" style={wrapperStyle}>
        <LazyImage
          src={image.url}
          fallback={
            thumbnail.renderCache?.original.blurhash ? (
              <Blurhash
                hash={thumbnail.renderCache?.original.blurhash}
                width="100%"
                height="100%"
                punch={1}
              />
            ) : null
          }
          className="aspect-video"
        />
      </div>

      <div className="absolute bottom-0 left-0 flex w-full items-center justify-between gap-3 bg-background px-4 py-3 @lg:px-4.5 @lg:py-3.5">
        <div className="z-1">
          {title && (
            <h2 className="line-clamp-2 text-[17px] font-semibold tracking-tight text-foreground @sm:text-[18px] @md:text-[19px]">
              {title}
            </h2>
          )}
          <p
            className={cn('mt-1 line-clamp-2 text-[15px] text-foreground/70', {
              'line-clamp-4': !title,
            })}
          >
            {previewText.startsWith(title ?? '')
              ? previewText.replace(title ?? '', '')
              : previewText}
          </p>
        </div>
      </div>
    </div>
  );
}
