import type { ImageCarouselItem } from '~/common/types/post-blocks-v1.types';
import { CarouselItem, useCarouselState } from '~/components/ui/primitives/carousel';

import { PostImageMedia, type PostImageMediaProps } from './post-image-media';

/** Keep visible outgoing slides and prefetch one original image on either side. */
export function PostImageCarouselFullscreenSlide({
  item,
  itemIndex,
  filesById,
  onRefreshFile,
}: Pick<PostImageMediaProps, 'filesById' | 'onRefreshFile'> & {
  item: ImageCarouselItem;
  itemIndex: number;
}) {
  const { index, visibleIndexes } = useCarouselState();
  const visible = visibleIndexes.includes(itemIndex);
  return (
    <CarouselItem index={itemIndex} className="h-full">
      <PostImageMedia
        image={item}
        filesById={filesById}
        targetWidth={1920}
        sizes="100vw"
        fit="contain"
        fullResolution
        lazy={false}
        load={visible || Math.abs(itemIndex - index) <= 1}
        active={itemIndex === index}
        allowFullscreen={false}
        onRefreshFile={onRefreshFile}
      />
    </CarouselItem>
  );
}
