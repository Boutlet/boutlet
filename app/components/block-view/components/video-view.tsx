/* eslint-disable jsx-a11y/media-has-caption */
import type { VideoBlock } from '~/lib/social-note/types/social-block';

import { renderInline } from './inline-view';

export const VideoBlockView: React.FC<{ block: VideoBlock }> = ({ block }) => (
  <figure className="my-4">
    <video
      src={block.resource.url}
      controls={block.controls ?? true}
      autoPlay={block.autoplay}
      loop={block.loop}
      muted={block.muted}
      poster={block.resource.posterUrl}
      className="w-full rounded-lg shadow"
    />
    {block.caption && block.caption.length > 0 && (
      <figcaption className="mt-2 text-center text-sm text-muted-foreground">
        {renderInline(block.caption)}
      </figcaption>
    )}
  </figure>
);
