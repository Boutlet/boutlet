import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import type { CommentAuthor } from '~/lib/posts/comments';

export function CommentAvatar({
  author,
  small = false,
}: {
  author: CommentAuthor | null;
  small?: boolean;
}) {
  const cache = author?.currentAvatar?.renderCache;
  return (
    <Avatar
      size="sm"
      className={small ? 'size-7' : 'size-8'}
      src={cache?.derivatives?.md?.url ?? cache?.original?.url ?? undefined}
      alt=""
      aria-hidden="true"
      fallback={
        cache?.original?.blurhash ? (
          <AvatarBlurhash hash={cache.original.blurhash} />
        ) : (
          (author?.displayName?.slice(0, 1) ?? '?')
        )
      }
    />
  );
}
