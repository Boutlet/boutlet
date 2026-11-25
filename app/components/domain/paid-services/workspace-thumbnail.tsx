import { useState } from 'react';

import { ServiceResultIcon } from '~/components/icons';
import { parseServiceThumbnail } from '~/lib/paid-services/thumbnail';
import type { ServiceThumbnail } from '~/lib/paid-services/types';

export function WorkspaceThumbnail({
  thumbnail,
  className,
}: {
  thumbnail?: ServiceThumbnail | null;
  className: string;
}) {
  const [failedUrl, setFailedUrl] = useState('');
  const image = parseServiceThumbnail(thumbnail);
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground ${className}`}
    >
      {image && image.url !== failedUrl ? (
        <img
          src={image.url}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setFailedUrl(image.url)}
        />
      ) : (
        <ServiceResultIcon className="size-5" aria-hidden="true" />
      )}
    </span>
  );
}
