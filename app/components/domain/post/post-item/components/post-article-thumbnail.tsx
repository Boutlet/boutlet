import { Blurhash } from 'react-blurhash';

import { LazyImage } from '~/components/ui/patterns/lazy-image';
import { useUiTranslation } from '~/lib/i18n';

export function PostArticleThumbnail({
  url,
  blurhash,
  refreshFiles,
}: {
  url: string;
  blurhash?: string | null;
  refreshFiles?: () => Promise<void>;
}) {
  const ui = useUiTranslation();
  return (
    <LazyImage
      src={url}
      alt=""
      width={720}
      height={405}
      className="aspect-video w-full bg-muted t:rounded-xl"
      imageClassName="object-cover"
      placeholder={
        blurhash ? (
          <Blurhash hash={blurhash} width="100%" height="100%" punch={1} />
        ) : undefined
      }
      errorFallback={
        <div className="flex h-full items-center justify-center p-4 text-center text-sm text-muted-foreground">
          {ui('posts.weCouldnTLoadTheThumbnail_37bfe')}
        </div>
      }
      refreshUrl={refreshFiles ? () => refreshFiles() : undefined}
    />
  );
}
