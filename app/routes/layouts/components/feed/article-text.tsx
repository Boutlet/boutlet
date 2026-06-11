import type { SafePost } from '~/common/types/data.types';
import { cn } from '~/lib/utils';

interface Props {
  post: SafePost;
  className?: string;
}

export default function ArticleText({ post, className }: Props) {
  return (
    <div className={cn('relative min-h-40 bg-card select-none', className)}>
      <div className="flex h-full w-full items-center justify-between gap-3 bg-background px-4 py-3 @lg:px-4.5 @lg:py-3.5">
        <div className="z-1">
          {post.title && (
            <h2 className="line-clamp-2 text-[17px] font-semibold tracking-tight text-foreground @sm:text-[18px] @md:text-[19px]">
              {post.title}
            </h2>
          )}
          <p
            className={cn('mt-2 line-clamp-4 text-[15px] text-foreground/70', {
              'line-clamp-5': !post.title,
            })}
          >
            {post.previewText.startsWith(post.title ?? '')
              ? post.previewText.replace(post.title ?? '', '')
              : post.previewText}
          </p>
        </div>
      </div>
    </div>
  );
}
