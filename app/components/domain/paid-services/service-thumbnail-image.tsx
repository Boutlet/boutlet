import { parseServiceThumbnail } from '~/lib/paid-services/thumbnail';
import type { ServiceThumbnail } from '~/lib/paid-services/types';

export function ServiceThumbnailImage({
  thumbnail,
  className,
}: {
  thumbnail?: ServiceThumbnail | null;
  className: string;
}) {
  const image = parseServiceThumbnail(thumbnail);
  return image ? (
    <img
      src={image.url}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className={className}
    />
  ) : null;
}
